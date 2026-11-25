from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, func
from sqlalchemy.orm import Session
from ..database import get_db
from ..deps import get_current_user, require_admin
from ..models import Category, Question, User
from ..schemas.question import CategoryOut, QuestionOut, QuestionAdminOut

router = APIRouter(prefix="/api", tags=["questions"])


@router.get("/categories", response_model=list[CategoryOut])
def list_categories(
    db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    rows = db.execute(
        select(Category, func.count(Question.id))
        .outerjoin(
            Question,
            (Question.category_id == Category.id) & (Question.is_active.is_(True)),
        )
        .group_by(Category.id)
        .order_by(Category.name)
    ).all()
    return [
        CategoryOut(
            id=c.id,
            name=c.name,
            slug=c.slug,
            description=c.description,
            question_count=n,
        )
        for c, n in rows
    ]


@router.get("/questions", response_model=list[QuestionOut])
def list_questions(
    category: str | None = None,
    difficulty: str | None = None,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    stmt = select(Question).where(Question.is_active.is_(True))
    if category:
        stmt = stmt.join(Category).where(Category.slug == category)
    if difficulty:
        stmt = stmt.where(Question.difficulty == difficulty)
    return db.scalars(stmt.order_by(Question.id)).all()


@router.get("/admin/questions/{question_id}", response_model=QuestionAdminOut)
def get_question_admin(
    question_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    question = db.get(Question, question_id)
    if question is None:
        raise HTTPException(status_code=404, detail="Question not found")
    return question