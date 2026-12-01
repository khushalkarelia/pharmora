from pydantic import BaseModel
from typing import List, Optional

class MedicinePriceItem(BaseModel):
    id: str
    brand_name: str
    manufacturer: Optional[str] = None
    dosage_form: Optional[str] = None
    strength: Optional[str] = None
    average_price: float
    is_generic_equivalent: bool
    savings_percentage: Optional[float] = None # Calculated against highest priced brand

class PriceComparisonResponse(BaseModel):
    generic_ingredient_name: str
    standard_strength: str
    total_options_compared: int
    highest_price: float
    lowest_price: float
    maximum_savings_percent: float
    medicines: List[MedicinePriceItem]
    regulatory_disclaimer: str
