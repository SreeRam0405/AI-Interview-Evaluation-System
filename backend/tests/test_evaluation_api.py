"""Exercise real auth, transaction boundaries and the durable worker on isolated data."""
import unittest
from datetime import timedelta

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.evaluation.jobs import claim, now, process_one
from app.evaluation.schemas import Evaluation
from app.main import app
from app.models import Answer, Category, Concept, EvaluationJob, InterviewSession, Question, User
from app.security import create_access_token


class ReportTests(unittest.TestCase):
    def setUp(self):
        engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
        self.addCleanup(engine.dispose)
        Base.metadata.create_all(engine)
        self.factory = sessionmaker(engine)

        def database():
            with self.factory() as db:
                yield db
        app.dependency_overrides[get_db] = database
        self.addCleanup(app.dependency_overrides.pop, get_db)
        # Don't run the live database worker in unit tests.
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        with self.factory.begin() as db:
            for i in (1, 2):
                db.add(User(id=i, full_name="Test", email=f"{i}@example.org", password_hash="test"))
            category = Category(name="Python", slug="python")
            question = Question(id=1, category=category, text="Compare tuples and lists.", difficulty="easy",
                                reference_answer="Private reference.", concepts=[
                                    Concept(name="Mutability", description="Private description.",
                                            keywords=["mutable"], weight=3)])
            db.add(InterviewSession(id=1, user_id=1, category=category, difficulty="easy", num_questions=2,
                                    answers=[Answer(id=1, position=1, question=question,
                                                    answer_text="Lists are mutable. Tuples are immutable."),
                                             Answer(id=2, position=2, question=question)]))
        self.path = "/api/sessions/1"
        self.report = self.path + "/evaluation"
        self.client.headers.update(self.auth(1))

    def auth(self, uid):
        return {"Authorization": "Bearer " + create_access_token(uid)}

    def complete(self):
        response = self.client.post(self.path + "/complete")
        self.assertEqual(response.status_code, 200, response.text)
        self.assertNotIn("reference_answer", response.text)

    def process(self):
        return process_one(self.factory)

    def test_authenticated_completed_owner_only(self):
        for method in (self.client.get, self.client.post):
            self.assertEqual(method(self.report, headers={"Authorization": "Bearer invalid"}).status_code, 401)
            self.assertEqual(method(self.report, headers=self.auth(2)).status_code, 404)
            self.assertEqual(method(self.report).status_code, 409)
        self.assertFalse(self.process())
        self.complete()
        for method in (self.client.get, self.client.post):
            self.assertEqual(method(self.report, headers=self.auth(2)).status_code, 404)
        self.assertEqual(self.client.put(self.path + "/answers/1",
                                         json={"answer_text": "edit"}).status_code, 400)

    def test_completion_refresh_and_score(self):
        self.complete()
        self.complete()
        self.assertEqual(self.client.post(self.report).json()["status"], "queued")
        with self.factory.begin() as db:
            db.get(Question, 1).reference_answer = "Changed later"
            self.assertEqual(db.get(EvaluationJob, 1).results[0].rubric["reference_answer"], "Private reference.")
        calls = []

        def score(rubric, answer):
            calls.append(rubric.reference_answer)
            return Evaluation(question_id=1, status="evaluated", relevance="relevant", coverage=1,
                              flags=(), reference_similarity=.85)

        self.assertTrue(process_one(self.factory, score))
        self.assertEqual(calls, ["Private reference."])
        self.assertFalse(self.process())
        report = self.client.get(self.report).json()
        self.assertEqual(report["score"], 50)
        self.assertEqual([a["score"] for a in report["answers"]], [100, 0])
        self.assertEqual(report, self.client.post(self.report).json())
        self.assertEqual(self.client.get("/api/sessions").json()[0]["practice_score"], 50)
        self.assertNotIn("Private", str(report))
        self.assertNotIn("matched_terms", str(report))

    def test_old_session_failure_and_retry(self):
        with self.factory.begin() as db:
            db.get(InterviewSession, 1).status = "completed"
        self.assertEqual(self.client.get(self.report).json()["status"], "not_requested")
        self.client.post(self.report)

        def unavailable(rubric, text):
            raise RuntimeError("sensitive details")

        with self.assertLogs("app.evaluation.jobs", level="ERROR"):
            process_one(self.factory, unavailable)
        result = self.client.get(self.report).json()
        self.assertEqual(result["status"], "failed")
        self.assertIsNone(result["score"])
        self.assertNotIn("sensitive", str(result))
        self.assertEqual(self.client.post(self.report).json()["status"], "queued")
        with self.factory.begin() as db:
            self.assertTrue(db.get(Answer, 1).answer_text)
            self.assertEqual(len(db.get(EvaluationJob, 1).results), 2)

    def test_recovery(self):
        self.complete()
        original = claim(self.factory)
        self.assertIsNone(claim(self.factory))
        with self.factory.begin() as db:
            db.get(EvaluationJob, 1).lease_until = now() - timedelta(seconds=5)
        self.assertNotEqual(original, claim(self.factory))

    def test_all_skips(self):
        with self.factory.begin() as db:
            db.get(Answer, 1).answer_text = None
        self.complete()
        self.assertTrue(self.process())
        result = self.client.get(self.report).json()
        self.assertEqual(result["score"], 0)
        self.assertEqual([x["status"] for x in result["answers"]], ["skipped", "skipped"])

    def test_expired_worker_cannot_overwrite_new_lease(self):
        self.complete()

        def slow(rubric, text):
            with self.factory.begin() as db:
                db.get(EvaluationJob, 1).lease_until = now() - timedelta(seconds=5)
            self.assertIsNotNone(claim(self.factory))
            return Evaluation(question_id=1, status="evaluated", relevance="relevant",
                              coverage=1, flags=())

        process_one(self.factory, slow)
        result = self.client.get(self.report).json()
        self.assertEqual(result["status"], "running")
        self.assertIsNone(result["score"])
        self.assertEqual(result["answers"], [])

    def test_completion_snapshot_and_job_are_atomic(self):
        from unittest.mock import patch

        with patch("app.routes.sessions.enqueue", side_effect=RuntimeError("database interrupted")):
            with self.assertRaises(RuntimeError):
                self.client.post(self.path + "/complete")
        with self.factory() as db:
            self.assertIsNone(db.get(EvaluationJob, 1))
            self.assertEqual(db.get(InterviewSession, 1).status, "in_progress")
            self.assertTrue(db.get(Answer, 1).answer_text)
        self.complete()

    def test_drafts_and_history_hide_evidence(self):
        self.assertNotIn("reference_answer", self.client.get(self.path).text)
        self.assertEqual(self.client.get("/api/sessions").json()[0]["evaluation_status"], "not_requested")
        self.assertEqual(self.client.put(self.path + "/answers/1", json={"answer_text": "   "}).status_code, 422)
        self.complete()
        self.assertEqual(self.client.get(self.report).json()["answers"], [])
        self.assertIsNone(self.client.get("/api/sessions").json()[0]["practice_score"])
        self.assertEqual(self.client.get("/api/sessions", headers=self.auth(2)).json(), [])
