import unittest
from unittest.mock import patch
from types import SimpleNamespace

from app.evaluation import model_loader
from app.evaluation.config import ModelConfig


class ModelTests(unittest.TestCase):
    def test_config(self):
        with self.assertRaises(ValueError):
            ModelConfig(threads=0)

    def test_unavailable_model_does_not_silently_grade(self):
        def missing(*args, **kwargs):
            self.assertTrue(kwargs["local_files_only"])
            self.assertFalse(kwargs["trust_remote_code"])
            raise OSError("missing snapshot")

        modules = {
            "torch": SimpleNamespace(set_num_threads=lambda n: None),
            "sentence_transformers": SimpleNamespace(SentenceTransformer=missing),
        }
        with patch.dict("sys.modules", modules), patch.object(model_loader, "_model", None):
            with self.assertRaises(model_loader.ModelUnavailable):
                model_loader.get_model()
