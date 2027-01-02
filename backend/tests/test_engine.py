import unittest
from unittest.mock import patch
import numpy as np

from bank import QUESTIONS
from app.evaluation.engine import evaluate
from app.evaluation.semantic_similarity import Similarity


class EngineTests(unittest.TestCase):
    def run_case(self, text, rubric=QUESTIONS[0], score=.9):
        sim = Similarity(score, (text,), np.full((len(rubric.concepts), 1), score))
        with patch("app.evaluation.engine.compare", return_value=sim):
            return evaluate(rubric, text)

    def test_no_inference_for_invalid_answers(self):
        with patch("app.evaluation.engine.compare") as compare:
            self.assertEqual(evaluate(QUESTIONS[0], None).status, "skipped")
            self.assertEqual(evaluate(QUESTIONS[0], "IDK").status, "insufficient")
            compare.assert_not_called()

    def test_reversed_facts_override_strong_similarity(self):
        r = self.run_case("Tuples are mutable. Lists are immutable.")
        self.assertEqual(r.findings[0].state, "contradicted")
        self.assertLess(r.coverage, 1)
        self.assertNotIn("reference_answer", r.model_dump())

    def test_irrelevance(self):
        self.assertEqual(self.run_case("I like cake", score=.01).status, "off_topic")

    def test_shared_subject_is_not_evidence_for_other_concepts(self):
        result = self.run_case("Lists are mutable, but tuples are immutable.")
        self.assertEqual(result.coverage, 3 / 8)
        self.assertEqual([f.state for f in result.findings[1:]], ["missing"] * 4)

    def test_alternative_sql(self):
        q = next(q for q in QUESTIONS if "second highest" in q.text)
        for sql in ("SELECT MAX(salary) FROM employee WHERE salary < (SELECT MAX(salary) FROM employee)",
                    "SELECT DISTINCT salary FROM employee ORDER BY salary DESC LIMIT 1 OFFSET 1"):
            self.assertEqual(self.run_case(sql, q, .25).coverage, 1)
