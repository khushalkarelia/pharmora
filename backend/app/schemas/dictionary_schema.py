from pydantic import BaseModel
from typing import Optional

class MedicalTermResponse(BaseModel):
    id: str
    term_en: str
    phonetic: Optional[str] = None
    category: Optional[str] = None
    definition_en: str
    definition_hi: str
    definition_hinglish: str
    simple_analogy: Optional[str] = None

    class Config:
        from_attributes = True
