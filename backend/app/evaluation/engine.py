"""Pure application boundary for typed answers or future speech transcripts."""
import re

from .answer_validator import relevance, validate
from .concept_evaluator import State, coverage, semantic_state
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


def _finding(concept, similarities, passages, words, salary, text, threshold, list_question):
    # Reinforce only matches in the same passage as the semantic evidence.
    hits = [matches(row, concept) for row in words]
    best = max(range(len(passages)), key=lambda i: float(similarities[i]) + .07 * bool(hits[i]))
    score = float(similarities[best])
    terms = hits[best]
    evidence = (passages[best],)
    decision, claims = check_claims(concept.name, passages)
    cue = LIST_CUES.get(concept.name) if list_question else None
    if cue and not re.search(cue, normalize(text)):
        state, evidence, reason = State.MISSING, (), "no_topic_evidence"
    elif decision is not None:
        state, evidence, reason = decision, claims, "claim_rule"
    elif salary and _salary_evidence(concept.name, text):
        state, evidence, reason = State.COVERED, (text,), "query_pattern"
    else:
        state = semantic_state(score + .07 * bool(terms), threshold)
        reason = "semantic_and_terms" if terms else "semantic"
        if not terms and state == State.PARTIAL:
            state = State.UNCERTAIN
        negative = {"never", "cannot", "not", "no"}
        if state in (State.COVERED, State.PARTIAL) and (
            bool(negative.intersection(words[best])) != bool(negative.intersection(tokens(concept.description)))
        ):
            state, reason = State.UNCERTAIN, "possible_negation"
        if state == State.MISSING:
            evidence = ()
    return Finding(concept=concept.name, weight=concept.weight, state=state,
                   matched_terms=terms, similarity=round(score, 6), evidence=evidence,
                   reason=reason, alternative_group="salary_method"
                   if salary and concept.name in SALARY_METHODS else None)


def evaluate(rubric: Rubric, answer: str | None, *, threshold: float = .68) -> Evaluation:
    """Assess one immutable rubric. Never use duration, user identity or input mode."""
    quality = validate(answer, rubric)
    if not quality.text:
        status = "skipped" if "skipped" in quality.flags else "insufficient"
        return Evaluation(question_id=rubric.id, status=status, flags=quality.flags,
                          relevance="unavailable")
    sim = compare(quality.text, rubric.reference_answer, tuple(c.description for c in rubric.concepts))
    words = [tokens(part) for part in sim.passages]
    names = {c.name for c in rubric.concepts}
    salary = SALARY_METHODS <= names
    list_question = {"Mutability", "Dictionary keys", "Syntax"} <= names
    findings = tuple(_finding(c, row, sim.passages, words, salary, quality.text, threshold, list_question)
                     for c, row in zip(rubric.concepts, sim.matrix, strict=True))
    supported = any(f.matched_terms or f.reason in ("claim_rule", "query_pattern") for f in findings)
    topic = relevance(sim.reference, float(sim.matrix.max()), supported)
    if topic == "off_topic":
        return Evaluation(question_id=rubric.id, status="off_topic", relevance=topic,
                          reference_similarity=sim.reference, flags=quality.flags, coverage=0)
    return Evaluation(question_id=rubric.id, status="evaluated", relevance=topic,
                      reference_similarity=sim.reference, flags=quality.flags, findings=findings,
                      coverage=coverage(rubric, {f.concept: f.state for f in findings}))
