import os
os.environ["DISABLE_SQLALCHEMY_CEXT"] = "1"

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.core.database import engine, Base
from app.api.v1.router import api_router
from app.seed.seed_data import seed_database

# Create tables and auto-seed database on startup
Base.metadata.create_all(bind=engine)
try:
    seed_database()
except Exception as e:
    print(f"Seed note: {e}")

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Full-Stack Healthcare Assistant & Medicine Information API for Pharmora.",
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    docs_url="/docs",
    redoc_url="/redoc"
)

# Set up CORS for React client
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix=settings.API_V1_STR)

@app.get("/", tags=["System"])
def root_endpoint():
    return {
        "project": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "status": "operational",
        "documentation": "/docs",
        "endpoints": {
            "auth": f"{settings.API_V1_STR}/auth",
            "medicines": f"{settings.API_V1_STR}/medicines",
            "interactions": f"{settings.API_V1_STR}/interactions",
            "cabinet": f"{settings.API_V1_STR}/cabinet",
            "reminders": f"{settings.API_V1_STR}/reminders",
            "dictionary": f"{settings.API_V1_STR}/dictionary"
        }
    }

@app.get("/health", tags=["System"])
def health_check():
    return {"status": "healthy", "database": "connected"}
