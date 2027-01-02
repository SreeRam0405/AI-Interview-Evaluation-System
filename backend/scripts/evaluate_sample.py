"""Evaluate a built-in sample or standard input. No database connection needed."""
import argparse
import json
from pathlib import Path
import sys

from app.evaluation.engine import evaluate
from app.evaluation.rubric import Rubric


def bank():
    path = Path(__file__).resolve().parents[1] / "seed_data/questions.json"
    return {cat["slug"]: [Rubric.model_validate(q) for q in cat["questions"]]
            for cat in json.loads(path.read_text(encoding="utf-8"))["categories"]}


def main():
    questions = bank()
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--category", choices=questions, default="python")
    parser.add_argument("--number", type=int, default=1, help="One-based seed question number")
    parser.add_argument("--stdin", action="store_true", help="Read an answer from stdin instead of the sample")
    args = parser.parse_args()
    category = questions[args.category]
    if not 1 <= args.number <= len(category):
        parser.error("Question number outside category")
    if (args.category, args.number) != ("python", 1) and not args.stdin:
        parser.error("Provide --stdin for another question")
    answer = sys.stdin.read(5001) if args.stdin else "Lists are mutable, but tuples are immutable."
    result = evaluate(category[args.number - 1], answer)
    print(result.model_dump_json(indent=2))


if __name__ == "__main__":
    main()
