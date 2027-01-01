import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { ThemeToggle } from "../components/ThemeToggle";
import { useAuth } from "../auth-context";
import { difficultyStyle, formatTime } from "../utils";

export default function Interview() {
  const { id } = useParams();
  const { token } = useAuth();
  const navigate = useNavigate();

  const [session, setSession] = useState(null);
  const [index, setIndex] = useState(0);
  const [text, setText] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Load the session; jump to the first unanswered question (resume support)
  useEffect(() => {
    api(`/api/sessions/${id}`, { token })
      .then((s) => {
        if (s.status === "completed") {
          navigate(`/sessions/${s.id}`, { replace: true });
          return;
        }
        setSession(s);

const firstOpen = s.answers.findIndex(
  (a) => !a.answer_text
);

setSeconds(0);

setIndex(
  firstOpen === -1
    ? s.answers.length - 1
    : firstOpen
);
      })
      .catch((e) => setError(e.message));
  }, [id, token, navigate]);

  // Timer restarts for every question
const sessionId = session?.id;

// Run the timer only after the session loads
useEffect(() => {
  if (!sessionId) return;

  const timer = setInterval(
    () => setSeconds((s) => s + 1),
    1000
  );

  return () => clearInterval(timer);
}, [index, sessionId]);

  if (error && !session) {
    return (
      <div className="min-h-screen bg-app-bg p-10 text-app-text">
        <p className="rounded-app-md bg-app-danger-soft p-3 text-app-danger">{error}</p>
        <Link to="/dashboard" className="mt-4 inline-block text-app-primary-text hover:underline">
          Back to dashboard
        </Link>
      </div>
    );
  }
  if (!session) return <p className="min-h-screen bg-app-bg p-10 text-app-subtext">Loading interview...</p>;

  const answers = session.answers;
  const current = answers[index];
  const isLast = index === answers.length - 1;
  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;

  async function goNext(submit) {
    setSaving(true);
    setError("");
    try {
      if (submit && text.trim()) {
        await api(`/api/sessions/${session.id}/answers/${current.id}`, {
          method: "PUT",
          token,
          body: {
            answer_text: text.trim(),
            input_mode: "text",
            time_taken_seconds: seconds,
          },
        });
      }
      if (isLast) {
  await api(`/api/sessions/${session.id}/complete`, {
    method: "POST",
    token,
  });

  navigate(`/sessions/${session.id}`);
} else {
  setSeconds(0);
  setIndex(index + 1);
  setText("");
}
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  function handleKeyDown(e) {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && text.trim() && !saving) {
      goNext(true);
    }
  }

  return (
    <div className="min-h-screen bg-app-bg text-app-text">
      <div className="mx-auto max-w-3xl px-4 py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 text-sm text-app-subtext">
          <Link to="/dashboard" className="hover:text-app-primary-text">
            ← Exit (your answers are saved)
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-app-surface px-3 py-1 font-mono text-app-text shadow-app-sm">
              ⏱ {formatTime(seconds)}
            </span>
            <ThemeToggle />
          </div>
        </div>

        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="font-medium text-app-text">
            Question {index + 1} of {answers.length}
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              difficultyStyle[current.question.difficulty]
            }`}
          >
            {current.question.difficulty}
          </span>
        </div>

        <div className="h-2 w-full rounded-full bg-app-hover">
          <div
            className="h-2 rounded-full bg-app-primary transition-all"
            style={{ width: `${(index / answers.length) * 100}%` }}
          />
        </div>

        <div className="mt-6 rounded-app-xl border border-app-border bg-app-surface p-6 shadow-app-lg">
          <h2 className="text-xl font-semibold text-app-text">{current.question.text}</h2>

          <textarea
            aria-label="Your answer"
            rows={10}
            maxLength={5000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type your answer here. Explain it the way you would in a real interview."
            className="mt-5 w-full rounded-app-lg border border-app-border-strong bg-app-secondary p-4 text-app-text placeholder:text-app-subtext outline-none focus:border-app-primary focus:ring-2 focus:ring-app-primary/30"
          />
          <div className="mt-1 flex justify-between text-xs text-app-subtext">
            <span>{wordCount} words · Ctrl+Enter to submit</span>
            <span>{text.length}/5000</span>
          </div>

          {error && <p className="mt-4 rounded-app-md bg-app-danger-soft p-3 text-sm text-app-danger">{error}</p>}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <button
              disabled
              title="Coming soon"
              className="cursor-not-allowed rounded-app-md border border-dashed border-app-border-strong px-4 py-2 text-sm text-app-subtext"
            >
              🎤 Voice answer (coming soon)
            </button>

            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => goNext(false)}
                disabled={saving}
                className="rounded-app-md border border-app-border-strong px-5 py-2 font-medium text-app-text hover:bg-app-hover disabled:opacity-50"
              >
                {isLast ? "Skip & finish" : "Skip"}
              </button>
              <button
                onClick={() => goNext(true)}
                disabled={saving || !text.trim()}
                className="rounded-app-md bg-app-primary px-5 py-2 font-semibold text-app-on-primary hover:bg-app-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "Saving..." : isLast ? "Submit & finish" : "Submit & next"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
