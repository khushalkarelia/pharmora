import re
from datetime import datetime, timezone
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.user import User
from app.models.side_effect import SideEffectEntry
from app.api.deps import get_current_user
from app.schemas.side_effect_schema import (
    SideEffectCreate,
    SideEffectResponse,
    ClinicalSummaryReport
)

router = APIRouter(prefix="/side-effects", tags=["Side-Effect Diary & Emergency Safety"])

EMERGENCY_KEYWORDS = [
    r'\bchest\s+pain\b',
    r'\bthroat\s+swelling\b',
    r'\banaphylaxis\b',
    r'\bdifficulty\s+breathing\b',
    r'\bshortness\s+of\s+breath\b',
    r'\bloss\s+of\s+consciousness\b',
    r'\bswollen\s+lips\b',
    r'\bchoking\b',
    r'\bsevere\s+allergic\s+reaction\b',
    r'\bheart\s+palpitations\b'
]

def format_side_effect(entry: SideEffectEntry) -> SideEffectResponse:
    guidance = None
    if entry.is_emergency_flagged:
        guidance = (
            "CRITICAL EMERGENCY ALERT: The reported symptom(s) may indicate an acute, life-threatening allergic "
            "reaction or medical emergency. DO NOT wait for app advice. Immediately call Emergency Medical Services "
            "(Dial 112 / 108 / 911) or proceed to the nearest emergency department."
        )

    return SideEffectResponse(
        id=entry.id,
        user_id=entry.user_id,
        medicine_name=entry.medicine_name,
        symptom=entry.symptom,
        severity=entry.severity,
        notes=entry.notes,
        is_emergency_flagged=entry.is_emergency_flagged,
        logged_at=entry.logged_at,
        emergency_guidance=guidance
    )

@router.get("", response_model=List[SideEffectResponse])
def get_user_side_effects(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Retrieve all logged adverse symptoms in the user's personal side-effect diary."""
    logs = db.query(SideEffectEntry).filter(
        SideEffectEntry.user_id == current_user.id
    ).order_by(SideEffectEntry.logged_at.desc()).all()

    return [format_side_effect(l) for l in logs]

@router.post("", response_model=SideEffectResponse, status_code=status.HTTP_201_CREATED)
def log_side_effect(
    entry_in: SideEffectCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Records an adverse symptom or experience in the diary.
    Scans for potentially life-threatening red-flag keywords and provides immediate emergency guidance.
    """
    combined_text = f"{entry_in.symptom} {entry_in.notes or ''}".lower()
    is_emergency = any(re.search(pattern, combined_text, re.IGNORECASE) for pattern in EMERGENCY_KEYWORDS)

    final_severity = "critical" if is_emergency else entry_in.severity

    new_log = SideEffectEntry(
        user_id=current_user.id,
        medicine_name=entry_in.medicine_name.strip(),
        symptom=entry_in.symptom.strip(),
        severity=final_severity,
        notes=entry_in.notes.strip() if entry_in.notes else None,
        is_emergency_flagged=is_emergency,
        logged_at=datetime.now(timezone.utc)
    )
    db.add(new_log)
    db.commit()
    db.refresh(new_log)

    return format_side_effect(new_log)

@router.delete("/{log_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_side_effect(
    log_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete a diary entry."""
    entry = db.query(SideEffectEntry).filter(
        SideEffectEntry.id == log_id,
        SideEffectEntry.user_id == current_user.id
    ).first()

    if not entry:
        raise HTTPException(status_code=404, detail="Diary entry not found.")

    db.delete(entry)
    db.commit()
    return None

@router.get("/export-summary", response_model=ClinicalSummaryReport)
def export_clinical_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Generates a structured clinical summary report of all logged side-effects
    formatted specifically for patient-doctor review during consultations.
    """
    logs = db.query(SideEffectEntry).filter(
        SideEffectEntry.user_id == current_user.id
    ).order_by(SideEffectEntry.logged_at.desc()).all()

    formatted_logs = [format_side_effect(l) for l in logs]
    critical_count = sum(1 for l in logs if l.is_emergency_flagged)

    return ClinicalSummaryReport(
        patient_name=current_user.full_name,
        generated_at=datetime.now(timezone.utc),
        total_logs=len(logs),
        critical_logs_count=critical_count,
        entries=formatted_logs,
        clinical_advisory=(
            "Physician Review Notice: The listed adverse symptoms represent patient-reported experiences "
            "and do not constitute definitive pharmacological causality. Review in conjunction with clinical history."
        )
    )
