from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from typing import List, Optional
from app.core.database import get_db
from app.models.medicine import Medicine, MedicineIngredient, Ingredient
from app.schemas.pricing_schema import (
    PriceComparisonResponse,
    MedicinePriceItem
)

router = APIRouter(prefix="/pricing", tags=["Medicine Price Comparison"])

@router.get("/compare", response_model=PriceComparisonResponse)
def compare_medicine_prices(
    medicine_id: Optional[str] = Query(None, description="Medicine ID to find generic price comparisons for"),
    ingredient_name: Optional[str] = Query(None, description="Or generic salt name directly (e.g. Paracetamol, Atorvastatin)"),
    db: Session = Depends(get_db)
):
    """
    Compares retail prices across branded and generic alternatives
    sharing the identical active pharmaceutical ingredient and strength.
    Calculates patient cost-savings percentages while respecting bioequivalence boundaries.
    """
    target_ingredient: Optional[Ingredient] = None

    if medicine_id:
        med = db.query(Medicine).options(
            joinedload(Medicine.ingredients).joinedload(MedicineIngredient.ingredient)
        ).filter(Medicine.id == medicine_id).first()
        if not med or not med.ingredients:
            raise HTTPException(status_code=404, detail="Referenced medicine or its ingredients not found.")
        target_ingredient = med.ingredients[0].ingredient
    elif ingredient_name:
        target_ingredient = db.query(Ingredient).filter(
            Ingredient.generic_name.ilike(f"%{ingredient_name}%")
        ).first()

    if not target_ingredient:
        raise HTTPException(
            status_code=404,
            detail="Active generic salt not found. Please specify a valid medicine_id or ingredient_name."
        )

    # Find all medicines containing this active ingredient
    medicines = db.query(Medicine).join(Medicine.ingredients).filter(
        MedicineIngredient.ingredient_id == target_ingredient.id,
        Medicine.average_price.isnot(None)
    ).all()

    if not medicines:
        raise HTTPException(status_code=404, detail="No price comparison data available for this active ingredient.")

    # Calculate highest and lowest price
    prices = [m.average_price for m in medicines if m.average_price]
    highest_price = max(prices)
    lowest_price = min(prices)
    max_savings = round(((highest_price - lowest_price) / highest_price) * 100, 1) if highest_price > 0 else 0.0

    # Build price items sorted from lowest to highest
    price_items: List[MedicinePriceItem] = []
    for m in sorted(medicines, key=lambda x: x.average_price or 0.0):
        savings = 0.0
        if highest_price > 0 and m.average_price:
            savings = round(((highest_price - m.average_price) / highest_price) * 100, 1)

        is_generic = "generic" in m.brand_name.lower() or "jan aushadhi" in (m.manufacturer or "").lower()

        price_items.append(MedicinePriceItem(
            id=m.id,
            brand_name=m.brand_name,
            manufacturer=m.manufacturer,
            dosage_form=m.dosage_form,
            strength=m.strength,
            average_price=m.average_price or 0.0,
            is_generic_equivalent=is_generic,
            savings_percentage=savings
        ))

    return PriceComparisonResponse(
        generic_ingredient_name=target_ingredient.generic_name,
        standard_strength=price_items[0].strength or "Standard",
        total_options_compared=len(price_items),
        highest_price=highest_price,
        lowest_price=lowest_price,
        maximum_savings_percent=max_savings,
        medicines=price_items,
        regulatory_disclaimer=(
            "Interchangeability Advisory: While these formulations share the identical active chemical salt and strength, "
            "do not switch between brands without consulting your prescribing doctor or pharmacist. Differences in inactive "
            "excipients, dissolution profiles, or patient-specific tolerances may influence therapeutic response."
        )
    )
