from pydantic import BaseModel
from typing import Optional, List
from datetime import date, datetime

class ReminderBase(BaseModel):
    medicine_name: str
    medicine_id: Optional[str] = None
    dosage: str = "1 Tablet"
    reminder_time: str # e.g. "08:00 AM"
    frequency: str = "Daily"
    start_date: Optional[date] = None
    end_date: Optional[date] = None

class ReminderCreate(ReminderBase):
    pass

class ReminderLogItem(BaseModel):
    id: str
    scheduled_for: date
    status: str
    logged_at: datetime

    class Config:
        from_attributes = True

class ReminderResponse(ReminderBase):
    id: str
    user_id: str
    is_active: bool
    created_at: datetime
    today_status: Optional[str] = "pending"

    class Config:
        from_attributes = True

class ReminderLogUpdate(BaseModel):
    status: str # 'taken' | 'skipped' | 'pending'
