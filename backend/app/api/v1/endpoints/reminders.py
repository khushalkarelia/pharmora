from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from datetime import date
from typing import List
from app.core.database import get_db
from app.models.user import User
from app.models.reminder import Reminder, ReminderLog
from app.api.deps import get_current_user
from app.schemas.reminder_schema import (
    ReminderCreate,
    ReminderResponse,
    ReminderLogUpdate
)

router = APIRouter(prefix="/reminders", tags=["Smart Medicine Reminders"])

def format_reminder(r: Reminder, db: Session) -> ReminderResponse:
    today = date.today()
    log = db.query(ReminderLog).filter(
        ReminderLog.reminder_id == r.id,
        ReminderLog.scheduled_for == today
    ).first()

    today_status = log.status if log else "pending"

    return ReminderResponse(
        id=r.id,
        user_id=r.user_id,
        medicine_id=r.medicine_id,
        medicine_name=r.medicine_name,
        dosage=r.dosage,
        reminder_time=r.reminder_time,
        frequency=r.frequency,
        start_date=r.start_date,
        end_date=r.end_date,
        is_active=r.is_active,
        created_at=r.created_at,
        today_status=today_status
    )

@router.get("", response_model=List[ReminderResponse])
def get_reminders(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Retrieve all active medicine schedule reminders for the authenticated user."""
    reminders = db.query(Reminder).filter(
        Reminder.user_id == current_user.id,
        Reminder.is_active == True
    ).order_by(Reminder.reminder_time.asc()).all()

    return [format_reminder(r, db) for r in reminders]

@router.post("", response_model=ReminderResponse, status_code=status.HTTP_201_CREATED)
def create_reminder(
    reminder_in: ReminderCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Schedule a new medicine intake reminder."""
    new_reminder = Reminder(
        user_id=current_user.id,
        medicine_id=reminder_in.medicine_id,
        medicine_name=reminder_in.medicine_name,
        dosage=reminder_in.dosage,
        reminder_time=reminder_in.reminder_time,
        frequency=reminder_in.frequency,
        start_date=reminder_in.start_date or date.today(),
        end_date=reminder_in.end_date,
        is_active=True
    )
    db.add(new_reminder)
    db.commit()
    db.refresh(new_reminder)

    return format_reminder(new_reminder, db)

@router.post("/{reminder_id}/log", response_model=ReminderResponse)
def log_reminder_intake(
    reminder_id: str,
    log_in: ReminderLogUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Log medicine status for today: 'taken' or 'skipped'."""
    reminder = db.query(Reminder).filter(
        Reminder.id == reminder_id,
        Reminder.user_id == current_user.id
    ).first()

    if not reminder:
        raise HTTPException(status_code=404, detail="Reminder not found.")

    today = date.today()
    log = db.query(ReminderLog).filter(
        ReminderLog.reminder_id == reminder.id,
        ReminderLog.scheduled_for == today
    ).first()

    if not log:
        log = ReminderLog(
            reminder_id=reminder.id,
            scheduled_for=today,
            status=log_in.status
        )
        db.add(log)
    else:
        log.status = log_in.status

    db.commit()
    return format_reminder(reminder, db)

@router.delete("/{reminder_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_reminder(
    reminder_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete a reminder schedule."""
    reminder = db.query(Reminder).filter(
        Reminder.id == reminder_id,
        Reminder.user_id == current_user.id
    ).first()

    if not reminder:
        raise HTTPException(status_code=404, detail="Reminder not found.")

    db.delete(reminder)
    db.commit()
    return None
