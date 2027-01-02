import unittest
from unittest.mock import patch
import numpy as np

from bank import QUESTIONS
from app.evaluation.engine import evaluate
from app.evaluation.semantic_similarity import Similarity


class EngineTests(unittest.TestCase):
    def test_wrapping_does_not_establish_syntax_or_metadata(self):
        rubric = next(q for q in QUESTIONS if any(c.name == "Function wrapping" for c in q.concepts))
        answer = "A decorator wraps a function and returns a new function with additional behavior."
        result = self.run_case(answer, rubric, .98)
        self.assertEqual(result.coverage, .3)

    def test_false_statement_cannot_support_related_concepts(self):
        rubric = next(q for q in QUESTIONS if "UNION ALL" in q.text)
        answer = "UNION ALL eliminates duplicates."
        result = self.run_case(answer, rubric, .98)
        self.assertEqual(result.coverage, 0)
        self.assertIn("contradicted", [f.state for f in result.findings])

    def test_correct_independent_claim_survives_a_mistake(self):
        rubric = next(q for q in QUESTIONS if "UNION ALL" in q.text)
        parts = ("UNION removes duplicates.", "UNION ALL eliminates duplicates.")
        sim = Similarity(.8, parts, np.zeros((len(rubric.concepts), 2)))
        with patch("app.evaluation.engine.compare", return_value=sim):
            result = evaluate(rubric, " ".join(parts))
        self.assertGreater(result.coverage, 0)
        self.assertLess(result.coverage, 1)
        self.assertEqual(result.findings[0].state, "covered")
        self.assertEqual(result.findings[1].state, "contradicted")

    def test_unrelated_negation_does_not_cancel_a_verified_fact(self):
        rubric = next(q for q in QUESTIONS if any(c.name == "Iterator protocol" for c in q.concepts))
        result = self.run_case("An iterator implements __next__ and raises StopIteration when no items remain.",
                               rubric, .65)
        self.assertEqual(result.findings[0].state, "covered")
        wrong = self.run_case("An iterator implements __next__ and never raises StopIteration.", rubric)
        self.assertNotEqual(wrong.findings[0].state, "covered")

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

    def test_unverified_sql_is_not_rescued_by_similarity(self):
        q = next(q for q in QUESTIONS if "second highest" in q.text)
        for sql in ("SELECT SUM(salary) FROM employees", "SELECT MAX(salary) FROM employees",
                    "SELECT salary FROM employees ORDER BY salary DESC LIMIT 1"):
            self.assertEqual(self.run_case(sql, q).coverage, 0, sql)
        reversed_sql = "SELECT MAX(salary) FROM e WHERE salary > (SELECT MAX(salary) FROM e)"
        findings = self.run_case(reversed_sql, q).findings
        self.assertEqual(next(f for f in findings if f.concept == "Subquery with MAX").state,
                         "contradicted")

    def test_similar_vocabulary_alone_is_insufficient(self):
        name = "Generator expression"
        q = next(q for q in QUESTIONS if any(c.name == name for c in q.concepts))
        findings = self.run_case("A generator expression is a Python expression.", q).findings
        self.assertEqual(next(f for f in findings if f.concept == name).state, "uncertain")
