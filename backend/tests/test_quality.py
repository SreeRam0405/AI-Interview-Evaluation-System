import unittest
from bank import QUESTIONS
from app.evaluation.answer_validator import validate, relevance


class QualityTests(unittest.TestCase):
    def test_rejections(self):
        q = QUESTIONS[0]
        for text, flag in [(None, "skipped"), (" ", "skipped"), ("I don't know!", "no_answer"),
                           (q.text, "question_repeated"), ("!!!!", "no_content"),
                           ("mutable, immutable, list, tuple, brackets", "keyword_list"),
                           ("hello " * 10, "repetition")]:
            result = validate(text, q)
            self.assertFalse(result.text, text)
            self.assertIn(flag, result.flags)

    def test_echo_and_brief_answers(self):
        q = QUESTIONS[0]
        self.assertEqual(validate(q.text + " Lists change.", q).text, "Lists change.")
        self.assertTrue(validate("Lists change.", q).text)
        self.assertTrue(validate("Tuples are immutable", q).text)
        self.assertTrue(validate("a" * 4999 + "b", q).flags)
        with self.assertRaises(ValueError):
            validate("a" * 5001, q)

    def test_reference_and_relevance(self):
        for q in QUESTIONS:
            self.assertTrue(validate(q.reference_answer, q).text, q.text)
        self.assertEqual(relevance(.1, .2, False), "off_topic")
        self.assertEqual(relevance(.1, .2, True), "uncertain")
        self.assertEqual(relevance(.4, .6, False), "relevant")
