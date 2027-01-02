import unittest
from app.evaluation.preprocessing import normalize, sentences, tokens


class TextTests(unittest.TestCase):
    def test_technical_tokens(self):
        self.assertEqual(tokens("== != is *args **kwargs O(1) O(n) __init__ GROUP BY NOT NULL"),
                         ("==", "!=", "is", "*args", "**kwargs", "o(1)", "o(n)",
                          "__init__", "group", "by", "not", "null"))
        self.assertEqual(tokens("@classmethod copy.copy"), ("@classmethod", "copy.copy"))

    def test_negation_and_spacing(self):
        self.assertEqual(normalize("  It CAN’T\nchange; it isn't  NULL "), "it cannot change; it is not null")
        self.assertEqual(normalize("  ＳＱＬ can not "), "sql cannot")

    def test_evidence(self):
        self.assertEqual(sentences("Call gc.collect().\nCall gc.collect(). Next!"), ["Call gc.collect().", "Next!"])
        self.assertEqual(sentences(" \t ... "), [])
