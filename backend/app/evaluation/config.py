"""Reproducible CPU inference settings. No network access at evaluation time."""
from dataclasses import dataclass


@dataclass(frozen=True)
class ModelConfig:
    name: str = "sentence-transformers/all-MiniLM-L6-v2"
    revision: str = "1110a243fdf4706b3f48f1d95db1a4f5529b4d41"
    batch_size: int = 8
    threads: int = 2

    def __post_init__(self):
        if self.threads < 1 or self.batch_size < 1:
            raise ValueError("Threads and batch size must be positive")


MODEL = ModelConfig()

# Selected on synthetic development questions. Revalidate on instructor labels.
COVERAGE_THRESHOLD = 0.71
