"""FastAPI entrypoint for OpportunityOS – Agentic AI Opportunity Intelligence Platform."""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import init_db
from app.routers import applications, dashboard, documents, opportunities, profile
from app.services.seed_data import ensure_seeded


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize SQLite schema and seed demo data on startup."""
    init_db()
    await ensure_seeded()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Agentic AI Opportunity Intelligence Platform for Students",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(dashboard.router)
app.include_router(profile.router)
app.include_router(opportunities.router)
app.include_router(documents.router)
app.include_router(applications.router)


@app.get("/api/health")
def health_check():
    """Health and active AI engine status endpoint."""
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "ai_mode": settings.active_ai_provider,
    }
