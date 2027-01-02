import unittest

from app.evaluation.feedback import feedback
from app.evaluation.schemas import Evaluation, Finding


def result(*pairs, status="evaluated", flags=(), group=None):
    return Evaluation(question_id=1, relevance="relevant", status=status, flags=flags, findings=[
        Finding(concept=name, state=state, weight=2, similarity=.9, matched_terms=("private",),
                evidence=("Original text",), reason="internal", alternative_group=group)
        for name, state in pairs
    ])


class FeedbackTests(unittest.TestCase):
    def test_priorities_and_privacy(self):
        value = feedback(result(("Syntax", "missing"), ("Mutability", "contradicted"),
                                ("Use cases", "covered"), ("Dictionary keys", "partially_covered")))
        self.assertIn("Use cases", value.summary)
        self.assertIn("Mutability", value.next_steps[0])
        self.assertEqual(len(value.next_steps), 2)
        self.assertIsNone(value.concepts[0].excerpt)
        self.assertNotIn("private", value.model_dump_json())
        self.assertNotIn("internal", value.model_dump_json())

    def test_uncertainty(self):
        value = feedback(result(("Hashing", "uncertain")))
        self.assertTrue(value.review)
        self.assertIn("verify", value.next_steps[0])

    def test_alternatives(self):
        value = feedback(result(("MAX", "missing"), ("DENSE_RANK", "covered"), group="salary_method"))
        self.assertEqual([c.name for c in value.concepts], ["DENSE_RANK"])
        self.assertFalse(value.next_steps)

    def test_non_answers(self):
        for status in ("skipped", "off_topic", "insufficient"):
            value = feedback(result(status=status))
            self.assertEqual(value.concepts, [])
            self.assertTrue(value.next_steps)
        self.assertIn("keywords", feedback(result(status="insufficient", flags=("keyword_list",))).next_steps[0])
