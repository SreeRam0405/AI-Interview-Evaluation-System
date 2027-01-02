"""Normalize language for matching without executing or stripping code."""
import re
import unicodedata

TOKEN = re.compile(
    r"\*{1,2}\w+|@\w+|o\(\s*[\w +*]+\s*\)|\w+(?:\.\w+)*|==|!=|<=|>=|:=|[=<>@]"
)
BOUNDARY = re.compile(r"(?<=[.!?;])\s+|\n+")


def normalize(text: str) -> str:
    text = unicodedata.normalize("NFKC", text).casefold().replace("’", "'")
    for short, long in (("can't", "cannot"), ("won't", "will not"), ("n't", " not")):
        text = text.replace(short, long)
    text = re.sub(r"\bcan\s+not\b", "cannot", text)
    return " ".join(text.split())


def tokens(text: str) -> tuple[str, ...]:
    return tuple(TOKEN.findall(normalize(text)))


def sentences(text: str) -> list[str]:
    """Retain original wording for evidence, deduplicate for pooled similarity."""
    unique = {}
    for part in BOUNDARY.split(text.strip()):
        if tokens(part):
            unique.setdefault(normalize(part), part.strip())
    return list(unique.values())
