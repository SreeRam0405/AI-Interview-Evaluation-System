import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { api } from "../api";
import { useAuth } from "../auth-context";
import { difficultyStyle, formatTime } from "../utils";

export default function SessionSummary() {
  const { id } = useParams();
  const { token } = useAuth();
  const [session, setSession] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api(`/api/sessions/${id}`, { token })
      .then(setSession)
      .catch((e) => setError(e.message));
  }, [id, token]);

  if (error) {
    return (
      <div className="min-h-screen bg-app-bg p-10 text-app-text">
        <p className="rounded-app-md bg-app-danger-soft p-3 text-app-danger">
          {error}
        </p>
        <Link
          to="/dashboard"
          className="mt-4 inline-block text-app-primary-text hover:underline"
        >
          Back to dashboard
        </Link>
      </div>
    );
  }
  if (!session)
    return (
      <p className="min-h-screen bg-app-bg p-10 text-app-subtext">Loading...</p>
    );

  const answered = session.answers.filter((a) => a.answer_text).length;
  const totalSeconds = session.answers.reduce(
    (sum, a) => sum + (a.time_taken_seconds || 0),
    0,
  );

  return (
    <div className="min-h-screen bg-app-bg text-app-text">
      <main className="mx-auto max-w-3xl px-4 py-10">
        {session.status !== "completed" && (
          <div className="mb-6 rounded-app-lg bg-app-warning-soft p-4 text-sm text-app-warning">
            This interview is not finished.{" "}
            <Link
              to={`/interview/${session.id}`}
              className="font-semibold underline"
            >
              Continue
            </Link>
          </div>
        )}

        <h1 className="text-3xl font-bold text-app-text">
          {session.category_name} interview
        </h1>
        <p className="mt-2 text-app-subtext">
          {answered} of {session.num_questions} answered ·{" "}
          {formatTime(totalSeconds)} total time
        </p>

        <div className="mt-6 rounded-app-lg border border-dashed border-app-border-strong bg-app-primary-soft p-4 text-sm text-app-primary-text">
          Scores and feedback for each answer will appear on this page once the
          evaluation engine is added.
        </div>

        <ol className="mt-8 space-y-5">
          {session.answers.map((a) => (
            <li
              key={a.id}
              className="rounded-app-xl border border-app-border bg-app-surface p-6 shadow-app-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-app-subtext">
                  Question {a.position}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    difficultyStyle[a.question.difficulty]
                  }`}
                >
                  {a.question.difficulty}
                </span>
              </div>
              <h2 className="mt-2 text-lg font-semibold text-app-text">
                {a.question.text}
              </h2>

              {a.answer_text ? (
                <>
                  <p className="mt-4 whitespace-pre-wrap rounded-app-lg bg-app-secondary p-4 text-app-text">
                    {a.answer_text}
                  </p>
                  <p className="mt-2 text-xs text-app-subtext">
                    {a.time_taken_seconds != null &&
                      `Answered in ${formatTime(a.time_taken_seconds)}`}
                  </p>
                </>
              ) : (
                <p className="mt-4 italic text-app-subtext">Skipped</p>
              )}
            </li>
          ))}
        </ol>

        <div className="mt-10 flex flex-wrap gap-3">
          <Link
            to="/start"
            className="rounded-app-lg bg-app-primary px-6 py-3 font-semibold text-app-on-primary hover:bg-app-primary-hover"
          >
            Start another interview
          </Link>
          <Link
            to="/dashboard"
            className="rounded-app-lg border border-app-border-strong px-6 py-3 font-medium text-app-text hover:bg-app-hover"
          >
            Dashboard
          </Link>
        </div>
      </main>
    </div>
  );
}
