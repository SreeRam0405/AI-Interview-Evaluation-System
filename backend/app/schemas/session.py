from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field
from .question import QuestionOut


class SessionCreate(BaseModel):
    category_slug: str
    difficulty: Literal["easy", "medium", "hard", "mixed"] = "mixed"
    num_questions: int = Field(default=5, ge=1, le=10)


class AnswerSubmit(BaseModel):
    answer_text: str = Field(min_length=1, max_length=5000)
    input_mode: Literal["text", "voice"] = "text"
    time_taken_seconds: int | None = Field(default=None, ge=0, le=3600)


class AnswerItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    position: int
    question: QuestionOut
    answer_text: str | None
    input_mode: str
    time_taken_seconds: int | None
    submitted_at: datetime | None


class SessionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    category_name: str
    difficulty: str
    num_questions: int
    status: str
    started_at: datetime
    completed_at: datetime | None
    answers: list[AnswerItemOut]


class SessionSummaryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    category_name: str
    difficulty: str
    num_questions: int
    answered_count: int
    evaluation_status: str
    practice_score: float | None
    status: str
    started_at: datetime
