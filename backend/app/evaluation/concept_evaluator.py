from enum import Enum

from .config import COVERAGE_THRESHOLD
from .rubric import Rubric, groups


class State(str, Enum):
    COVERED = "covered"
    PARTIAL = "partially_covered"
    MISSING = "missing"
    UNCERTAIN = "uncertain"
    CONTRADICTED = "contradicted"


CREDIT = {State.COVERED: 1.0, State.PARTIAL: 0.5}


def semantic_state(similarity, threshold=COVERAGE_THRESHOLD):
    """Provisional evidence bands. Similarity is not a correctness probability."""
    if similarity >= threshold:
        return State.COVERED
    if similarity >= threshold - 0.14:
        return State.PARTIAL
    if similarity >= threshold - 0.26:
        return State.UNCERTAIN
    return State.MISSING


def coverage(rubric: Rubric, states: dict[str, State]) -> float:
    weights = {item.name: item.weight for item in rubric.concepts}
    total = supported = 0
    for group in groups(rubric):
        weight = max(weights[name] for name in group)
        total += weight
        supported += weight * max(CREDIT.get(states[name], 0.0) for name in group)
    return supported / total
