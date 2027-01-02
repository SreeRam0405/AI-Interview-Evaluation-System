"""Queue completed interviews and persist versioned answer evaluations."""
from alembic import op
import sqlalchemy as sa

revision = "a61f0073bc12"
down_revision = "2bd673f5d62a"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "evaluation_jobs",
        sa.Column("session_id", sa.Integer, sa.ForeignKey("interview_sessions.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("status", sa.String(16), nullable=False, index=True),
        sa.Column("requested_at", sa.DateTime, nullable=False, server_default=sa.func.now()),
        sa.Column("lease_token", sa.String(32)),
        sa.Column("lease_until", sa.DateTime),
        sa.Column("finished_at", sa.DateTime),
        sa.Column("score", sa.Numeric(5, 2)),
        sa.Column("scoring_version", sa.String(32), nullable=False),
    )
    op.create_table(
        "answer_evaluations",
        sa.Column("answer_id", sa.Integer, sa.ForeignKey("answers.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("session_id", sa.Integer, sa.ForeignKey("evaluation_jobs.session_id", ondelete="CASCADE"),
                  nullable=False, index=True),
        sa.Column("rubric", sa.JSON, nullable=False),
        sa.Column("evidence", sa.JSON),
        sa.Column("feedback", sa.JSON),
        sa.Column("score", sa.Numeric(5, 2)),
    )


def downgrade():
    op.drop_table("answer_evaluations")
    op.drop_table("evaluation_jobs")
