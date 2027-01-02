"""Quality checks do not assign points or grade grammar."""
import re
from collections import Counter
from dataclasses import dataclass

from .keyword_matcher import matches
from .preprocessing import normalize, sentences, tokens
from .rubric import Rubric


@dataclass(frozen=True)
class Quality:
    text: str
    flags: tuple[str, ...] = ()


def validate(text: str | None, rubric: Rubric) -> Quality:
    if text is None or not text.strip():
        return Quality("", ("skipped",))
    if len(text) > 5000:
        raise ValueError("Answers must fit the 5000-character interview limit")
    words = tokens(text)
    prompt = tokens(rubric.text)
    if words == prompt:
        return Quality("", ("question_repeated",))
    flags = []
    if normalize(text).startswith(normalize(rubric.text)):
        text = text.strip()[len(rubric.text):].lstrip()
        flags.append("question_echo")
    if re.fullmatch(r"(?:i (?:do not know|have no idea|am not sure)|no idea|idk|pass|skip|n/a)[.!? ]*",
                    normalize(text)):
        return Quality("", ("no_answer",))
    words = tokens(text)
    if not words or not any(any(c.isalpha() for c in w) for w in words):
        return Quality("", ("no_content",))
    if len(set(words)) == 1 and (len(words) > 2 or re.search(r"(.)\1{4}", words[0])):
        return Quality("", ("repetition",))
    unique = sentences(text)
    if len(words) >= 6 and (Counter(words).most_common(1)[0][1] >= len(words) / 2
                            or len(tokens(" ".join(unique))) < len(words) * .7):
        flags.append("repetition")
    hits = {hit for c in rubric.concepts for hit in matches(words, c)}
    listed = re.split(r"[,;\n|]+", text)
    if len(hits) >= 2 and (
        (len(listed) >= 3 and all(len(tokens(x)) <= 2 for x in listed))
        or set(words) <= {w for hit in hits for w in tokens(hit)}
    ):
        return Quality("", ("keyword_list",))
    return Quality(text, tuple(flags))


def relevance(reference: float, best: float, has_terms: bool) -> str:
    if reference >= .38 or best >= .58:
        return "relevant"
    if reference < .23 and best < .35 and not has_terms:
        return "off_topic"
    return "uncertain"
