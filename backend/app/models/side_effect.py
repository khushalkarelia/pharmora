import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Text, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from app.core.database import Base

def generate_uuid() -> str:
    return str(uuid.uuid4())

class SideEffectEntry(Base):
    """User-recorded adverse symptom or experience log"""
    __tablename__ = "side_effect_logs"

    id = Column(String(36), primary_key=True, default=generate_uuid, index=True)
    user_id = Column(String(36), ForeignKey("users.id"), nullable=False, index=True)
    medicine_name = Column(String(255), nullable=False)
    symptom = Column(String(255), nullable=False, index=True)
    # Severity: 'mild' | 'moderate' | 'severe' | 'critical'
    severity = Column(String(50), default="mild")
    notes = Column(Text, nullable=True)
    is_emergency_flagged = Column(Boolean, default=False)
    logged_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    user = relationship("User")
