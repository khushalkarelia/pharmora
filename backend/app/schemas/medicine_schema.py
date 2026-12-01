from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime

class IngredientResponse(BaseModel):
    id: str
    generic_name: str
    description: Optional[str] = None
    standard_code: Optional[str] = None

    class Config:
        from_attributes = True

class MedicineIngredientResponse(BaseModel):
    id: str
    strength: Optional[str] = None
    ingredient: IngredientResponse

    class Config:
        from_attributes = True

class MedicineBase(BaseModel):
    brand_name: str
    manufacturer: Optional[str] = None
    dosage_form: Optional[str] = None
    strength: Optional[str] = None
    category: Optional[str] = None
    description: Optional[str] = None
    common_uses: Optional[str] = None
    side_effects: Optional[str] = None
    precautions: Optional[str] = None
    warnings: Optional[str] = None
    average_price: Optional[float] = None
    source_reference: Optional[str] = None

class MedicineDetailResponse(MedicineBase):
    id: str
    created_at: datetime
    ingredients: List[MedicineIngredientResponse] = []

    class Config:
        from_attributes = True

class MedicineListResponse(BaseModel):
    items: List[MedicineDetailResponse]
    total: int
