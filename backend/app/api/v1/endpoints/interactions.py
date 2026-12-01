from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from itertools import combinations
from collections import defaultdict
from app.core.database import get_db
from app.models.medicine import Medicine, MedicineIngredient, Ingredient
from app.models.interaction import DrugInteraction
from app.schemas.interaction_schema import (
    InteractionCheckRequest,
    InteractionCheckResponse,
    DetectedInteractionItem,
    SameIngredientWarning
)

router = APIRouter(prefix="/interactions", tags=["Drug Interaction Checker"])

SEVERITY_ORDER = {
    "severe": 4,
    "major": 3,
    "moderate": 2,
    "minor": 1
}

@router.post("/check", response_model=InteractionCheckResponse)
def check_drug_interactions(req: InteractionCheckRequest, db: Session = Depends(get_db)):
    """
    Deterministic Pairwise Drug Interaction Engine & Double-Dosing Shield.
    Checks multiple medicines for known pharmacodynamic & pharmacokinetic interactions
    and warns if multiple distinct brands share identical active salts.
    """
    if len(req.medicine_ids) < 2:
        raise HTTPException(
            status_code=400,
            detail="Please select at least 2 medicines to evaluate drug interactions."
        )

    # 1. Fetch medicines with ingredients
    medicines = db.query(Medicine).options(
        joinedload(Medicine.ingredients).joinedload(MedicineIngredient.ingredient)
    ).filter(Medicine.id.in_(req.medicine_ids)).all()

    if len(medicines) < len(req.medicine_ids):
        # Some IDs were invalid or missing
        pass

    medicine_names = [m.brand_name for m in medicines]

    # Map each medicine to its generic ingredients
    # med_map: medicine_id -> { 'name': str, 'ingredients': [(ingredient_id, generic_name)] }
    med_ingredients_map = {}
    ingredient_to_meds = defaultdict(list)

    for m in medicines:
        ings = [(mi.ingredient.id, mi.ingredient.generic_name) for mi in m.ingredients]
        med_ingredients_map[m.id] = {
            "name": m.brand_name,
            "ingredients": ings
        }
        for ing_id, ing_name in ings:
            ingredient_to_meds[ing_name].append(m.brand_name)

    # 2. Double-Dosing Shield: Check for duplicate active ingredients across distinct brands
    same_ingredient_conflicts = []
    for ing_name, brand_list in ingredient_to_meds.items():
        if len(brand_list) > 1:
            same_ingredient_conflicts.append(SameIngredientWarning(
                shared_ingredient=ing_name,
                medicines_involved=brand_list,
                warning_text=(
                    f"Warning: Multiple products ({', '.join(brand_list)}) contain the identical active "
                    f"ingredient '{ing_name}'. Taking these concurrently can lead to accidental overdose and toxicity."
                )
            ))

    # 3. Deterministic Pairwise Interaction Lookup
    detected_interactions: list[DetectedInteractionItem] = []
    seen_interaction_keys = set()
    highest_severity_val = 0
    highest_severity_str = None

    # Compare every distinct pair of medicines
    for med_a_id, med_b_id in combinations(med_ingredients_map.keys(), 2):
        med_a = med_ingredients_map[med_a_id]
        med_b = med_ingredients_map[med_b_id]

        for ing_a_id, ing_a_name in med_a["ingredients"]:
            for ing_b_id, ing_b_name in med_b["ingredients"]:
                if ing_a_id == ing_b_id:
                    continue  # Handled by double-dosing shield

                # Check database for interaction in either direction
                inter = db.query(DrugInteraction).filter(
                    ((DrugInteraction.ingredient_a_id == ing_a_id) & (DrugInteraction.ingredient_b_id == ing_b_id)) |
                    ((DrugInteraction.ingredient_a_id == ing_b_id) & (DrugInteraction.ingredient_b_id == ing_a_id))
                ).first()

                if inter:
                    key = tuple(sorted([ing_a_id, ing_b_id]))
                    if key not in seen_interaction_keys:
                        seen_interaction_keys.add(key)
                        
                        sev_level = inter.severity_level.lower()
                        sev_weight = SEVERITY_ORDER.get(sev_level, 1)
                        if sev_weight > highest_severity_val:
                            highest_severity_val = sev_weight
                            highest_severity_str = sev_level

                        detected_interactions.append(DetectedInteractionItem(
                            medicine_a_name=med_a["name"],
                            medicine_b_name=med_b["name"],
                            ingredient_a=ing_a_name,
                            ingredient_b=ing_b_name,
                            severity=inter.severity_level,
                            description=inter.description,
                            clinical_guidance=inter.clinical_guidance,
                            evidence_source=inter.evidence_source
                        ))

    has_interactions = len(detected_interactions) > 0 or len(same_ingredient_conflicts) > 0

    return InteractionCheckResponse(
        medicines_checked=medicine_names,
        has_interactions=has_interactions,
        highest_severity=highest_severity_str,
        interactions=detected_interactions,
        same_ingredient_conflicts=same_ingredient_conflicts,
        clinical_disclaimer=(
            "Safety Notice: This evaluation is generated from deterministic pharmacopeia and clinical rules. "
            "A lack of reported interaction does not guarantee zero risk. Always consult a licensed physician "
            "or pharmacist before combining prescription medications."
        )
    )
