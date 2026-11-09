
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, DeclarativeBase

from .config import settings


# Create MySQL database engine
engine = create_engine(
    settings.database_url,
    pool_pre_ping=True
)


# Create database session
SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False
)


# Base class for database models
class Base(DeclarativeBase):
    pass


# Database connection dependency
def get_db():
    db = SessionLocal()

    try:
        yield db
    finally:
        db.close()
