"""Practice marks v1. Only weighted technical coverage contributes to credit."""
from decimal import Decimal, ROUND_HALF_UP
from typing import Iterable

from .schemas import Evaluation

SCORING_VERSION = "coverage-v1"
HUNDRED = Decimal(100)
CENT = Decimal("0.01")


def answer_score(result: Evaluation) -> Decimal:
    if result.status in {"skipped", "insufficient", "off_topic"}:
        return Decimal("0.00")
    if result.coverage is None:
        raise ValueError("Missing evaluation coverage")
    return (Decimal(str(result.coverage)) * HUNDRED).quantize(CENT, rounding=ROUND_HALF_UP)


def session_score(scores: Iterable[Decimal | None], expected: int) -> Decimal | None:
    """Average the displayed marks, including zeroes. Never publish an incomplete mean."""
    values = list(scores)
    if expected < 1 or len(values) != expected or None in values:
        return None
    if any(not 0 <= value <= HUNDRED for value in values):
        raise ValueError("Scores must be between zero and 100")
    return (sum(values) / expected).quantize(CENT, rounding=ROUND_HALF_UP)
