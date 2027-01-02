from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, func
from sqlalchemy.orm import Session, joinedload, selectinload
from ..evaluation.jobs import enqueue, wake
from ..models import EvaluationJob
from ..schemas.evaluation import AnswerReport, SessionReport
from ..database import get_db
from ..deps import get_current_user
from ..models import Answer, Category, InterviewSession, Question, User
from ..schemas.session import (
    AnswerItemOut,
    AnswerSubmit,
    SessionCreate,
    SessionOut,
    SessionSummaryOut,
)

router = APIRouter(prefix="/api/sessions", tags=["sessions"])


def get_own_session(db: Session, session_id: int, user: User, *, lock=False) -> InterviewSession:
    session = db.get(InterviewSession, session_id, with_for_update=lock)
    if session is None or session.user_id != user.id:
        raise HTTPException(status_code=404, detail="Session not found")
    return session


@router.post("", response_model=SessionOut, status_code=201)
def create_session(
    data: SessionCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    category = db.scalar(select(Category).where(Category.slug == data.category_slug))
    if category is None:
        raise HTTPException(status_code=404, detail="Category not found")

    stmt = select(Question).where(
        Question.category_id == category.id, Question.is_active.is_(True)
    )
    if data.difficulty != "mixed":
        stmt = stmt.where(Question.difficulty == data.difficulty)

    questions = db.scalars(stmt.order_by(func.rand()).limit(data.num_questions)).all()
    if not questions:
        raise HTTPException(
            status_code=400, detail="No questions available for these settings"
        )

    session = InterviewSession(
        user_id=user.id,
        category_id=category.id,
        difficulty=data.difficulty,
        num_questions=len(questions),
    )
    session.answers = [
        Answer(question_id=q.id, position=i) for i, q in enumerate(questions, start=1)
    ]
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


@router.get("", response_model=list[SessionSummaryOut])
def list_sessions(
    db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    stmt = (
        select(InterviewSession)
        .options(joinedload(InterviewSession.evaluation), joinedload(InterviewSession.category),
                 selectinload(InterviewSession.answers))
        .where(InterviewSession.user_id == user.id)
        .order_by(InterviewSession.started_at.desc())
        .limit(20)
    )
    return db.scalars(stmt).all()


@router.get("/{session_id}", response_model=SessionOut)
def get_session(
    session_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return get_own_session(db, session_id, user)


@router.put("/{session_id}/answers/{answer_id}", response_model=AnswerItemOut)
def submit_answer(
    session_id: int,
    answer_id: int,
    data: AnswerSubmit,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    session = get_own_session(db, session_id, user, lock=True)
    if session.status != "in_progress":
        raise HTTPException(status_code=400, detail="This interview is already completed")

    answer = db.get(Answer, answer_id)
    if answer is None or answer.session_id != session.id:
        raise HTTPException(status_code=404, detail="Answer not found")

    if not data.answer_text.strip():
        raise HTTPException(status_code=422, detail="Enter an answer or skip this question")
    answer.answer_text = data.answer_text.strip()
    answer.input_mode = data.input_mode
    answer.time_taken_seconds = data.time_taken_seconds
    answer.submitted_at = func.now()
    db.commit()
    db.refresh(answer)
    return answer


@router.post("/{session_id}/complete", response_model=SessionOut)
def complete_session(
    session_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    session = get_own_session(db, session_id, user, lock=True)
    if session.status == "in_progress":
        session.status = "completed"
        session.completed_at = func.now()
        enqueue(db, session)
        db.commit()
        wake.set()
        db.refresh(session)
    return session


def report(job, session_id):
    if job is None:
        return SessionReport(session_id=session_id, status="not_requested")
    if job.status != "ready":
        return SessionReport(session_id=session_id, status=job.status)
    return SessionReport(session_id=session_id, status=job.status, score=job.score, answers=[
        AnswerReport(answer_id=row.answer_id, status=row.evidence["status"], score=row.score,
                     similarity=row.evidence["reference_similarity"], feedback=row.feedback)
        for row in job.results
    ])


@router.get("/{session_id}/evaluation", response_model=SessionReport)
def get_evaluation(session_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    session = get_own_session(db, session_id, user)
    if session.status != "completed":
        raise HTTPException(409, "Finish the interview to review results")
    return report(db.get(EvaluationJob, session_id), session_id)


@router.post("/{session_id}/evaluation", response_model=SessionReport)
def request_evaluation(session_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    session = get_own_session(db, session_id, user, lock=True)
    if session.status != "completed":
        raise HTTPException(409, "Finish the interview before requesting evaluation")
    job = enqueue(db, session)
    db.commit()
    wake.set()
    return report(job, session_id)
