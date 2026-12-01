import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Text, Float, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from app.core.database import Base

def generate_uuid() -> str:
    return str(uuid.uuid4())

class Ingredient(Base):
    """Canonical active pharmaceutical ingredient (salt)"""
    __tablename__ = "ingredients"

    id = Column(String(36), primary_key=True, default=generate_uuid, index=True)
    generic_name = Column(String(255), unique=True, index=True, nullable=False)
    description = Column(Text, nullable=True)
    standard_code = Column(String(100), nullable=True)  # RxNorm or ATC code

    # Relationships
    medicines = relationship("MedicineIngredient", back_populates="ingredient")

class Medicine(Base):
    """Commercial branded or generic medicine product"""
    __tablename__ = "medicines"

    id = Column(String(36), primary_key=True, default=generate_uuid, index=True)
    brand_name = Column(String(255), index=True, nullable=False)
    manufacturer = Column(String(255), index=True, nullable=True)
    dosage_form = Column(String(100), nullable=True)  # Tablet, Syrup, Capsule, Inhaler
    strength = Column(String(100), nullable=True)     # 500mg, 650mg, 5ml
    category = Column(String(100), index=True, nullable=True) # Analgesic, Antibiotic, Antipyretic
    
    # Structured Clinical Guidance
    description = Column(Text, nullable=True)
    common_uses = Column(Text, nullable=True)
    side_effects = Column(Text, nullable=True)
    precautions = Column(Text, nullable=True)
    warnings = Column(Text, nullable=True)
    
    average_price = Column(Float, nullable=True)
    source_reference = Column(String(255), default="Verified Clinical Database (DailyMed / OpenFDA)")
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    # Relationships
    ingredients = relationship("MedicineIngredient", back_populates="medicine", cascade="all, delete-orphan")

class MedicineIngredient(Base):
    """Junction table connecting medicines with active generic ingredients"""
    __tablename__ = "medicine_ingredients"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    medicine_id = Column(String(36), ForeignKey("medicines.id"), nullable=False, index=True)
    ingredient_id = Column(String(36), ForeignKey("ingredients.id"), nullable=False, index=True)
    strength = Column(String(100), nullable=True)

    medicine = relationship("Medicine", back_populates="ingredients")
    ingredient = relationship("Ingredient", back_populates="medicines")
