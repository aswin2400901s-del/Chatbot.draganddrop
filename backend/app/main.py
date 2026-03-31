"""
VSNAP.AI Backend — FastAPI Application
"""
import logging
import socket
import uuid
import platform
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.middleware.sessions import SessionMiddleware

from app.config import settings
from app.routers import auth, flows, execute, analytics, oauth, knowledge

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    logger.info("VSNAP.AI starting up...")

    # Create tables for SQLite (skip Alembic for local dev)
    if settings.DATABASE_URL.startswith("sqlite"):
        try:
            from app.database import engine, Base
            # Import all models so they register with Base.metadata
            import app.models  # noqa
            async with engine.begin() as conn:
                await conn.run_sync(Base.metadata.create_all)
            logger.info("SQLite tables created")
        except Exception as e:
            logger.error(f"Table creation error: {e}")

    # Seed demo data
    try:
        from app.seeds.seed_data import seed
        await seed()
        logger.info("Seed data loaded")
    except Exception as e:
        logger.error(f"Seed error (non-fatal): {e}")

    # Initialize ChromaDB
    try:
        from app.services.chroma_service import get_chroma_client
        get_chroma_client()
        logger.info("ChromaDB ready")
    except Exception as e:
        logger.warning(f"ChromaDB init failed (non-fatal, keyword search fallback): {e}")




    yield

    # Shutdown
    logger.info("VSNAP.AI shutting down...")


app = FastAPI(
    title="VSNAP.AI API",
    description="Visual No-Code Chatbot Builder for Multipurpose use",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.add_middleware(SessionMiddleware, secret_key=settings.SECRET_KEY)

app.include_router(auth.router)
app.include_router(flows.router)
app.include_router(execute.router)

app.include_router(analytics.router)
app.include_router(oauth.router)
app.include_router(knowledge.router)


@app.get("/health")
async def health():
    return {"status": "healthy", "service": "vsnap-ai"}


@app.get("/")
async def root():
    return {"message": "VSNAP.AI API v1.0", "docs": "/docs"}


@app.exception_handler(Exception)
async def global_exception_handler(request, exc):
    logger.error(f"Unhandled exception: {exc}", exc_info=True)
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
