import unittest
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
from unittest.mock import patch

import sqlalchemy as sa
from alembic.migration import MigrationContext
from alembic.operations import Operations

from app.models import AnswerEvaluation, EvaluationJob


class MigrationTests(unittest.TestCase):
    def test_preserves_old_interviews_and_enforces_one_result(self):
        path = Path(__file__).resolve().parents[1] / "alembic/versions/a61f0073bc12_add_evaluation_jobs.py"
        spec = spec_from_file_location("evaluation_migration", path)
        migration = module_from_spec(spec)
        spec.loader.exec_module(migration)
        with sa.create_engine("sqlite://").begin() as conn:
            conn.exec_driver_sql("PRAGMA foreign_keys=ON")
            for name in ("interview_sessions", "answers"):
                conn.exec_driver_sql(f"CREATE TABLE {name} (id INTEGER PRIMARY KEY)")
                conn.exec_driver_sql(f"INSERT INTO {name} VALUES (1)")
            with patch.object(migration, "op", Operations(MigrationContext.configure(conn))):
                migration.upgrade()
                jobs, results = EvaluationJob.__table__, AnswerEvaluation.__table__
                self.assertIsNone(conn.scalar(sa.select(jobs.c.session_id)))
                conn.execute(jobs.insert().values(session_id=1, scoring_version="test"))
                entry = results.insert().values(answer_id=1, session_id=1, rubric={"version": 1})
                conn.execute(entry)
                with self.assertRaises(sa.exc.IntegrityError):
                    conn.execute(entry)
                self.assertIsNone(conn.scalar(sa.select(results.c.score)))
                conn.exec_driver_sql("DELETE FROM interview_sessions WHERE id=1")
                self.assertIsNone(conn.scalar(sa.select(results.c.answer_id)))
                migration.downgrade()
            self.assertEqual(conn.scalar(sa.text("SELECT id FROM answers")), 1)
