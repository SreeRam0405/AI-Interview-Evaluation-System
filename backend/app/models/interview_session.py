from datetime import datetime
from sqlalchemy import String, DateTime, ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from ..database import Base


class InterviewSession(Base):
    __tablename__ = "interview_sessions"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    category_id: Mapped[int] = mapped_column(ForeignKey("categories.id"))
    difficulty: Mapped[str] = mapped_column(String(10))  # easy / medium / hard / mixed
    num_questions: Mapped[int]
    status: Mapped[str] = mapped_column(String(20), default="in_progress")
    started_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    completed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    category: Mapped["Category"] = relationship()
    evaluation: Mapped["EvaluationJob | None"] = relationship(viewonly=True)

    @property
    def evaluation_status(self):
        return self.evaluation.status if self.evaluation else "not_requested"

    @property
    def practice_score(self):
        return self.evaluation.score if self.evaluation_status == "ready" else None

    answers: Mapped[list["Answer"]] = relationship(
        back_populates="session",
        cascade="all, delete-orphan",
        order_by="Answer.position",
    )

    @property
    def category_name(self) -> str:
        return self.category.name

    @property
    def answered_count(self) -> int:
        return sum(1 for a in self.answers if a.answer_text)
