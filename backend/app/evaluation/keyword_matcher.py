"""Match complete token sequences, preserving operators and multiword terms."""
from functools import lru_cache

from .preprocessing import tokens

ALIASES = {
    "Mutability": ("can be edited", "can't change", "cannot replace", "fixed after creation"),
    "Primary key uniqueness": ("unique identifier", "identifies each row", "no two rows"),
    "Foreign key reference": ("points to", "links tables"),
    "Atomicity": ("entire transaction", "all succeed", "all fail"),
    "Average O(1) operations": ("constant average time", "constant time on average"),
    "Encapsulation": ("bundles data", "bundling data", "data hiding"),
    "UNION removes duplicates": ("eliminates duplicates", "distinct rows"),
    "UNION ALL keeps duplicates": ("retains duplicates", "preserves duplicates"),
}


@lru_cache(maxsize=256)
def phrases(concept):
    terms = (*concept.keywords, *ALIASES.get(concept.name, ()))
    return tuple(dict.fromkeys(filter(bool, map(tokens, terms))))


def matches(words: tuple[str, ...], concept) -> tuple[str, ...]:
    """Return each phrase once. Long phrases take precedence over nested phrases."""
    found = set()
    used = set()
    for term in sorted(phrases(concept), key=len, reverse=True):
        for start, word in enumerate(words):
            if word != term[0] or start in used:
                continue
            stop = start + len(term)
            if words[start:stop] != term or any(i in used for i in range(start, stop)):
                continue
            # Avoid treating a qualified SQL operator as its shorter counterpart.
            if term == ("union",) and words[stop:stop+1] == ("all",):
                continue
            used.update(range(start, stop))
            found.add(" ".join(term))
    return tuple(sorted(found))
