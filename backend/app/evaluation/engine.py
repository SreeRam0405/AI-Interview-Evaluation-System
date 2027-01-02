"""Pure application boundary for typed answers or future speech transcripts."""
import re

from .answer_validator import relevance, validate
from .concept_evaluator import State, coverage, semantic_state
from .config import COVERAGE_THRESHOLD
from .contradiction_detector import check_claims
from .keyword_matcher import matches
from .preprocessing import normalize, tokens
from .rubric import Rubric, SALARY_METHODS
from .schemas import Evaluation, Finding
from .semantic_similarity import compare

# These criteria all mention the same objects. A high match for "list" and
# "tuple" alone must not also imply an explanation of syntax or hashability.
LIST_CUES = {
    "Syntax": r"bracket|parenthes|syntax|\[|\(",
    "Performance and memory": r"memor|speed|fast|slow|efficient|space|overhead|perform|storage",
    "Dictionary keys": r"dict|key|hash|set element",
    "Use cases": r"use |using |choose|prefer|suitable|example|coordinates|records|ideal for",
}

# Topical overlap with the question alone is weak evidence. Require at
# least one indication of the property being explained for these concepts.
PROPERTY_CUES = {
    "First-class functions and closures": r"first.class|closur|capture|remember|enclosing|pass\w* as arguments",
    "@ syntax": r"@|above (?:a |the )?(?:def|function)|syntactic sugar",
    "functools.wraps": r"functools|@wraps|docstring|metadata|original (?:function.s )?name",
    "DROP removes the table": r"\bdrop\b",
    "DELETE removes selected rows": r"\bdelete\b (?:is|removes|deletes|can|uses|allows|supports)",
    "Auto-increment reset": r"increment|identity counter|sequence|resets?",
    "Non-correlated subquery": r"non[- ]?correlated|independent|runs once\b(?! (?:for|per))",
    "Subquery definition": r"nested|inside|within|enclosed|parenthes|inner query",
    "Subquery versus join": r"\bjoins?\b",
    "UNION removes duplicates": r"\bunion\b(?! all)",
    "Performance": r"speed|fast|slow|perform|cost|work|sort|efficient|overhead",
    "Rules for combining": r"columns|types|compatible|same order",
    "Column names": r"names|first select|first query",
    "HAVING filters groups": r"\bhaving\b",
    "Order of execution": r"\bfrom\b.+\bwhere\b.+\bgroup by\b|execution order|logical order",
    "Concise list creation": r"comprehension|single line|one line|concise|square brackets",
    "Generator expression": r"laz|yield|on demand|as needed|one at a time|iterator|defer",
    "Reference counting": r"zero|\b0\b|last reference|free[ds]?|reclaim|dealloc|release",
    "Inner join": r"\bmatch|satisf|equal|common|intersect|meet|correspond",
    "Identity operator": r"identity|same object|identical|memory|separate objects|id\(",
    "Subquery with MAX": r"\b(?:max|maximum|largest|highest)\b.*(?:less than|below|smaller than|<)|(?:less than|below|smaller than|<).*\b(?:max|maximum|largest|highest)\b",
    "ORDER BY with LIMIT and OFFSET": r"offset|skip|limit 1,\s*1",
    "DENSE_RANK window function": r"dense[ _-]?rank",
    "Handling duplicates": r"distinct|duplicat|ties|unique|repeated",
}

# Match relationships within a passage, after checking counterclaims.
SUPPORT = {
    "Example with lists": r"lists?.{0,80}(?:same|identical|equal).{0,70}==.{0,90}is returns false",
    "Comparing with None": r"(?:correct|recommended|prefer\w*).{0,70}\bis none\b",
    "Use cases": r"(?:decorators?|wrappers?).{0,45}(?:pass|forward)\w* arguments",
    "Conditions and nesting": r"comprehension.{0,100}(?:optional condition|filter).{0,100}\bif\b",
    "Iterator protocol": r"iterator.{0,90}__next__.{0,50}raises stopiteration",
    "nonlocal keyword": r"(?:modify|change|assign to).{0,50}enclosing (?:scope|function).{0,30}nonlocal",
    "raise": r"\braise (?:a |an )?exception.{0,50}raise keyword",
    "Custom exceptions": r"custom exceptions? by (?:subclassing|inheriting from) exception",
    "Static method": r"static method.{0,60}@staticmethod.{0,35}takes neither self nor cls",
    "Durability": r"committed.{0,50}(?:permanent|persist|survive).{0,40}(?:crash|failure)",
    "Transaction example": r"(?:bank|money) transfer.{0,60}debit.{0,30}credit.{0,40}(?:succeed|fail)",
    "Disadvantages": r"index(?:es)?.{0,65}slow down (?:insert|update|delete).{0,50}(?:extra|additional) storage",
    "Benefits": r"procedures?.{0,30}reuse.{0,50}(?:performance|security).{0,40}(?:less|reduced) network traffic",
}


ROUTINE_FACTS = (r"procedures?\b.{0,120}\bcall\b", r"function\b.{0,70}return.{0,80}\bselect\b",
                 r"trigger\b.{0,60}(?:fires|runs) automatically")
REVERSED_SALARY = re.compile(
    r"\b(?:salary|salaries)\s*(?:greater than|above|>)\s*(?:the |overall |\(\s*select )*max")


def _supports(pattern, passage):
    # Scope negation to the matched claim. Other clauses can legitimately
    # describe a limitation, a missing argument, or an exhausted iterator.
    line = normalize(passage)
    match = re.search(pattern, line)
    if not match:
        return False
    claim = line[max(0, match.start()-12):match.end()].replace("not the same object", "")
    return not re.search(r"\b(?:never|cannot|not|no)\b", claim)


def _salary_evidence(name, text):
    """Recognize common query shapes without executing SQL or claiming syntax validity."""
    sql = normalize(text)
    maximum = (len(re.findall(r"\bmax\s*\(\s*salary\s*\)", sql)) >= 2
               and bool(re.search(r"salary\s*<\s*\(\s*select\s+max", sql)))
    offset = bool(re.search(r"order by salary desc limit (?:1 offset 1|1,\s*1)\b", sql))
    ranked = ("dense_rank" in sql and "order by salary desc" in sql
              and bool(re.search(r"=\s*2\b", sql)))
    distinct = bool(re.search(r"select distinct salary\b", sql))
    return {
        "Subquery with MAX": maximum,
        "ORDER BY with LIMIT and OFFSET": offset,
        "DENSE_RANK window function": ranked,
        "Handling duplicates": maximum or ranked or (distinct and offset),
    }.get(name, False)


def _finding(concept, similarities, passages, words, salary, text, threshold, cues,
             decision, claims, blocked):
    # Reinforce only matches in the same passage as the semantic evidence.
    hits = [matches(row, concept) for row in words]
    cue = cues.get(concept.name)
    eligible = [i for i, part in enumerate(passages) if part not in blocked
                and (not cue or re.search(cue, normalize(part)))]
    best = max(eligible or range(len(passages)), key=lambda i: float(similarities[i]) + .07 * bool(hits[i]))
    score = float(similarities[best])
    terms = hits[best]
    evidence = (passages[best],)
    pattern = SUPPORT.get(concept.name)
    supporting = [i for i in eligible if pattern and _supports(pattern, passages[i])]
    if decision is not None:
        state, evidence, reason = decision, claims, "claim_rule"
    elif salary and concept.name == "Subquery with MAX" and REVERSED_SALARY.search(normalize(text)):
        state, evidence, reason = State.CONTRADICTED, (text,), "reversed_comparison"
    elif len(blocked) == len(passages):
        state, evidence, reason = State.UNCERTAIN, (), "conflicting_evidence"
    elif not eligible and not salary:
        if concept.name in PROPERTY_CUES and score >= threshold:
            state, evidence, reason = State.UNCERTAIN, (), "insufficient_property_evidence"
        else:
            state, evidence, reason = State.MISSING, (), "no_topic_evidence"
    elif supporting:
        best = max(supporting, key=lambda i: similarities[i])
        score, terms = float(similarities[best]), hits[best]
        state, evidence, reason = State.COVERED, (passages[best],), "property_rule"
    elif concept.name == "Key differences" and all(
        any(_supports(rule, passages[i]) for i in eligible) for rule in ROUTINE_FACTS
    ):
        evidence = tuple(passages[i] for i in eligible if any(_supports(rule, passages[i]) for rule in ROUTINE_FACTS))
        state, reason = State.COVERED, "property_rule"
    elif salary and _salary_evidence(concept.name, text):
        state, evidence, reason = State.COVERED, (text,), "query_pattern"
    elif salary and re.search(r"\bselect\b", normalize(text)):
        state, evidence, reason = State.UNCERTAIN, (), "unverified_query"
    else:
        state = semantic_state(score + .07 * bool(terms), threshold)
        reason = "semantic_and_terms" if terms else "semantic"
        cue = PROPERTY_CUES.get(concept.name)
        if state == State.COVERED and cue and not re.search(cue, normalize(passages[best])):
            state, reason = State.UNCERTAIN, "insufficient_property_evidence"
        if state == State.COVERED and not terms and score < .60:
            state, reason = State.UNCERTAIN, "weak_semantic_evidence"
        if not terms and state == State.PARTIAL:
            state = State.UNCERTAIN
        negative = {"never", "cannot", "not", "no"}
        if state in (State.COVERED, State.PARTIAL) and (
            negative.intersection(words[best]) and not negative.intersection(tokens(concept.description))
        ):
            state, reason = State.UNCERTAIN, "possible_negation"
        if state == State.MISSING:
            evidence = ()
    return Finding(concept=concept.name, weight=concept.weight, state=state,
                   matched_terms=terms, similarity=round(score, 6), evidence=evidence,
                   reason=reason, alternative_group="salary_method"
                   if salary and concept.name in SALARY_METHODS else None)


def evaluate(rubric: Rubric, answer: str | None, *, threshold: float = COVERAGE_THRESHOLD) -> Evaluation:
    """Assess one immutable rubric. Never use duration, user identity or input mode."""
    quality = validate(answer, rubric)
    if not quality.text:
        status = "skipped" if "skipped" in quality.flags else "insufficient"
        return Evaluation(question_id=rubric.id, status=status, flags=quality.flags, coverage_threshold=threshold,
                          relevance="unavailable")
    sim = compare(quality.text, rubric.reference_answer, tuple(c.description for c in rubric.concepts))
    return assess(rubric, quality, sim, threshold)


def assess(rubric, quality, sim, threshold):
    """Reuse the same embeddings for threshold comparisons during calibration."""
    words = [tokens(part) for part in sim.passages]
    names = {c.name for c in rubric.concepts}
    salary = SALARY_METHODS <= names
    list_question = {"Mutability", "Dictionary keys", "Syntax"} <= names
    decisions = [check_claims(c.name, sim.passages) for c in rubric.concepts]
    # A false statement cannot serve as semantic evidence for adjacent concepts.
    # Independent claims still get their own explicit rule checks.
    blocked = {p for state, evidence in decisions if state in (State.CONTRADICTED, State.UNCERTAIN)
               for p in evidence}
    if salary:
        blocked.update(p for p in sim.passages if REVERSED_SALARY.search(normalize(p)))
    cues = PROPERTY_CUES
    if list_question:
        cues = cues | LIST_CUES
    elif "Function wrapping" in names:
        cues = cues | {"Use cases": r"logg|timing|cach|authenticat|authoriz|validat|profil|example|use[ds]? (?:for|to)"}
    findings = tuple(_finding(c, row, sim.passages, words, salary, quality.text, threshold, cues,
                              decision, claims, blocked)
                     for c, row, (decision, claims) in zip(rubric.concepts, sim.matrix, decisions, strict=True))
    supported = any(f.matched_terms or f.reason in ("claim_rule", "query_pattern") for f in findings)
    topic = relevance(sim.reference, float(sim.matrix.max()), supported)
    if topic == "off_topic":
        return Evaluation(question_id=rubric.id, status="off_topic", relevance=topic, coverage_threshold=threshold,
                          reference_similarity=sim.reference, flags=quality.flags, coverage=0)
    return Evaluation(question_id=rubric.id, status="evaluated", relevance=topic, coverage_threshold=threshold,
                      reference_similarity=sim.reference, flags=quality.flags, findings=findings,
                      coverage=coverage(rubric, {f.concept: f.state for f in findings}))
