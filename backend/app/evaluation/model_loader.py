"""Load the pinned local encoder once per process, only on first use."""
from threading import Lock

from .config import MODEL

_lock = Lock()
_model = None


class ModelUnavailable(RuntimeError):
    """The caller should report unavailable evaluation, never a zero mark."""


def get_model():
    global _model
    with _lock:
        if _model is None:
            try:
                import torch
                from sentence_transformers import SentenceTransformer

                torch.set_num_threads(MODEL.threads)
                model = SentenceTransformer(
                    MODEL.name,
                    revision=MODEL.revision,
                    device="cpu",
                    local_files_only=True,
                    trust_remote_code=False,
                )
                model.eval()
            except (ImportError, OSError, RuntimeError, ValueError) as exc:
                raise ModelUnavailable(
                    "Local MiniLM unavailable. Check the evaluation dependencies "
                    "and the pinned model snapshot before retrying."
                ) from exc
            _model = model
        return _model
