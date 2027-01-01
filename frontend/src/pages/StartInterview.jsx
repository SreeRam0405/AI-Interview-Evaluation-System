import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppHeader from "../components/AppHeader";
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
      ? "border-indigo-600 bg-indigo-600 text-white"
      : "border-slate-300 bg-white text-slate-700 hover:border-indigo-400"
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
    d === "mixed" ? questions.length : questions.filter((q) => q.difficulty === d).length;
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
    <div className="min-h-screen bg-slate-50">
      <AppHeader />

      <main className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="text-3xl font-bold text-slate-900">Set up your interview</h1>

        {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

        <section className="mt-8">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
            1. Subject
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {categories.map((c) => (
              <button
                key={c.id}
                onClick={() => setSlug(c.slug)}
                className={`rounded-2xl border-2 bg-white p-5 text-left transition ${
                  slug === c.slug ? "border-indigo-600 shadow" : "border-transparent hover:border-slate-300"
                }`}
              >
                <p className="text-lg font-semibold text-slate-900">{c.name}</p>
                <p className="mt-1 text-sm text-slate-500">{c.description}</p>
                <p className="mt-3 text-xs font-medium text-indigo-600">
                  {c.question_count} questions
                </p>
              </button>
            ))}
          </div>
        </section>

        <section className="mt-8">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
            2. Difficulty
          </h2>
          <div className="flex flex-wrap gap-2">
            {DIFFICULTIES.map((d) => (
              <button
                key={d.value}
                onClick={() => setDifficulty(d.value)}
                className={pillClass(difficulty === d.value)}
              >
                {d.label} ({countFor(d.value)})
              </button>
            ))}
          </div>
        </section>

        <section className="mt-8">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
            3. Number of questions
          </h2>
          <div className="flex gap-2">
            {COUNTS.map((n) => (
              <button key={n} onClick={() => setCount(n)} className={pillClass(count === n)}>
                {n}
              </button>
            ))}
          </div>
        </section>

        <div className="mt-10 flex flex-wrap items-center gap-4">
          <button
            onClick={handleStart}
            disabled={starting || available === 0}
            className="rounded-xl bg-indigo-600 px-8 py-3 font-semibold text-white shadow transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {starting ? "Starting..." : "Start interview"}
          </button>
          <p className="text-sm text-slate-500">
            {available === 0
              ? "No questions for this difficulty yet."
              : `You'll get ${willGet} question${willGet === 1 ? "" : "s"}.`}
          </p>
        </div>
      </main>
    </div>
  );
}