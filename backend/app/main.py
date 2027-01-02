from contextlib import asynccontextmanager

from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session

from .config import settings
from .database import get_db

from .evaluation.jobs import start_worker, wake
from .routes import auth, questions, sessions


@asynccontextmanager
async def lifespan(application):
    stop, thread = start_worker()
    try:
        yield
    finally:
        stop.set()
        wake.set()
        thread.join(timeout=3)


# Initialize FastAPI application
app = FastAPI(title="AI Interview Evaluation System", lifespan=lifespan)


# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Database health check
@app.get("/api/health")
def health(db: Session = Depends(get_db)):

    db.execute(text("SELECT 1"))

    return {
        "status": "ok",
        "database": "connected"
    }

app.include_router(auth.router)
app.include_router(questions.router)

app.include_router(sessions.router)
