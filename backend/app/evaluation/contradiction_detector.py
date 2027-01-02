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
    Claim("Generator expression", r"generator expressions?",
          r"(?:lazily (?:produce|yield)s?|(?:produce|yield)s? \w+ (?:lazily|on demand))",
          r"(?:(?:always )?(?:allocate|build|store|compute)s? (?:all|every) \w+ (?:immediately|at once|up front)|returns? a (?:list|dictionary) by default)"),
    Claim("try and except", r"except(?: clause| block)?",
          r"(?:catches|handles) (?:matching |specific )?(?:exceptions?|errors?)",
          r"(?:never (?:runs|executes|catches) (?:when (?:a |the )?)?matching exceptions?|always runs even without an exception)"),
    Claim("Static method", r"static methods?",
          r"(?:take|receive)s? no implicit (?:first )?argument",
          r"(?:always |automatically )?(?:take|receive)s? (?:self|cls) as (?:their|an?|the|its) (?:first )?implicit argument"),
    Claim("Shallow copy", r"shallow cop(?:y|ies)",
          r"(?:shares?|reuses?) (?:the )?(?:nested|inner) objects",
          r"(?:always )?(?:clones?|copies?) (?:all|every) (?:nested|inner) objects? recursively"),
    Claim("Evaluated once at definition", r"default (?:argument|value|list)s?",
          r"(?:are|is) (?:created|evaluated) once (?:at|when)",
          r"(?:are|is) (?:recreated|evaluated|created) (?:on|for) (?:each|every) call"),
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
    Claim("Inner join", r"inner joins?",
          r"returns? (?:only )?(?:the )?matching (?:rows?|records?|pairs?)",
          r"(?:always )?(?:returns?|includes?|keeps?) (?:all |every |the )?unmatched (?:rows?|records?)"),
    Claim("First normal form", r"(?:first normal form|1nf)",
          r"(?:requires?|ensures?) atomic (?:values|attributes)",
          r"(?:requires?|allows?|permits?) repeating groups"),
    Claim("Correlated subquery", r"correlated subquer(?:y|ies)",
          r"(?:depends? on|references?) (?:the |its |an )?outer query",
          r"(?:never references?|is independent of|does not reference) (?:the |its |an )?outer query"),
    Claim("Trigger", r"(?:database |sql )?triggers?",
          r"(?:fire|run)s? automatically (?:on|before|after)",
          r"(?:never (?:fire|run)s? automatically|must (?:always )?be (?:called|invoked) manually)"),
    Claim("Reference counting", r"(?:reference count|refcount) (?:reaches|hits|drops to) (?:zero|0),?",
          r"(?:(?:the |an )?object is (?:usually )?(?:freed|deallocated|released))",
          r"(?:(?:the |an )?object (?:must |will )?(?:remain|stay)s? alive forever)"),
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
            # "non-correlated" and "non correlated" refer to the opposite subject.
            subject = r"(?<![\w*])(?<!non[- ‐‑])" + rule.subject + r"\s+"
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
