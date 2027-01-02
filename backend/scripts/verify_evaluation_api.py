"""Exercise all 96 playground examples through FastAPI and the real local worker.

Run as python -m scripts.verify_evaluation_api from backend, in a new process.
The database and signing key below are confined to this verification process.
"""
import os
import secrets
import time
from pathlib import Path
from tempfile import TemporaryDirectory

from fastapi.testclient import TestClient
from sqlalchemy import event


def check(client, subject, questions, kind):
    session = client.post("/api/sessions", json={"category_slug": subject, "num_questions": len(questions)})
    session.raise_for_status()
    data = session.json()
    path = f"/api/sessions/{data['id']}"
    assert len(data["answers"]) == len(questions)
    assert client.get(path + "/evaluation").status_code == 409
    expected = {}
    for answer in data["answers"]:
        item = questions[answer["question"]["text"]]
        answer_id = answer["id"]
        expected[answer_id] = item["id"]
        response = client.put(f"{path}/answers/{answer_id}", json={"answer_text": item["samples"][kind]})
        response.raise_for_status()
        assert "reference_answer" not in response.text
    client.post(path + "/complete").raise_for_status()
    client.post(path + "/complete").raise_for_status()
    deadline = time.monotonic() + 240
    while True:
        response = client.get(path + "/evaluation")
        response.raise_for_status()
        report = response.json()
        if report["status"] == "ready":
            break
        assert report["status"] in {"running", "queued"}, report["status"]
        assert report["score"] is None and not report["answers"]
        if time.monotonic() > deadline:
            raise TimeoutError(path)
        time.sleep(.35)
    assert client.get(path + "/evaluation").json() == report
    assert client.post(path + "/evaluation").json() == report
    assert {a["answer_id"] for a in report["answers"]} == set(expected)
    assert len(report["answers"]) == len(expected)
    assert all(field not in response.text for field in ('"rubric"', '"reference_answer"', '"matched_terms"'))
    for answer in report["answers"]:
        score = answer["score"]
        assert answer["feedback"]["summary"] and answer["feedback"]["concepts"]
        assert {"correct": score == 100, "partial": 0 < score < 100, "incorrect": score == 0}[kind], (
            expected[answer["answer_id"]], kind, score)
    history = client.get("/api/sessions").json()
    row = next(s for s in history if s["id"] == data["id"])
    assert row["evaluation_status"] == "ready" and row["practice_score"] == report["score"]
    print(subject, kind, len(expected), "answers passed, session score", report["score"], flush=True)
    return len(expected)


def main():
    with TemporaryDirectory() as temp:
        url = "sqlite:///" + (Path(temp) / "reports.db").as_posix()
        os.environ["DATABASE_URL"] = url
        os.environ["SECRET_KEY"] = secrets.token_hex(32)
        os.environ["HF_HUB_OFFLINE"] = "1"
        from app.database import Base, engine, SessionLocal
        from app.main import app
        from app.models import Category, Concept, Question, User
        from app.security import create_access_token
        from .playground import CATALOG, RUBRICS

        if engine.url.get_backend_name() != "sqlite" or Path(engine.url.database) != Path(temp) / "reports.db":
            raise RuntimeError("Run this check in a fresh process with isolated storage")
        # SQLite spells the application's MySQL RAND() function differently.
        @event.listens_for(engine, "connect")
        def register_random(connection, _):
            connection.create_function("rand", 0, lambda: secrets.randbelow(1_000_000))

        Base.metadata.create_all(engine)
        count = 0
        try:
            with SessionLocal.begin() as db:
                db.add(User(id=1, full_name="Test", email="sample@example.org", password_hash="unused"))
            with TestClient(app) as client:
                client.headers.update({"Authorization": "Bearer " + create_access_token(1)})
                for subject in CATALOG:
                    # Only one batch is active so the random interview selector visits every question.
                    slug = subject["id"]
                    for start in range(0, len(subject["items"]), 8):
                        batch = subject["items"][start:start+8]
                        with SessionLocal.begin() as db:
                            category = db.query(Category).filter_by(slug=slug).first()
                            if category is None:
                                category = Category(name=subject["name"], slug=slug)
                                db.add(category)
                            for old in category.questions:
                                old.is_active = False
                            for item in batch:
                                rubric = RUBRICS[item["id"]]
                                db.add(Question(category=category, text=rubric.text, difficulty=item["difficulty"],
                                                reference_answer=rubric.reference_answer,
                                                concepts=[Concept(**c.model_dump(mode="json")) for c in rubric.concepts]))
                        for kind in ("correct", "partial", "incorrect"):
                            count += check(client, slug, {item["text"]: item for item in batch}, kind)
            if count != 96:
                raise AssertionError(count)
            print("Passed all 96 answer checks across 12 completed interviews.")
        finally:
            engine.dispose()


if __name__ == "__main__":
    main()
