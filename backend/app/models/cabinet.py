import uuid
from datetime import datetime, date, timezone
from sqlalchemy import Column, String, Integer, Date, Text, Boolean, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from app.core.database import Base

def generate_uuid() -> str:
    return str(uuid.uuid4())

class CabinetItem(Base):
    """Personal medicine inventory managed by the user"""
    __tablename__ = "cabinet_items"

    id = Column(String(36), primary_key=True, default=generate_uuid, index=True)
    user_id = Column(String(36), ForeignKey("users.id"), nullable=False, index=True)
    medicine_id = Column(String(36), ForeignKey("medicines.id"), nullable=True, index=True)
    
    custom_name = Column(String(255), nullable=False)
    quantity = Column(Integer, default=1)
    expiry_date = Column(Date, nullable=False, index=True)
    purchase_date = Column(Date, default=date.today)
    batch_number = Column(String(100), nullable=True)
    storage_notes = Column(Text, nullable=True)
    is_archived = Column(Boolean, default=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    user = relationship("User")
    medicine = relationship("Medicine")
