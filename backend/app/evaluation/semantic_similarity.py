"""Compare an answer to the full reference and individual concept descriptions."""
from dataclasses import dataclass
from functools import lru_cache
from threading import Lock

import numpy as np

from .config import MODEL
from .model_loader import get_model
from .preprocessing import sentences

_inference = Lock()


@dataclass(frozen=True)
class Similarity:
    reference: float
    passages: tuple[str, ...]
    # Row per concept, column per passage.
    matrix: np.ndarray


def windows(text, model):
    """Split recursively at word boundaries until every piece fits MiniLM."""
    length = len(model.tokenizer.encode(text, add_special_tokens=True, truncation=False))
    if length <= model.max_seq_length:
        yield text
        return
    mid = len(text) // 2
    split = text.rfind(" ", mid // 2, mid + 1)
    split = split if split > 0 else mid
    yield from windows(text[:split].strip(), model)
    yield from windows(text[split:].strip(), model)


def _encode(parts, model):
    vectors = model.encode(list(parts), batch_size=MODEL.batch_size,
                           normalize_embeddings=True, show_progress_bar=False)
    if not np.isfinite(vectors).all():
        raise ValueError("Invalid embeddings")
    return vectors


def _pool(rows):
    mean = rows.mean(axis=0)
    return mean / max(float(np.linalg.norm(mean)), 1e-12)


@lru_cache(maxsize=64)
def _rubric(reference, concepts, revision):
    # Only instructor-authored material is cached. The actual text is part of the key.
    model = get_model()
    groups = [list(windows(x, model)) for x in (reference, *concepts)]
    rows = _encode([part for group in groups for part in group], model)
    return np.stack([_pool(chunk) for chunk in np.split(rows, np.cumsum(list(map(len, groups)))[:-1])])


def compare(text: str, reference: str, concepts: tuple[str, ...]) -> Similarity:
    with _inference:
        model = get_model()
        pieces = sentences(text)
        if not pieces:
            raise ValueError("Expected non-empty answer")
        if len(pieces) > 64:
            # Bound the cost of inputs such as 1,000 tiny sentences.
            size = (len(pieces) + 63) // 64
            pieces = [" ".join(pieces[i:i+size]) for i in range(0, len(pieces), size)]
        passages = tuple(part for piece in pieces for part in windows(piece, model))
        targets = _rubric(reference, concepts, MODEL.revision)
        vectors = _encode(passages, model)
        overall = float(np.clip(targets[0] @ _pool(vectors), -1, 1))
        return Similarity(overall, passages, np.clip(targets[1:] @ vectors.T, -1, 1))
