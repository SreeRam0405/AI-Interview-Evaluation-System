import unittest
from bank import QUESTIONS

from app.evaluation.keyword_matcher import matches
from app.evaluation.preprocessing import tokens
from app.evaluation.rubric import Criterion


class KeywordTests(unittest.TestCase):
    def test_exact_and_repeated(self):
        mutability = QUESTIONS[0].concepts[0]
        self.assertEqual(matches(tokens("immutable immutable"), mutability), ("immutable",))
        self.assertIn("can be edited", matches(tokens("A list can be edited"), mutability))

    def test_technical_boundaries(self):
        term = Criterion(name="test", keywords=("union", "==", "*args", "is", "not null"),
                         weight=1, description="example")
        self.assertEqual(matches(tokens("union all != **args this NOT NULL"), term), ("not null",))

    def test_longest_phrase_first(self):
        term = Criterion(name="test", keywords=("row", "row value"), weight=1, description="test")
        self.assertEqual(matches(tokens("Row value"), term), ("row value",))
