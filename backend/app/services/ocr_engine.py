import re
from typing import Optional, Tuple, List
from sqlalchemy.orm import Session
from app.models.medicine import Medicine, Ingredient
from app.schemas.ocr_schema import (
    OcrStripResponse,
    DiscrepancyAlert,
    OcrPrescriptionResponse,
    ExtractedPrescriptionItem
)

def parse_packaging_text(raw_text: str, db: Session) -> OcrStripResponse:
    text = raw_text.strip()
    clean_text = re.sub(r'[\r\n]+', ' ', text)

    # 1. Evaluate clarity score
    if len(text) < 5 or not re.search(r'[a-zA-Z0-9]', text):
        return OcrStripResponse(
            is_clear=False,
            confidence_score=0.0,
            raw_extracted_text=raw_text,
            clarity_message="Text could not be clearly recognized. Please ensure the medicine strip is well-lit and upload a clearer photo without glare."
        )

    # 2. Extract Strength (e.g. 500mg, 650 mg, 10mg, 400 mg)
    strength_match = re.search(r'\b(\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu))\b', clean_text, re.IGNORECASE)
    detected_strength = strength_match.group(1).upper() if strength_match else None

    # 3. Extract Expiry Date (e.g. EXP 11/2026, EXP: 08/27, EXPIRY: NOV 2027)
    expiry_match = re.search(
        r'(?:EXP(?:IRY)?|USE BEFORE|VALID UPTO)[\s.:-]*([0-9]{1,2}[/-][0-9]{2,4}|[A-Za-z]{3}[\s/-][0-9]{2,4})',
        clean_text,
        re.IGNORECASE
    )
    detected_expiry = expiry_match.group(1) if expiry_match else None

    # 4. Extract Batch Number (e.g. B.No. 40283, BATCH: D2391, LOT: 992)
    batch_match = re.search(
        r'(?:B(?:ATCH)?\.?\s*NO\.?|LOT\.?|M\.?L\.?)[\s.:-]*([A-Za-z0-9\-_]{3,15})',
        clean_text,
        re.IGNORECASE
    )
    detected_batch = batch_match.group(1) if batch_match else None

    # 5. Extract Manufacturer (e.g. Mfd by Abbott, Micro Labs, Sun Pharma)
    mfg_match = re.search(
        r'(?:MFD(?:\.|\s+BY)?|MANUFACTURED\s+BY|MKTD\s+BY)[\s.:-]*([A-Za-z0-9\s.,&]+?(?:LTD|LIMITED|PHARMA|PHARMACEUTICALS|LABS|LABORATORIES))',
        clean_text,
        re.IGNORECASE
    )
    detected_mfg = mfg_match.group(1).strip() if mfg_match else None

    # 6. Match Brand Name and Canonical Generic Ingredients from Database
    all_medicines = db.query(Medicine).all()
    all_ingredients = db.query(Ingredient).all()

    matched_med: Optional[Medicine] = None
    detected_brand = None
    detected_generic = None

    # Check brand names
    for m in all_medicines:
        # Search for brand name keyword (e.g. "Dolo", "Crocin", "Brufen", "Augmentin")
        clean_brand = m.brand_name.split()[0]
        if re.search(rf'\b{re.escape(clean_brand)}\b', clean_text, re.IGNORECASE):
            matched_med = m
            detected_brand = m.brand_name
            if m.ingredients:
                detected_generic = m.ingredients[0].ingredient.generic_name
            break

    # If no brand match, check generic ingredients
    if not matched_med:
        for ing in all_ingredients:
            if re.search(rf'\b{re.escape(ing.generic_name)}\b', clean_text, re.IGNORECASE):
                detected_generic = ing.generic_name
                break

    # 7. Packaging Discrepancy & Fake Medicine Awareness Comparison
    discrepancies: List[DiscrepancyAlert] = []
    fake_warning = None

    if matched_med:
        # Check strength mismatch
        if detected_strength and matched_med.strength:
            norm_detected = re.sub(r'\s+', '', detected_strength.lower())
            norm_verified = re.sub(r'\s+', '', matched_med.strength.lower())
            if norm_detected != norm_verified:
                discrepancies.append(DiscrepancyAlert(
                    field="Strength / Dosage",
                    scanned_value=detected_strength,
                    verified_value=matched_med.strength,
                    risk_note=f"Packaging indicates '{detected_strength}', but authorized product is registered as '{matched_med.strength}'."
                ))

        # Check manufacturer mismatch
        if detected_mfg and matched_med.manufacturer:
            if not any(part.lower() in detected_mfg.lower() for part in matched_med.manufacturer.split()[:2]):
                discrepancies.append(DiscrepancyAlert(
                    field="Manufacturer Name",
                    scanned_value=detected_mfg,
                    verified_value=matched_med.manufacturer,
                    risk_note=f"Scanned manufacturer does not match registered manufacturer '{matched_med.manufacturer}'."
                ))

        if discrepancies:
            fake_warning = (
                "Packaging Discrepancy Notice: The extracted packaging details differ from verified pharmaceutical "
                "regulatory records. While variations in packaging or regional batches can exist, consult your dispensing "
                "pharmacist or official regulatory authority to verify authenticity. Do not consume if packaging appears tampered."
            )

    # Calculate confidence score
    fields_found = sum([
        1 if detected_brand or detected_generic else 0,
        1 if detected_strength else 0,
        1 if detected_expiry else 0,
        1 if detected_batch else 0,
    ])
    confidence = min(98.0, max(45.0, (fields_found / 4.0) * 100.0))

    return OcrStripResponse(
        is_clear=True,
        confidence_score=confidence,
        detected_brand_name=detected_brand or (clean_text.split()[:2] if clean_text else "Unknown"),
        matched_medicine_id=matched_med.id if matched_med else None,
        detected_generic_salt=detected_generic,
        detected_strength=detected_strength or (matched_med.strength if matched_med else None),
        detected_manufacturer=detected_mfg or (matched_med.manufacturer if matched_med else None),
        detected_expiry_date=detected_expiry,
        detected_batch_number=detected_batch,
        packaging_discrepancies=discrepancies,
        fake_medicine_warning=fake_warning,
        raw_extracted_text=raw_text,
        clarity_message="Text recognized successfully. Please review the extracted fields below before saving to your cabinet."
    )

def parse_prescription_text(raw_text: str, db: Session) -> OcrPrescriptionResponse:
    text = raw_text.strip()
    lines = [line.strip() for line in raw_text.splitlines() if line.strip()]

    if len(text) < 8:
        return OcrPrescriptionResponse(
            is_clear=False,
            confidence_score=0.0,
            medicines=[],
            unclear_segments=[],
            raw_extracted_text=raw_text,
            verification_warning="Prescription slip text is unreadable or blurry. Please upload a clear, well-lit image."
        )

    all_medicines = db.query(Medicine).all()
    extracted_items: List[ExtractedPrescriptionItem] = []
    unclear_segments: List[str] = []

    for line in lines:
        matched = False
        for med in all_medicines:
            brand_keyword = med.brand_name.split()[0]
            if re.search(rf'\b{re.escape(brand_keyword)}\b', line, re.IGNORECASE):
                # Extract frequency/instructions
                freq_match = re.search(r'(?:once|twice|thrice|\b1-0-1\b|\b1-0-0\b|\b0-0-1\b|daily|after meals|before meals|b\.?i\.?d|t\.?i\.?d|o\.?d)', line, re.IGNORECASE)
                duration_match = re.search(r'(\d+\s*(?:days|weeks|months|d|w))', line, re.IGNORECASE)

                extracted_items.append(ExtractedPrescriptionItem(
                    medicine_name=med.brand_name,
                    dosage=med.strength,
                    frequency=freq_match.group(0) if freq_match else "As directed by physician",
                    duration=duration_match.group(1) if duration_match else "As prescribed",
                    is_ambiguous=False
                ))
                matched = True
                break

        if not matched and len(line) > 10 and not any(skip in line.lower() for skip in ['dr.', 'clinic', 'hospital', 'date', 'rx', 'patient', 'age']):
            unclear_segments.append(line)

    return OcrPrescriptionResponse(
        is_clear=True,
        confidence_score=85.0 if extracted_items else 45.0,
        medicines=extracted_items,
        unclear_segments=unclear_segments[:5],
        raw_extracted_text=raw_text,
        verification_warning=(
            "Clinical Safety Rule: Medical prescriptions must be verified with your licensed healthcare provider. "
            "Never guess unclear handwriting or altered dosage instructions."
        )
    )
