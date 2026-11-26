
from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session

from .config import settings
from .database import get_db

from .routes import auth

from .routes import auth, questions

from .routes import auth, questions, sessions


# Initialize FastAPI application
app = FastAPI(
    title="AI Interview Evaluation System"
)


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

app.include_router(auth.router)
app.include_router(questions.router)

app.include_router(sessions.router)