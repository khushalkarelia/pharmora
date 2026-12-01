from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.schemas.ocr_schema import (
    OcrParseRequest,
    OcrStripResponse,
    OcrPrescriptionResponse
)
from app.services.ocr_engine import parse_packaging_text, parse_prescription_text

router = APIRouter(prefix="/scanner", tags=["Medicine Scanner & Prescription OCR"])

@router.post("/parse-strip", response_model=OcrStripResponse)
def parse_medicine_strip_ocr(req: OcrParseRequest, db: Session = Depends(get_db)):
    """
    Parses OCR-extracted text from medicine blister packs and strips.
    Extracts brand name, strength, expiry date, batch number, manufacturer,
    and runs the packaging discrepancy / fake medicine detection comparison.
    """
    return parse_packaging_text(req.raw_text, db)

@router.post("/parse-prescription", response_model=OcrPrescriptionResponse)
def parse_prescription_ocr(req: OcrParseRequest, db: Session = Depends(get_db)):
    """
    Parses OCR-extracted text from clinical prescription slips.
    Identifies prescribed medications, dosage frequency, treatment duration,
    and flags unreadable/ambiguous handwritten segments.
    """
    return parse_prescription_text(req.raw_text, db)
