import unittest
from bank import QUESTIONS
from app.evaluation.contradiction_detector import CLAIMS, check_claims
from app.evaluation.concept_evaluator import State


class ClaimTests(unittest.TestCase):
    def test_comparison(self):
        for text, expected in [
            ("Lists are mutable, tuples are immutable.", State.COVERED),
            ("Tuples cannot be changed.", State.PARTIAL),
            ("Lists are immutable but tuples are mutable.", State.CONTRADICTED),
            ("Lists aren't immutable. Tuples are not mutable.", State.COVERED),
            ("A tuple can be modified.", State.CONTRADICTED),
            ("Mutable, immutable, list, tuple.", None),
        ]:
            self.assertEqual(check_claims("Mutability", (text,))[0], expected, text)

    def test_sql_operator_boundaries(self):
        text = ("UNION ALL removes duplicates.",)
        self.assertIsNone(check_claims("UNION removes duplicates", text)[0])
        self.assertEqual(check_claims("UNION ALL keeps duplicates", text), (State.CONTRADICTED, text))
        self.assertIsNone(check_claims("*args", ("**args takes keyword arguments.",))[0])

    def test_conflicting_statements(self):
        text = ("A primary key cannot be NULL.", "Primary keys can be null.")
        self.assertEqual(check_claims("Primary key uniqueness", text), (State.UNCERTAIN, text))

    def test_rules_match_real_criteria(self):
        names = {c.name for q in QUESTIONS for c in q.concepts}
        self.assertTrue(all(rule.concept in names for rule in CLAIMS))
        for q in QUESTIONS:
            for c in q.concepts:
                self.assertNotEqual(check_claims(c.name, (q.reference_answer,))[0],
                                    State.CONTRADICTED, q.text)
