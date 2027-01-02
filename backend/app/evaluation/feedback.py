"""Deterministic coaching based on observed concepts. Expose only student fields."""
from pydantic import BaseModel

from .concept_evaluator import CREDIT, State
from .schemas import Evaluation


class ConceptFeedback(BaseModel):
    name: str
    state: State
    excerpt: str | None = None


class Feedback(BaseModel):
    summary: str
    concepts: list[ConceptFeedback]
    next_steps: list[str]
    review: bool = False


NO_CREDIT = {
    "skipped": ("You skipped this question.", "Try stating the main idea, then give one example."),
    "off_topic": ("The answer appears unrelated to the question.", "Address the technical question directly."),
    "insufficient": ("There was too little information to evaluate.", "Explain one concept in your own words."),
}
QUALITY_TIPS = {
    "keyword_list": "Connect the keywords in a sentence and explain how they relate.",
    "question_repeated": "Explain the answer in your own words instead of repeating the question.",
    "no_answer": "Start with one fact you remember about the topic.",
}

PRIORITY = {State.CONTRADICTED: 0, State.PARTIAL: 1, State.MISSING: 2, State.UNCERTAIN: 3}
TIPS = {
    "Mutability": "Explain which collection lets you replace an item after creation and which stays fixed.",
    "Syntax": "Show a list and a tuple literal side by side and check their brackets.",
    "Dictionary keys": "Explain why a tuple of hashable values can serve as a key and a list cannot.",
    "Handling duplicates": "Check your query with two employees tied for the highest salary.",
    "UNION ALL keeps duplicates": "Combine two sets containing the same row and explain how many copies UNION ALL returns.",
    "UNION removes duplicates": "Explain how UNION handles a row that appears in both results.",
}


def feedback(result: Evaluation) -> Feedback:
    if result.status in NO_CREDIT:
        summary, tip = NO_CREDIT[result.status]
        tip = next((QUALITY_TIPS[f] for f in result.flags if f in QUALITY_TIPS), tip)
        return Feedback(summary=summary, concepts=[], next_steps=[tip])

    # Alternative SQL methods are one scoring group. Show only the best method.
    selected = {}
    for finding in result.findings:
        key = finding.alternative_group or finding.concept
        if key not in selected or CREDIT.get(finding.state, 0) > CREDIT.get(selected[key].state, 0):
            selected[key] = finding

    concepts, actions, strengths = [], [], []
    review = result.relevance == "uncertain"
    for finding in selected.values():
        state = finding.state
        name = finding.concept
        if finding.alternative_group and state == State.MISSING:
            name = "One valid SQL approach"
        excerpt = finding.evidence[0][:250] if finding.evidence and state != State.MISSING else None
        concepts.append(ConceptFeedback(name=name, state=state, excerpt=excerpt))
        if state == State.COVERED:
            strengths.append(name)
            continue
        review |= state == State.UNCERTAIN
        instructions = {
            State.CONTRADICTED: f"Recheck your claim about {name}.",
            State.PARTIAL: f"Expand your explanation of {name}.",
            State.MISSING: f"Add an explanation of {name}.",
            State.UNCERTAIN: f"I couldn’t verify {name}. Explain it with an example.",
        }
        tip = instructions[state]
        if name in TIPS:
            tip += " " + TIPS[name]
        actions.append((PRIORITY[state], -finding.weight, tip))

    summary = ("You explained " + " and ".join(strengths[:2]) + "." if strengths
               else "I couldn’t confirm a complete concept in this answer.")
    if not actions:
        summary = "You covered every required concept."
    if result.relevance == "uncertain":
        summary += " The connection to the question needs review."
    return Feedback(summary=summary, concepts=concepts, review=review,
                    next_steps=[a[2] for a in sorted(actions)[:2]])
