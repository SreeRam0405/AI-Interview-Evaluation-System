import unittest
from types import SimpleNamespace
from unittest.mock import patch

import numpy as np

from app.evaluation import semantic_similarity as sem


class SemanticTests(unittest.TestCase):
    def test_windows_keep_tail(self):
        model = SimpleNamespace(tokenizer=SimpleNamespace(encode=lambda s, **kw: s.split()), max_seq_length=3)
        text = "one two three four five six seven eight"
        chunks = list(sem.windows(text, model))
        self.assertEqual(" ".join(chunks), text)
        self.assertTrue(all(len(c.split()) <= 3 for c in chunks))

    def test_reference_cache_and_passage_alignment(self):
        def encode(lines, **options):
            return np.array([[1., 0.] if "tuple" in s else [0., 1.] for s in lines])

        sem._rubric.cache_clear()
        self.addCleanup(sem._rubric.cache_clear)
        with patch.object(sem, "get_model") as load:
            model = load.return_value
            model.max_seq_length = 256
            model.encode.side_effect = encode
            result = sem.compare("SQL. A tuple.", "tuple", ("tuple", "SQL"))
            self.assertEqual(result.matrix.tolist(), [[0, 1], [1, 0]])
            self.assertAlmostEqual(result.reference, 2 ** -0.5)
            sem.compare("New answer", "tuple", ("tuple", "SQL"))
            self.assertEqual(model.encode.call_count, 3)
            sem.compare("New answer", "new reference", ("tuple", "SQL"))
            self.assertEqual(model.encode.call_count, 5)
