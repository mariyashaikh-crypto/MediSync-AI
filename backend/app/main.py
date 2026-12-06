from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import Base, SessionLocal, engine
from app.models import TransferProposal
from app.routers import (
    consumption,
    dashboard,
    facilities,
    intelligence,
    inventory,
    medicines,
    supply_chain,
)
from app.seed import seed_database
from app.services.redistribution_engine import sync_transfer_proposals


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
        if db.query(TransferProposal).count() == 0:
            sync_transfer_proposals(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="MediSync AI API",
    description="AI-Powered Medicine Supply Intelligence Platform — Phase 2 Decision Engine",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(dashboard.router)
app.include_router(facilities.router)
app.include_router(medicines.router)
app.include_router(inventory.router)
app.include_router(consumption.router)
app.include_router(supply_chain.router)
app.include_router(intelligence.router)


@app.get("/")
def root_status():
    return {
        "status": "ok",
        "service": "MediSync AI API",
        "docs": "/docs",
        "health": "/api/health",
    }


@app.get("/api/health")
def health_check():
    return {"status": "healthy", "service": "MediSync AI Backend", "phase": 2}
