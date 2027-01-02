"""Create a blinded JSON review set from synthetic answers only."""
import argparse
import json
from pathlib import Path
from random import Random

from .evaluation_cases import cases


def review_rows():
    rows = list(cases())
    Random(5109).shuffle(rows)
    for number, case in enumerate(rows, 1):
        yield {
            "review_id": number,
            "question": case.question.text,
            "criterion": case.focus.name,
            "description": case.focus.description,
            "answer": case.text,
            "fully_covered": None,
            "notes": "",
        }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="New file for private review")
    path = parser.parse_args().output
    # Refuse to overwrite an existing review.
    with path.open("x", encoding="utf-8") as out:
        json.dump(list(review_rows()), out, indent=2, ensure_ascii=False)


if __name__ == "__main__":
    main()
