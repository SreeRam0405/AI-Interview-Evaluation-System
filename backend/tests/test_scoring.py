import unittest
from decimal import Decimal

from app.evaluation.schemas import Evaluation
from app.evaluation.scoring import answer_score, session_score


class ScoringTests(unittest.TestCase):
    def score(self, status="evaluated", coverage=None, similarity=.99):
        result = Evaluation(question_id=1, status=status, relevance="relevant", flags=(),
                            coverage=coverage, reference_similarity=similarity)
        return answer_score(result)

    def test_similarity_is_not_extra_credit(self):
        self.assertEqual(self.score(coverage=.375), Decimal("37.50"))
        self.assertEqual(self.score(coverage=.375, similarity=.05), Decimal("37.50"))
        self.assertEqual(self.score(coverage=1), 100)
        self.assertEqual(self.score(coverage=.03125), Decimal("3.13"))

    def test_no_credit_for_unanswered_or_unrelated(self):
        for status in ("skipped", "insufficient", "off_topic"):
            self.assertEqual(self.score(status), 0)
        with self.assertRaises(ValueError):
            self.score("evaluated")

    def test_equal_weights_and_skips(self):
        self.assertEqual(session_score([Decimal(100), Decimal(50), Decimal(0)], 3), 50)
        self.assertEqual(session_score([Decimal(0)] * 5, 5), 0)
        self.assertEqual(session_score([Decimal(100), Decimal(0), Decimal(0)], 3), Decimal("33.33"))

    def test_incomplete_result_is_pending(self):
        for scores, count in [([], 0), ([Decimal(10)], 2), ([None], 1)]:
            self.assertIsNone(session_score(scores, count))
        with self.assertRaises(ValueError):
            session_score([Decimal(101)], 1)
