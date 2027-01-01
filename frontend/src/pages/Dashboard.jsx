import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { api } from "../api";
import { useAuth } from "../auth-context";
import { difficultyStyle, formatDate } from "../utils";

export default function Dashboard({ historyOnly }) {
  const { user, token } = useAuth();
  const [sessions, setSessions] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/api/sessions", { token })
      .then(setSessions)
      .catch((e) => setError(e.message));
  }, [token]);

  return (
    <div className="min-h-screen bg-app-bg text-app-text">
      <main className="mx-auto max-w-5xl px-4 py-10">
        {!historyOnly && (
          <>
            <h1 className="text-3xl font-bold text-app-text">
              Hi {user.full_name.split(" ")[0]}, ready to practice?
            </h1>

            <p className="mt-2 text-app-subtext">
              Pick a subject, answer a few questions, and see how you did.
            </p>

            <Link
              to="/start"
              className="mt-6 inline-block rounded-app-lg bg-app-primary px-6 py-3 font-semibold text-app-on-primary shadow-app-sm transition-colors hover:bg-app-primary-hover"
            >
              Start new interview
            </Link>
          </>
        )}
        {historyOnly && (
          <h1 className="text-3xl font-bold">Interview history</h1>
        )}
        <h2 className="mt-12 text-xl font-semibold text-app-text">
          Your interviews
        </h2>

        {error && (
          <p className="mt-4 rounded-app-md bg-app-danger-soft p-3 text-sm text-app-danger">
            {error}
          </p>
        )}

        {!sessions && !error && (
          <p className="mt-4 text-app-subtext">Loading...</p>
        )}

        {sessions && sessions.length === 0 && (
          <div className="mt-4 rounded-app-xl border border-dashed border-app-border-strong bg-app-surface p-10 text-center text-app-subtext">
            No interviews yet. Choose Interview practice to get started.
          </div>
        )}

        {sessions && sessions.length > 0 && (
          <ul className="mt-4 space-y-3">
            {sessions.map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-app-lg border border-app-border bg-app-surface p-4 shadow-app-sm"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-app-text">
                      {s.category_name}
                    </span>

                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${difficultyStyle[s.difficulty]}`}
                    >
                      {s.difficulty}
                    </span>
                  </div>

                  <p className="mt-1 text-sm text-app-subtext">
                    {s.answered_count}/{s.num_questions} answered
                    {" \u00B7 "}
                    {formatDate(s.started_at)}
                  </p>
                </div>

                <Link
                  to={
                    s.status === "completed"
                      ? `/sessions/${s.id}`
                      : `/interview/${s.id}`
                  }
                  className="rounded-app-md border border-app-border-strong px-4 py-1.5 text-sm font-medium text-app-text transition-colors hover:bg-app-hover"
                >
                  {s.status === "completed" ? "View" : "Resume"}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
