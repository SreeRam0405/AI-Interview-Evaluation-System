"""Internal results, never exposed as a student API schema."""
from typing import Literal

from pydantic import BaseModel, Field

from .concept_evaluator import State
from .config import COVERAGE_THRESHOLD, MODEL


class Finding(BaseModel):
    concept: str
    weight: int
    state: State
    similarity: float = Field(ge=-1, le=1)
    matched_terms: tuple[str, ...]
    evidence: tuple[str, ...]
    reason: str
    alternative_group: str | None = None


class Evaluation(BaseModel):
    question_id: int | None
    status: Literal["evaluated", "skipped", "insufficient", "off_topic"]
    relevance: Literal["relevant", "off_topic", "uncertain", "unavailable"]
    flags: tuple[str, ...]
    reference_similarity: float | None = None
    coverage: float | None = Field(default=None, ge=0, le=1)
    findings: tuple[Finding, ...] = ()
    engine_version: str = "1.0"
    coverage_threshold: float = Field(default=COVERAGE_THRESHOLD, ge=0, le=1)
    model: str = MODEL.name
    revision: str = MODEL.revision
