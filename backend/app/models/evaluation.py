"""Persistent local evaluation jobs and private, per-answer evidence."""
from datetime import datetime
from decimal import Decimal

from sqlalchemy import DateTime, ForeignKey, JSON, Numeric, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ..database import Base


class EvaluationJob(Base):
    __tablename__ = "evaluation_jobs"

    session_id: Mapped[int] = mapped_column(
        ForeignKey("interview_sessions.id", ondelete="CASCADE"), primary_key=True)
    status: Mapped[str] = mapped_column(String(16), default="queued", index=True)
    requested_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    lease_token: Mapped[str | None] = mapped_column(String(32))
    lease_until: Mapped[datetime | None]
    finished_at: Mapped[datetime | None]
    score: Mapped[Decimal | None] = mapped_column(Numeric(5, 2))
    scoring_version: Mapped[str] = mapped_column(String(32))
    results: Mapped[list["AnswerEvaluation"]] = relationship(
        cascade="all, delete-orphan", order_by="AnswerEvaluation.answer_id")


class AnswerEvaluation(Base):
    __tablename__ = "answer_evaluations"

    answer_id: Mapped[int] = mapped_column(ForeignKey("answers.id", ondelete="CASCADE"), primary_key=True)
    session_id: Mapped[int] = mapped_column(
        ForeignKey("evaluation_jobs.session_id", ondelete="CASCADE"), index=True)
    # Store the rubric once at completion, including weights and reference text.
    rubric: Mapped[dict] = mapped_column(JSON)
    evidence: Mapped[dict | None] = mapped_column(JSON(none_as_null=True))
    feedback: Mapped[dict | None] = mapped_column(JSON(none_as_null=True))
    score: Mapped[Decimal | None] = mapped_column(Numeric(5, 2))
