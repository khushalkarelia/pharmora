from fastapi import APIRouter
from app.api.v1.endpoints import (
    auth,
    medicines,
    interactions,
    cabinet,
    reminders,
    dictionary,
    scanner,
    side_effects,
    pricing,
    voice_assistant
)

api_router = APIRouter()

api_router.include_router(auth.router)
api_router.include_router(medicines.router)
api_router.include_router(interactions.router)
api_router.include_router(cabinet.router)
api_router.include_router(reminders.router)
api_router.include_router(dictionary.router)
api_router.include_router(scanner.router)
api_router.include_router(side_effects.router)
api_router.include_router(pricing.router)
api_router.include_router(voice_assistant.router)
