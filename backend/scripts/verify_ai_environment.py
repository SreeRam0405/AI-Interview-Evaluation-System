"""Offline smoke test. Uses synthetic inputs only."""
from time import perf_counter

from app.evaluation.config import MODEL
from app.evaluation.model_loader import get_model


def main():
    start = perf_counter()
    model = get_model()
    loaded = perf_counter()
    assert model is get_model()
    vectors = model.encode(
        ["A list can change.", "A list is mutable.", "SQL transactions use locks."],
        normalize_embeddings=True, show_progress_bar=False,
    )
    assert vectors.shape == (3, 384)
    assert vectors[0] @ vectors[1] > vectors[0] @ vectors[2]
    print(f"{MODEL.name} {MODEL.revision} on {model.device}")
    print(f"Loaded in {loaded-start:.2f}s, first batch in {perf_counter()-loaded:.2f}s")
    print(f"{vectors.shape[1]} dimensions, {model.max_seq_length} tokens")
    print("Shared model and paraphrase ordering OK")


if __name__ == "__main__":
    main()
