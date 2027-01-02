import json
from pathlib import Path

from app.evaluation.rubric import Rubric

BANK = json.loads((Path(__file__).resolve().parents[1] / "seed_data/questions.json").read_text("utf-8"))
QUESTIONS = [Rubric.model_validate(q) for c in BANK["categories"] for q in c["questions"]]
