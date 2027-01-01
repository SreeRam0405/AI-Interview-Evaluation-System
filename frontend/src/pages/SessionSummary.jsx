import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import AppHeader from "../components/AppHeader";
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
      <div className="p-10">
        <p className="rounded-lg bg-red-50 p-3 text-red-700">{error}</p>
        <Link to="/dashboard" className="mt-4 inline-block text-indigo-600 hover:underline">
          Back to dashboard
        </Link>
      </div>
    );
  }
  if (!session) return <p className="p-10 text-slate-500">Loading...</p>;

  const answered = session.answers.filter((a) => a.answer_text).length;
  const totalSeconds = session.answers.reduce((sum, a) => sum + (a.time_taken_seconds || 0), 0);

  return (
    <div className="min-h-screen bg-slate-50">
      <AppHeader />

      <main className="mx-auto max-w-3xl px-4 py-10">
        {session.status !== "completed" && (
          <div className="mb-6 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
            This interview is not finished.{" "}
            <Link to={`/interview/${session.id}`} className="font-semibold underline">
              Continue
            </Link>
          </div>
        )}

        <h1 className="text-3xl font-bold text-slate-900">{session.category_name} interview</h1>
        <p className="mt-2 text-slate-500">
          {answered} of {session.num_questions} answered · {formatTime(totalSeconds)} total time
        </p>

        <div className="mt-6 rounded-xl border border-dashed border-indigo-300 bg-indigo-50 p-4 text-sm text-indigo-700">
          Scores and feedback for each answer will appear on this page once the evaluation
          engine is added.
        </div>

        <ol className="mt-8 space-y-5">
          {session.answers.map((a) => (
            <li key={a.id} className="rounded-2xl bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-500">Question {a.position}</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    difficultyStyle[a.question.difficulty]
                  }`}
                >
                  {a.question.difficulty}
                </span>
              </div>
              <h2 className="mt-2 text-lg font-semibold text-slate-900">{a.question.text}</h2>

              {a.answer_text ? (
                <>
                  <p className="mt-4 whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-slate-700">
                    {a.answer_text}
                  </p>
                  <p className="mt-2 text-xs text-slate-400">
                    {a.time_taken_seconds != null && `Answered in ${formatTime(a.time_taken_seconds)}`}
                  </p>
                </>
              ) : (
                <p className="mt-4 italic text-slate-400">Skipped</p>
              )}
            </li>
          ))}
        </ol>

        <div className="mt-10 flex gap-3">
          <Link
            to="/start"
            className="rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white hover:bg-indigo-700"
          >
            Start another interview
          </Link>
          <Link
            to="/dashboard"
            className="rounded-xl border border-slate-300 px-6 py-3 font-medium text-slate-700 hover:bg-slate-100"
          >
            Dashboard
          </Link>
        </div>
      </main>
    </div>
  );
}