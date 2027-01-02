"""Public practice results. Keep model internals and reference material private."""
from typing import Literal

from pydantic import BaseModel, Field

from ..evaluation.feedback import Feedback


class AnswerReport(BaseModel):
    answer_id: int
    status: Literal["evaluated", "skipped", "insufficient", "off_topic"]
    score: float
    similarity: float | None
    feedback: Feedback


class SessionReport(BaseModel):
    session_id: int
    status: Literal["not_requested", "queued", "running", "failed", "ready"]
    score: float | None = None
    answers: list[AnswerReport] = Field(default_factory=list)
