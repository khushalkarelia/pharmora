from pydantic import BaseModel
from typing import Optional
from datetime import date, datetime

class CabinetItemBase(BaseModel):
    custom_name: str
    medicine_id: Optional[str] = None
    quantity: int = 1
    expiry_date: date
    purchase_date: Optional[date] = None
    batch_number: Optional[str] = None
    storage_notes: Optional[str] = None

class CabinetItemCreate(CabinetItemBase):
    pass

class CabinetItemUpdate(BaseModel):
    custom_name: Optional[str] = None
    quantity: Optional[int] = None
    expiry_date: Optional[date] = None
    storage_notes: Optional[str] = None
    is_archived: Optional[bool] = None

class CabinetItemResponse(CabinetItemBase):
    id: str
    user_id: str
    is_archived: bool
    created_at: datetime
    
    # Calculated dynamic fields
    days_until_expiry: int
    expiry_status: str  # 'expired' | 'expiring_soon' | 'safe'
    is_low_stock: bool

    class Config:
        from_attributes = True
