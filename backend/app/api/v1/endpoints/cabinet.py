from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from datetime import date
from typing import List
from app.core.database import get_db
from app.models.user import User
from app.models.cabinet import CabinetItem
from app.models.medicine import Medicine
from app.api.deps import get_current_user
from app.schemas.cabinet_schema import (
    CabinetItemCreate,
    CabinetItemUpdate,
    CabinetItemResponse
)

router = APIRouter(prefix="/cabinet", tags=["Personal Medicine Cabinet"])

def format_cabinet_item(item: CabinetItem) -> CabinetItemResponse:
    today = date.today()
    days_left = (item.expiry_date - today).days

    if days_left < 0:
        expiry_status = "expired"
    elif days_left <= 30:
        expiry_status = "expiring_soon"
    else:
        expiry_status = "safe"

    is_low_stock = item.quantity <= 2

    return CabinetItemResponse(
        id=item.id,
        user_id=item.user_id,
        medicine_id=item.medicine_id,
        custom_name=item.custom_name,
        quantity=item.quantity,
        expiry_date=item.expiry_date,
        purchase_date=item.purchase_date,
        batch_number=item.batch_number,
        storage_notes=item.storage_notes,
        is_archived=item.is_archived,
        created_at=item.created_at,
        days_until_expiry=days_left,
        expiry_status=expiry_status,
        is_low_stock=is_low_stock
    )

@router.get("", response_model=List[CabinetItemResponse])
def get_user_cabinet(
    include_archived: bool = False,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Retrieve all inventory items in the authenticated user's medicine cabinet."""
    query = db.query(CabinetItem).filter(CabinetItem.user_id == current_user.id)
    if not include_archived:
        query = query.filter(CabinetItem.is_archived == False)

    items = query.order_by(CabinetItem.expiry_date.asc()).all()
    return [format_cabinet_item(item) for item in items]

@router.post("", response_model=CabinetItemResponse, status_code=status.HTTP_201_CREATED)
def add_to_cabinet(
    item_in: CabinetItemCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Add a new medicine to personal cabinet inventory."""
    # If medicine_id provided, verify existence
    if item_in.medicine_id:
        med = db.query(Medicine).filter(Medicine.id == item_in.medicine_id).first()
        if not med:
            raise HTTPException(status_code=404, detail="Referenced medicine not found.")

    new_item = CabinetItem(
        user_id=current_user.id,
        medicine_id=item_in.medicine_id,
        custom_name=item_in.custom_name,
        quantity=item_in.quantity,
        expiry_date=item_in.expiry_date,
        purchase_date=item_in.purchase_date or date.today(),
        batch_number=item_in.batch_number,
        storage_notes=item_in.storage_notes,
        is_archived=False
    )
    db.add(new_item)
    db.commit()
    db.refresh(new_item)

    return format_cabinet_item(new_item)

@router.put("/{item_id}", response_model=CabinetItemResponse)
def update_cabinet_item(
    item_id: str,
    item_update: CabinetItemUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update stock quantity, expiry date, storage notes, or archive an item."""
    item = db.query(CabinetItem).filter(
        CabinetItem.id == item_id,
        CabinetItem.user_id == current_user.id
    ).first()

    if not item:
        raise HTTPException(status_code=404, detail="Cabinet item not found.")

    update_data = item_update.model_dump(exclude_unset=True)
    for field, val in update_data.items():
        setattr(item, field, val)

    db.commit()
    db.refresh(item)
    return format_cabinet_item(item)

@router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_cabinet_item(
    item_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete an item from personal cabinet inventory."""
    item = db.query(CabinetItem).filter(
        CabinetItem.id == item_id,
        CabinetItem.user_id == current_user.id
    ).first()

    if not item:
        raise HTTPException(status_code=404, detail="Cabinet item not found.")

    db.delete(item)
    db.commit()
    return None
