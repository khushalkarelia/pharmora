from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from app.core.database import get_db
from app.models.dictionary import MedicalTerm
from app.schemas.dictionary_schema import MedicalTermResponse

router = APIRouter(prefix="/dictionary", tags=["Trilingual Medical Dictionary"])

@router.get("", response_model=List[MedicalTermResponse])
def search_dictionary(
    q: Optional[str] = Query(None, description="Search medical term in English, Hindi or Hinglish"),
    category: Optional[str] = Query(None, description="Filter by category"),
    db: Session = Depends(get_db)
):
    """
    Search medical terminology and understand definitions in English, Hindi, and Hinglish.
    Features simplified real-world analogies suitable for patients.
    """
    query = db.query(MedicalTerm)

    if category:
        query = query.filter(MedicalTerm.category.ilike(f"%{category}%"))

    if q:
        search_filter = f"%{q}%"
        query = query.filter(
            (MedicalTerm.term_en.ilike(search_filter)) |
            (MedicalTerm.definition_en.ilike(search_filter)) |
            (MedicalTerm.definition_hi.ilike(search_filter)) |
            (MedicalTerm.definition_hinglish.ilike(search_filter))
        )

    terms = query.order_by(MedicalTerm.term_en.asc()).all()
    return [MedicalTermResponse.model_validate(t) for t in terms]

@router.get("/{term_id}", response_model=MedicalTermResponse)
def get_term_by_id(term_id: str, db: Session = Depends(get_db)):
    """Retrieve detailed definition and analogy for a specific medical term."""
    term = db.query(MedicalTerm).filter(MedicalTerm.id == term_id).first()
    if not term:
        raise HTTPException(status_code=404, detail="Medical term not found in glossary.")
    return MedicalTermResponse.model_validate(term)
