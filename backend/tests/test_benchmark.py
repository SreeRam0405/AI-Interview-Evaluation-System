import unittest
from collections import Counter

from app.evaluation.answer_validator import validate
from scripts.benchmark_evaluation import metrics
from scripts.evaluation_cases import cases, KINDS
from scripts.export_evaluation_review import review_rows


class BenchmarkTests(unittest.TestCase):
    def test_question_separation_and_labels(self):
        rows = list(cases())
        self.assertEqual(len({row.key for row in rows}), 320)
        self.assertEqual(Counter(row.kind for row in rows), {kind: 32 for kind in KINDS})
        dev = {row.question.text for row in rows if row.split == "development"}
        test = {row.question.text for row in rows if row.split == "holdout"}
        self.assertEqual((len(dev), len(test)), (24, 8))
        self.assertFalse(dev & test)
        for row in rows:
            self.assertIn(row.focus, row.question.concepts)
            if row.expected:
                self.assertTrue(validate(row.text, row.question).text, row.key)

    def test_confusion_matrix(self):
        report = metrics([(True, True), (True, False), (False, True), (False, False)])
        self.assertEqual(report["f1"], .5)
        self.assertEqual(report["false_positive_rate"], .5)
        self.assertEqual(metrics([])["precision"], 0)

    def test_review_is_repeatable_and_blinded(self):
        reviews = list(review_rows())
        self.assertEqual(len(reviews), 320)
        self.assertEqual(reviews, list(review_rows()))
        for row in reviews:
            self.assertIsNone(row["fully_covered"])
            self.assertEqual(set(row), {"review_id", "question", "criterion", "description",
                                        "answer", "fully_covered", "notes"})
