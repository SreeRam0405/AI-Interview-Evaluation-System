"""Local Phase 5 demo. Never mount this instructor tool in the interview API."""
import json
from contextlib import asynccontextmanager
from pathlib import Path
from threading import Thread
from time import perf_counter

from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app.evaluation.engine import evaluate
from app.evaluation.model_loader import ModelUnavailable, get_model
from app.evaluation.rubric import Rubric

BACKEND = Path(__file__).resolve().parents[1]
DIST = BACKEND.parent / "frontend" / "playground" / "dist"


def load_questions():
    seed = json.loads((BACKEND / "seed_data/questions.json").read_text(encoding="utf-8"))
    examples = json.loads((BACKEND / "evaluation_data/examples.json").read_text(encoding="utf-8"))
    rubrics, catalog = {}, []
    for category in seed["categories"]:
        slug = category["slug"]
        items = []
        for index, (row, sample) in enumerate(zip(category["questions"], examples[slug], strict=True), 1):
            key = f"{slug}/{index}"
            rubric = Rubric.model_validate(row)
            rubrics[key] = rubric
            partial = next(c.description for c in rubric.concepts if c.name == sample["concept"])
            if key == "dbms-sql/12":
                # Valid ordering and offset, but no duplicate salary handling.
                partial = "SELECT salary FROM employees ORDER BY salary DESC LIMIT 1 OFFSET 1"
            if key == "python/1":
                partial = ("Lists are mutable, but tuples are immutable. Lists use square brackets "
                           "and tuples use parentheses. I use lists for collections that change "
                           "and tuples for fixed data such as coordinates.")
            items.append(dict(id=key, text=rubric.text, difficulty=row["difficulty"],
                              reference=rubric.reference_answer,
                              samples=dict(correct=rubric.reference_answer, partial=partial,
                                           incorrect=sample["contradiction"]),
                              criteria={c.name: c.description for c in rubric.concepts}))
        catalog.append(dict(id=slug, name=category["name"], items=items))
    return rubrics, catalog


RUBRICS, CATALOG = load_questions()


def warm_up():
    try:
        get_model()
    except ModelUnavailable:
        app.state.engine = "unavailable"
    else:
        app.state.engine = "ready"


@asynccontextmanager
async def lifespan(application):
    application.state.engine = "loading"
    Thread(target=warm_up, daemon=True).start()
    yield


app = FastAPI(lifespan=lifespan, openapi_url=None)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost"])


@app.get("/questions")
def questions():
    return CATALOG


@app.get("/status")
def status():
    return {"engine": app.state.engine}


class Submission(BaseModel):
    question: str
    answer: str = Field(max_length=5000)


@app.post("/evaluate")
def run(submission: Submission):
    rubric = RUBRICS.get(submission.question)
    if rubric is None:
        raise HTTPException(404, "Unknown question")
    if not submission.answer.strip():
        raise HTTPException(422, "Enter an answer first.")
    start = perf_counter()
    try:
        result = evaluate(rubric, submission.answer)
    except ModelUnavailable as exc:
        app.state.engine = "unavailable"
        raise HTTPException(503, "MiniLM is unavailable. Check the local model cache and retry.") from exc
    if result.status in ("evaluated", "off_topic"):
        app.state.engine = "ready"
    return {"elapsed_ms": round((perf_counter() - start) * 1000, 1),
            **result.model_dump(exclude={"question_id", "revision", "model"})}


app.mount("/", StaticFiles(directory=DIST, html=True, check_dir=False))

if __name__ == "__main__":
    import uvicorn

    if not (DIST / "index.html").exists():
        raise SystemExit("Run npm.cmd run build:playground in frontend first.")
    uvicorn.run(app, host="127.0.0.1", port=8765, access_log=False)
