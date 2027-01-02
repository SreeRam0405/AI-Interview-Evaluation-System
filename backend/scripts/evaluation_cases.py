"""Synthetic probes. Expectations target ONE named concept per question."""
from dataclasses import dataclass
from pathlib import Path
import json

from app.evaluation.rubric import Criterion, Rubric
from .evaluate_sample import bank

POSITIVE = {"reference", "short", "paraphrase_a", "paraphrase_b"}
KINDS = POSITIVE | {"partial_a", "partial_b", "incorrect", "contradiction", "off_topic", "keyword_list"}


@dataclass(frozen=True)
class Case:
    key: str
    split: str
    question: Rubric
    focus: Criterion
    kind: str
    text: str
    expected: bool


def cases():
    path = Path(__file__).resolve().parents[1] / "evaluation_data/examples.json"
    examples = json.loads(path.read_text(encoding="utf-8"))
    for category, questions in bank().items():
        for number, (q, row) in enumerate(zip(questions, examples[category], strict=True), 1):
            concept = row.pop("concept")
            focus = next(c for c in q.concepts if c.name == concept)
            row.update(reference=q.reference_answer,
                       off_topic="The bakery sells fresh bread and fruit every morning.",
                       keyword_list=", ".join(focus.keywords))
            if set(row) != KINDS:
                raise ValueError(f"Missing examples for {concept}")
            for kind, text in row.items():
                yield Case(f"{category}/{number}/{kind}", "holdout" if number % 4 == 0 else "development",
                           q, focus, kind, text, kind in POSITIVE)
