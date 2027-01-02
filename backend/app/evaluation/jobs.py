"""Durable single-worker queue for the local interview application."""
import logging
from datetime import datetime, timedelta, timezone
from threading import Event, Thread
from uuid import uuid4

from sqlalchemy import and_, or_, select
from sqlalchemy.orm import selectinload

from ..database import SessionLocal
from ..models import Answer, AnswerEvaluation, EvaluationJob, InterviewSession, Question
from .engine import evaluate
from .feedback import feedback
from .rubric import Rubric
from .schemas import Evaluation
from .scoring import SCORING_VERSION, answer_score, session_score

log = logging.getLogger(__name__)
wake = Event()


def now():
    return datetime.now(timezone.utc).replace(tzinfo=None)


def enqueue(db, session):
    """Caller locks the session and commits completion with its job."""
    job = db.get(EvaluationJob, session.id, with_for_update=True)
    if job is None:
        job = EvaluationJob(session_id=session.id, scoring_version=SCORING_VERSION, status="queued")
        db.add(job)
    elif job.status == "failed":
        job.status = "queued"
        job.finished_at = None
        job.scoring_version = SCORING_VERSION
    else:
        return job

    if not job.results:
        answers = db.scalars(select(Answer).where(Answer.session_id == session.id)
                             .options(selectinload(Answer.question).selectinload(Question.concepts)))
        for answer in answers:
            question = answer.question
            # Snapshot before validation so a malformed question never loses a submission.
            snapshot = dict(id=question.id, text=question.text, reference_answer=question.reference_answer,
                            concepts=[dict(name=c.name, description=c.description, keywords=c.keywords,
                                           weight=c.weight) for c in question.concepts])
            job.results.append(AnswerEvaluation(answer_id=answer.id, rubric=snapshot))
    return job


def claim(factory):
    """Reclaim expired jobs. A stale worker can't publish after losing its lease."""
    with factory.begin() as db:
        available = or_(EvaluationJob.status == "queued",
                        and_(EvaluationJob.status == "running", EvaluationJob.lease_until <= now()))
        job = db.scalar(select(EvaluationJob).where(available)
                        .order_by(EvaluationJob.requested_at, EvaluationJob.session_id)
                        .limit(1).with_for_update(skip_locked=True))
        if job is None:
            return None
        job.status = "running"
        job.lease_token = uuid4().hex
        job.lease_until = now() + timedelta(minutes=5)
        return job.session_id, job.lease_token


def process_one(factory=SessionLocal, evaluator=evaluate):
    lease = claim(factory)
    if lease is None:
        return False
    session_id, token = lease
    try:
        # Release the connection before loading MiniLM or running inference.
        with factory() as db:
            session = db.get(InterviewSession, session_id)
            expected = session.num_questions
            rows = db.execute(select(AnswerEvaluation.answer_id, AnswerEvaluation.rubric, Answer.answer_text)
                              .join(Answer, Answer.id == AnswerEvaluation.answer_id)
                              .where(AnswerEvaluation.session_id == session_id,
                                     Answer.session_id == session_id)).all()
        results = {}
        for answer_id, snapshot, text in rows:
            # Skipping a question always counts as zero, even for an old
            # question whose teaching material has since become incomplete.
            if not text or not text.strip():
                outcome = Evaluation(question_id=snapshot["id"], status="skipped",
                                     relevance="unavailable", flags=("skipped",))
            else:
                outcome = evaluator(Rubric.model_validate(snapshot), text)
            results[answer_id] = (answer_score(outcome), outcome.model_dump(mode="json"),
                                  feedback(outcome).model_dump(mode="json"))
        total = session_score((r[0] for r in results.values()), expected)
        if total is None:
            raise ValueError("Incomplete evaluation")
    except Exception as exc:
        log.error("Evaluation failed for session %s (%s)", session_id, type(exc).__name__)
        total = None

    with factory.begin() as db:
        job = db.get(EvaluationJob, session_id, with_for_update=True)
        if not job or job.lease_token != token:
            return True
        if total is not None:
            for row in job.results:
                row.score, row.evidence, row.feedback = results[row.answer_id]
        job.score = total
        job.status = "ready" if total is not None else "failed"
        job.finished_at = now()
        job.lease_token = job.lease_until = None
    return True


def worker(stop):
    while not stop.is_set():
        wake.clear()
        try:
            if process_one():
                continue
        except Exception as exc:
            log.error("Evaluation queue unavailable (%s)", type(exc).__name__)
        wake.wait(5)


def start_worker():
    stop = Event()
    thread = Thread(target=worker, args=(stop,), name="interview-evaluator", daemon=True)
    thread.start()
    return stop, thread
