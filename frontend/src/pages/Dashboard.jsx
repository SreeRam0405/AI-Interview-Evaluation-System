import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AppHeader from "../components/AppHeader";
import { api } from "../api";
import { useAuth } from "../auth-context";
import { difficultyStyle, formatDate } from "../utils";

export default function Dashboard() {
  const { user, token } = useAuth();
  const [sessions, setSessions] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/api/sessions", { token })
      .then(setSessions)
      .catch((e) => setError(e.message));
  }, [token]);

  return (
    <div className="min-h-screen bg-slate-50">
      <AppHeader />

      <main className="mx-auto max-w-5xl px-4 py-10">
        <h1 className="text-3xl font-bold text-slate-900">
          Hi {user.full_name.split(" ")[0]}, ready to practice?
        </h1>
        <p className="mt-2 text-slate-500">
          Pick a subject, answer a few questions, and see how you did.
        </p>

        <Link
          to="/start"
          className="mt-6 inline-block rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white shadow transition hover:bg-indigo-700"
        >
          Start new interview
        </Link>

        <h2 className="mt-12 text-xl font-semibold text-slate-900">Your interviews</h2>

        {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {!sessions && !error && <p className="mt-4 text-slate-400">Loading...</p>}

        {sessions && sessions.length === 0 && (
          <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-400">
            No interviews yet. Start your first one above.
          </div>
        )}

        {sessions && sessions.length > 0 && (
          <ul className="mt-4 space-y-3">
            {sessions.map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4 shadow-sm"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900">{s.category_name}</span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${difficultyStyle[s.difficulty]}`}
                    >
                      {s.difficulty}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-500">
                    {s.answered_count}/{s.num_questions} answered · {formatDate(s.started_at)}
                  </p>
                </div>
                <Link
                  to={s.status === "completed" ? `/sessions/${s.id}` : `/interview/${s.id}`}
                  className="rounded-lg border border-slate-300 px-4 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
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