import unittest
from bank import QUESTIONS

from app.evaluation.concept_evaluator import State, coverage, semantic_state
from app.evaluation.rubric import SALARY_METHODS, Rubric


class CoverageTests(unittest.TestCase):
    def test_all_questions(self):
        self.assertEqual(sum(len(q.concepts) for q in QUESTIONS), 157)
        for q in QUESTIONS:
            for state, expected in [(State.COVERED, 1), (State.PARTIAL, 0.5), (State.MISSING, 0),
                                    (State.UNCERTAIN, 0), (State.CONTRADICTED, 0)]:
                self.assertEqual(coverage(q, {c.name: state for c in q.concepts}), expected)

    def test_alternatives_have_equal_credit(self):
        q = next(q for q in QUESTIONS if "second highest" in q.text)
        for method in SALARY_METHODS:
            states = {c.name: State.MISSING for c in q.concepts}
            states[method] = states["Handling duplicates"] = State.COVERED
            self.assertEqual(coverage(q, states), 1)

    def test_weighted_example(self):
        q = QUESTIONS[0]
        states = {c.name: State.MISSING for c in q.concepts}
        states["Mutability"] = semantic_state(.9)
        states["Syntax"] = semantic_state(.6)
        self.assertEqual(coverage(q, states), 3.5 / 8)

    def test_ambiguous_rubric(self):
        q = QUESTIONS[0].model_dump()
        q["concepts"] *= 2
        with self.assertRaises(ValueError):
            Rubric.model_validate(q)
