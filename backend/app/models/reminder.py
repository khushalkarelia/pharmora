import uuid
from datetime import datetime, date, timezone
from sqlalchemy import Column, String, Date, Boolean, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from app.core.database import Base

def generate_uuid() -> str:
    return str(uuid.uuid4())

class Reminder(Base):
    """Scheduled medicine intake reminder"""
    __tablename__ = "reminders"

    id = Column(String(36), primary_key=True, default=generate_uuid, index=True)
    user_id = Column(String(36), ForeignKey("users.id"), nullable=False, index=True)
    medicine_id = Column(String(36), ForeignKey("medicines.id"), nullable=True, index=True)
    
    medicine_name = Column(String(255), nullable=False)
    dosage = Column(String(100), default="1 Tablet")
    
    # Timing: e.g. "08:00 AM", "02:00 PM", "08:00 PM"
    reminder_time = Column(String(20), nullable=False)
    # Frequency: 'Daily' | 'Twice Daily' | 'Weekly' | 'As Needed'
    frequency = Column(String(50), default="Daily")
    start_date = Column(Date, default=date.today)
    end_date = Column(Date, nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    logs = relationship("ReminderLog", back_populates="reminder", cascade="all, delete-orphan")

class ReminderLog(Base):
    """Daily intake log: Taken, Skipped, Pending"""
    __tablename__ = "reminder_logs"

    id = Column(String(36), primary_key=True, default=generate_uuid, index=True)
    reminder_id = Column(String(36), ForeignKey("reminders.id"), nullable=False, index=True)
    scheduled_for = Column(Date, nullable=False, default=date.today)
    status = Column(String(50), default="pending") # 'taken' | 'skipped' | 'pending'
    logged_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    reminder = relationship("Reminder", back_populates="logs")
