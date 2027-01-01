import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { api } from "../api";
import { useAuth } from "../auth-context";

const DIFFICULTIES = [
  { value: "mixed", label: "Mixed" },
  { value: "easy", label: "Easy" },
  { value: "medium", label: "Medium" },
  { value: "hard", label: "Hard" },
];
const COUNTS = [3, 5, 10];

function pillClass(active) {
  return `rounded-full border px-4 py-1.5 text-sm font-medium transition ${
    active
      ? "border-app-primary bg-app-primary text-app-on-primary"
      : "border-app-border-strong bg-app-surface text-app-text hover:border-app-primary"
  }`;
}

export default function StartInterview() {
  const { token } = useAuth();
  const navigate = useNavigate();

  const [categories, setCategories] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [slug, setSlug] = useState("");
  const [difficulty, setDifficulty] = useState("mixed");
  const [count, setCount] = useState(5);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/api/categories", { token })
      .then((cats) => {
        setCategories(cats);
        if (cats.length) setSlug(cats[0].slug);
      })
      .catch((e) => setError(e.message));
  }, [token]);

  // Load this category's questions so we can show how many exist per difficulty
  useEffect(() => {
    if (!slug) return;
    api(`/api/questions?category=${slug}`, { token })
      .then(setQuestions)
      .catch((e) => setError(e.message));
  }, [slug, token]);

  const countFor = (d) =>
    d === "mixed"
      ? questions.length
      : questions.filter((q) => q.difficulty === d).length;
  const available = countFor(difficulty);
  const willGet = Math.min(count, available);

  async function handleStart() {
    setStarting(true);
    setError("");
    try {
      const session = await api("/api/sessions", {
        method: "POST",
        token,
        body: { category_slug: slug, difficulty, num_questions: count },
      });
      navigate(`/interview/${session.id}`);
    } catch (e) {
      setError(e.message);
      setStarting(false);
    }
  }

  return (
    <div className="min-h-screen bg-app-bg text-app-text">
      <main className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="text-3xl font-bold text-app-text">
          Set up your interview
        </h1>

        {error && (
          <p className="mt-4 rounded-app-md bg-app-danger-soft p-3 text-sm text-app-danger">
            {error}
          </p>
        )}

        <section className="mt-8">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-app-subtext">
            1. Subject
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={slug === c.slug}
                onClick={() => setSlug(c.slug)}
                className={`rounded-app-xl border-2 bg-app-surface p-5 text-left transition ${
                  slug === c.slug
                    ? "border-app-primary shadow-app-sm"
                    : "border-app-border hover:border-app-border-strong"
                }`}
              >
                <p className="text-lg font-semibold text-app-text">{c.name}</p>
                <p className="mt-1 text-sm text-app-subtext">{c.description}</p>
                <p className="mt-3 text-xs font-medium text-app-primary-text">
                  {c.question_count} questions
                </p>
              </button>
            ))}
          </div>
        </section>

        <section className="mt-8">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-app-subtext">
            2. Difficulty
          </h2>
          <div className="flex flex-wrap gap-2">
            {DIFFICULTIES.map((d) => (
              <button
                key={d.value}
                type="button"
                aria-pressed={difficulty === d.value}
                onClick={() => setDifficulty(d.value)}
                className={pillClass(difficulty === d.value)}
              >
                {d.label} ({countFor(d.value)})
              </button>
            ))}
          </div>
        </section>

        <section className="mt-8">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-app-subtext">
            3. Number of questions
          </h2>
          <div className="flex gap-2">
            {COUNTS.map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={count === n}
                onClick={() => setCount(n)}
                className={pillClass(count === n)}
              >
                {n}
              </button>
            ))}
          </div>
        </section>

        <div className="mt-10 flex flex-wrap items-center gap-4">
          <button
            onClick={handleStart}
            disabled={starting || available === 0}
            className="rounded-app-lg bg-app-primary px-8 py-3 font-semibold text-app-on-primary shadow-app-sm transition hover:bg-app-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {starting ? "Starting..." : "Start interview"}
          </button>
          <p className="text-sm text-app-subtext">
            {available === 0
              ? "No questions for this difficulty yet."
              : `You'll get ${willGet} question${willGet === 1 ? "" : "s"}.`}
          </p>
        </div>
      </main>
    </div>
  );
}
