from pydantic import BaseModel
from typing import List, Optional

class OcrParseRequest(BaseModel):
    raw_text: str
    image_name: Optional[str] = None

class DiscrepancyAlert(BaseModel):
    field: str
    scanned_value: str
    verified_value: str
    risk_note: str

class OcrStripResponse(BaseModel):
    is_clear: bool
    confidence_score: float  # 0.0 to 100.0
    detected_brand_name: Optional[str] = None
    matched_medicine_id: Optional[str] = None
    detected_generic_salt: Optional[str] = None
    detected_strength: Optional[str] = None
    detected_manufacturer: Optional[str] = None
    detected_expiry_date: Optional[str] = None
    detected_batch_number: Optional[str] = None
    packaging_discrepancies: List[DiscrepancyAlert] = []
    fake_medicine_warning: Optional[str] = None
    raw_extracted_text: str
    clarity_message: str

class ExtractedPrescriptionItem(BaseModel):
    medicine_name: str
    dosage: Optional[str] = None
    frequency: Optional[str] = None # e.g. "Once daily after meals"
    duration: Optional[str] = None  # e.g. "5 days"
    is_ambiguous: bool

class OcrPrescriptionResponse(BaseModel):
    is_clear: bool
    confidence_score: float
    medicines: List[ExtractedPrescriptionItem]
    unclear_segments: List[str]
    raw_extracted_text: str
    verification_warning: str
