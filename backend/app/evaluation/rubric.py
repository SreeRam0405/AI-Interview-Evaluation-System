"""The evaluation input is independent of database and HTTP sessions."""
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

Term = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


class Criterion(BaseModel):
    model_config = ConfigDict(from_attributes=True, frozen=True)
    name: Term
    description: Term
    keywords: tuple[Term, ...] = Field(min_length=1)
    weight: int = Field(ge=1, le=3)


class Rubric(BaseModel):
    model_config = ConfigDict(from_attributes=True, frozen=True)
    id: int | None = None
    text: Term
    reference_answer: Term
    concepts: tuple[Criterion, ...] = Field(min_length=1)

    @model_validator(mode="after")
    def unique_names(self):
        if len({c.name.casefold() for c in self.concepts}) != len(self.concepts):
            raise ValueError("Duplicate criterion")
        return self


# One correct method suffices. Ties remain an independent requirement.
SALARY_METHODS = frozenset({
    "Subquery with MAX", "ORDER BY with LIMIT and OFFSET", "DENSE_RANK window function",
})


def groups(rubric):
    names = {c.name for c in rubric.concepts}
    if SALARY_METHODS <= names:
        yield SALARY_METHODS
        names -= SALARY_METHODS
    for name in sorted(names):
        yield {name}
