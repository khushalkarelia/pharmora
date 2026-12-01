import uuid
from sqlalchemy import Column, String, Text
from app.core.database import Base

def generate_uuid() -> str:
    return str(uuid.uuid4())

class MedicalTerm(Base):
    """Trilingual medical terminology glossary (English, Hindi, Hinglish)"""
    __tablename__ = "medical_terms"

    id = Column(String(36), primary_key=True, default=generate_uuid, index=True)
    term_en = Column(String(255), unique=True, index=True, nullable=False)
    phonetic = Column(String(255), nullable=True)
    category = Column(String(100), index=True, nullable=True) # Pharmacology, Pathology, Anatomy
    
    definition_en = Column(Text, nullable=False)
    definition_hi = Column(Text, nullable=False)
    definition_hinglish = Column(Text, nullable=False)
    simple_analogy = Column(Text, nullable=True)
