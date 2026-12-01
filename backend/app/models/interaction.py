import uuid
from sqlalchemy import Column, String, Text, ForeignKey
from sqlalchemy.orm import relationship
from app.core.database import Base

def generate_uuid() -> str:
    return str(uuid.uuid4())

class DrugInteraction(Base):
    """Canonical pairwise active ingredient interaction rule"""
    __tablename__ = "drug_interactions"

    id = Column(String(36), primary_key=True, default=generate_uuid, index=True)
    ingredient_a_id = Column(String(36), ForeignKey("ingredients.id"), nullable=False, index=True)
    ingredient_b_id = Column(String(36), ForeignKey("ingredients.id"), nullable=False, index=True)
    
    # Severity: 'minor' | 'moderate' | 'major' | 'severe'
    severity_level = Column(String(50), nullable=False, index=True)
    description = Column(Text, nullable=False)
    clinical_guidance = Column(Text, nullable=True)
    evidence_source = Column(String(255), default="Clinical Pharmacology Database & RxNorm")

    ingredient_a = relationship("Ingredient", foreign_keys=[ingredient_a_id])
    ingredient_b = relationship("Ingredient", foreign_keys=[ingredient_b_id])
