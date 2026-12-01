from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from typing import Optional, List
from app.core.database import get_db
from app.models.medicine import Medicine, MedicineIngredient, Ingredient
from app.schemas.medicine_schema import (
    MedicineDetailResponse,
    MedicineListResponse,
    MedicineIngredientResponse,
    IngredientResponse
)

router = APIRouter(prefix="/medicines", tags=["Medicines Knowledge Base"])

def format_medicine_detail(med: Medicine) -> MedicineDetailResponse:
    ingredients_list = []
    for mi in med.ingredients:
        ingredients_list.append(MedicineIngredientResponse(
            id=mi.id,
            strength=mi.strength,
            ingredient=IngredientResponse(
                id=mi.ingredient.id,
                generic_name=mi.ingredient.generic_name,
                description=mi.ingredient.description,
                standard_code=mi.ingredient.standard_code
            )
        ))

    return MedicineDetailResponse(
        id=med.id,
        brand_name=med.brand_name,
        manufacturer=med.manufacturer,
        dosage_form=med.dosage_form,
        strength=med.strength,
        category=med.category,
        description=med.description,
        common_uses=med.common_uses,
        side_effects=med.side_effects,
        precautions=med.precautions,
        warnings=med.warnings,
        average_price=med.average_price,
        source_reference=med.source_reference,
        created_at=med.created_at,
        ingredients=ingredients_list
    )

@router.get("", response_model=MedicineListResponse)
def search_medicines(
    q: Optional[str] = Query(None, description="Search by brand name, generic salt, or manufacturer"),
    category: Optional[str] = Query(None, description="Filter by therapeutic category"),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db)
):
    """
    Search and filter medicines from the verified database.
    Supports brand name search, active generic ingredient search, and category filtering.
    """
    query = db.query(Medicine).options(
        joinedload(Medicine.ingredients).joinedload(MedicineIngredient.ingredient)
    )

    if category and category.lower() != "all":
        query = query.filter(Medicine.category.ilike(f"%{category}%"))

    if q:
        search_filter = f"%{q}%"
        query = query.join(Medicine.ingredients).join(MedicineIngredient.ingredient).filter(
            (Medicine.brand_name.ilike(search_filter)) |
            (Medicine.manufacturer.ilike(search_filter)) |
            (Ingredient.generic_name.ilike(search_filter)) |
            (Medicine.common_uses.ilike(search_filter))
        ).distinct()

    total = query.count()
    items = query.offset(skip).limit(limit).all()

    formatted_items = [format_medicine_detail(m) for m in items]
    return MedicineListResponse(items=formatted_items, total=total)

@router.get("/categories", response_model=List[str])
def get_categories(db: Session = Depends(get_db)):
    """Retrieve distinct medicine therapeutic categories."""
    categories = db.query(Medicine.category).distinct().filter(Medicine.category.isnot(None)).all()
    return sorted([c[0] for c in categories if c[0]])

@router.get("/{medicine_id}", response_model=MedicineDetailResponse)
def get_medicine_by_id(medicine_id: str, db: Session = Depends(get_db)):
    """Retrieve complete clinical specification of a specific medicine."""
    med = db.query(Medicine).options(
        joinedload(Medicine.ingredients).joinedload(MedicineIngredient.ingredient)
    ).filter(Medicine.id == medicine_id).first()

    if not med:
        raise HTTPException(status_code=404, detail="Medicine not found in the verified database.")

    return format_medicine_detail(med)
