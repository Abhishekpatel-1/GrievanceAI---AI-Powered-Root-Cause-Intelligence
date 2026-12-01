"""Main FastAPI application entry point for GrievanceAI."""

from contextlib import asynccontextmanager
import os
from typing import Any, Dict

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

import models  # noqa: F401 - ensures all ORM models register with Base.metadata
from database import Base, SessionLocal, engine
from routers import (
    ai_analysis,
    analytics,
    auth,
    complaints,
    interventions,
    recommendations,
)
from seed_data import seed_database


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize SQLite schema and automatically seed demo data on first startup."""
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="GrievanceAI API",
    description="AI-Powered Citizen Grievance Triage, Duplicate Detection, Root Cause Discovery & Intervention Analytics API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000",
        ).split(",")
        if origin.strip()
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(complaints.router)
app.include_router(ai_analysis.router)
app.include_router(analytics.router)
app.include_router(recommendations.router)
app.include_router(interventions.router)


@app.get("/", tags=["Health"])
def read_root() -> Dict[str, Any]:
    """Return API metadata and available endpoint groups."""
    return {
        "name": "GrievanceAI API",
        "version": "1.0.0",
        "status": "running",
        "docs_url": "/docs",
        "openapi_url": "/openapi.json",
        "endpoints": {
            "auth": "/api/auth",
            "complaints": "/api/complaints",
            "ai_analysis": "/api/ai",
            "analytics": "/api/analytics",
            "recommendations": "/api/recommendations",
            "actions": "/api/actions",
            "interventions": "/api/interventions",
        },
    }


@app.get("/health", tags=["Health"])
def health_check() -> Dict[str, str]:
    """Health check endpoint."""
    return {"status": "healthy"}
