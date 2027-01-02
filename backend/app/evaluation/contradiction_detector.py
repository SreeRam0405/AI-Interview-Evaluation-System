"""Narrow claim checks for the bank. Absence of a rule is not proof of correctness."""
import re
from dataclasses import dataclass

from .preprocessing import normalize
from .concept_evaluator import State


@dataclass(frozen=True)
class Claim:
    concept: str
    subject: str
    supports: str
    opposes: str


CHANGE = r"(?:(?:is|are) (?:mutable|not immutable)|can be (?:edited|changed|modified))"
FIXED = r"(?:(?:is|are) (?:immutable|not mutable|fixed)|cannot be (?:edited|changed|modified))"
REMOVE = r"(?:removes?|eliminates?|discards?) (?:all )?duplicates?(?: rows)?"
RETAIN = r"(?:(?:keeps?|retains?|preserves?|allows?) (?:all )?duplicates?|does not remove duplicates?)"

CLAIMS = (
    Claim("Mutability", "lists?", CHANGE, FIXED),
    Claim("Mutability", "tuples?", FIXED, CHANGE),
    Claim("Syntax", "lists?", r"use[s]? square brackets", r"use[s]? parentheses"),
    Claim("Syntax", "tuples?", r"use[s]? parentheses", r"use[s]? square brackets"),
    Claim("Equality operator", r"==(?: operator)?", r"(?:checks?|compares?) (?:values?|equality)",
          r"(?:checks?|compares?) (?:object )?identity"),
    Claim("Identity operator", r"is(?: operator)?", r"(?:checks?|compares?) (?:object )?identity",
          r"(?:checks?|compares?) (?:values?|equality)"),
    Claim("*args", r"\*args", r"(?:collects?|takes?) positional", r"(?:collects?|takes?) keyword"),
    Claim("**kwargs", r"\*\*kwargs", r"(?:collects?|takes?) keyword", r"(?:collects?|takes?) positional"),
    Claim("Primary key uniqueness", r"primary keys?",
          r"(?:uniquely identif(?:y|ies)|cannot (?:be|contain) null|(?:is|are) unique)",
          r"(?:(?:can|may) (?:be|contain) null|(?:is|are) not unique|allows? duplicates?)"),
    Claim("Foreign key reference", r"foreign keys?", r"(?:references?|points? to)",
          r"(?:cannot reference|must be unique)"),
    Claim("UNION removes duplicates", "union", REMOVE, RETAIN),
    Claim("UNION ALL keeps duplicates", "union all", RETAIN, REMOVE),
    Claim("WHERE filters rows", r"where(?: clause)?", r"filters? (?:individual )?rows",
          r"filters? (?:aggregated )?groups"),
    Claim("HAVING filters groups", r"having(?: clause)?", r"filters? (?:aggregated )?groups",
          r"filters? (?:individual )?rows before grouping"),
    Claim("DROP removes the table", "drop", r"(?:removes|deletes) (?:the )?table",
          r"(?:keeps|preserves) (?:the )?table"),
    Claim("TRUNCATE removes all rows", "truncate", r"(?:removes|deletes) all rows",
          r"(?:removes|deletes) (?:the )?table (?:itself|structure)"),
    Claim("Atomicity", "atomicity", r"(?:means|is) all or nothing",
          r"(?:allows|permits) partial (?:commits|updates)"),
    Claim("MySQL default", r"(?:mysql|innodb)(?:'s)? default isolation(?: level)?",
          r"is repeatable read", r"is (?:read committed|read uncommitted|serializable)"),
)


def check_claims(name: str, passages: tuple[str, ...]):
    """Return a state override, plus the exact passages that triggered it."""
    rules = [c for c in CLAIMS if c.concept == name]
    if not rules:
        return None, ()
    positive, negative, evidence = set(), set(), []
    for original in passages:
        line = normalize(original).replace("\x60", "")
        for rule in rules:
            subject = r"(?<![\w*])" + rule.subject + r"\s+"
            for pattern, hits in ((rule.supports, positive), (rule.opposes, negative)):
                if re.search(subject + "(?:" + pattern + r")\b", line):
                    hits.add(rule.subject)
                    if original not in evidence:
                        evidence.append(original)
    if positive & negative:
        return State.UNCERTAIN, tuple(evidence)
    if negative:
        return State.CONTRADICTED, tuple(evidence)
    if positive:
        state = State.COVERED if len(positive) == len(rules) else State.PARTIAL
        return state, tuple(evidence)
    return None, ()
