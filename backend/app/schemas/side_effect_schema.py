from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

class SideEffectCreate(BaseModel):
    medicine_name: str
    symptom: str
    severity: str = "mild"  # 'mild' | 'moderate' | 'severe' | 'critical'
    notes: Optional[str] = None

class SideEffectResponse(BaseModel):
    id: str
    user_id: str
    medicine_name: str
    symptom: str
    severity: str
    notes: Optional[str] = None
    is_emergency_flagged: bool
    logged_at: datetime
    emergency_guidance: Optional[str] = None

    class Config:
        from_attributes = True

class ClinicalSummaryReport(BaseModel):
    patient_name: str
    generated_at: datetime
    total_logs: int
    critical_logs_count: int
    entries: List[SideEffectResponse]
    clinical_advisory: str
