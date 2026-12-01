from pydantic import BaseModel
from typing import List, Optional

class InteractionCheckRequest(BaseModel):
    medicine_ids: List[str]

class DetectedInteractionItem(BaseModel):
    medicine_a_name: str
    medicine_b_name: str
    ingredient_a: str
    ingredient_b: str
    severity: str  # 'minor' | 'moderate' | 'major' | 'severe'
    description: str
    clinical_guidance: Optional[str] = None
    evidence_source: Optional[str] = None

class SameIngredientWarning(BaseModel):
    shared_ingredient: str
    medicines_involved: List[str]
    warning_text: str

class InteractionCheckResponse(BaseModel):
    medicines_checked: List[str]
    has_interactions: bool
    highest_severity: Optional[str] = None
    interactions: List[DetectedInteractionItem]
    same_ingredient_conflicts: List[SameIngredientWarning] = []
    clinical_disclaimer: str
