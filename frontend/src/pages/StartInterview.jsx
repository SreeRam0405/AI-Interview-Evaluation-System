import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Check,
  Shuffle,
  SignalLow,
  SignalMedium,
  SignalHigh,
  Library,
} from "lucide-react";
import { useAuth } from "../auth-context";
import { useResource } from "../useResource";
import { api } from "../api";
import { Button, Card, Skeleton, Alert, EmptyState } from "../components/ui";
import SubjectIcon from "../components/SubjectIcon";
import "../styles/practice.css";

const levels = [
  ["mixed", Shuffle],
  ["easy", SignalLow],
  ["medium", SignalMedium],
  ["hard", SignalHigh],
];

function Choices({ label, name, value, onChange, items }) {
  return (
    <fieldset>
      <legend className="section-title">{label}</legend>
      <div className={"choices " + name}>
        {items.map(({ id, content, disabled }) => (
          <label key={id}>
            <input
              className="sr-only"
              type="radio"
              name={name}
              checked={value === id}
              onChange={() => onChange(id)}
              disabled={disabled}
            />
            {content}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Configuration({ categories }) {
  const { state } = useLocation();
  const { token } = useAuth();
  const navigate = useNavigate();
  const [subject, setSubject] = useState(
    () =>
      categories.find((c) => c.name === state?.subject) ||
      categories.find((c) => c.question_count) ||
      categories[0],
  );
  const [difficulty, setDifficulty] = useState(state?.difficulty || "mixed");
  const [count, setCount] = useState(state?.count || 5);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const {
    data: questions,
    error: loadError,
    retry,
  } = useResource(
    "/api/questions?category=" + encodeURIComponent(subject.slug),
  );
  function available(level) {
    return level === "mixed"
      ? questions?.length
      : questions?.filter((q) => q.difficulty === level).length;
  }
  const total = Math.min(count, available(difficulty) || 0);
  async function start() {
    setBusy(true);
    setError("");
    try {
      const session = await api("/api/sessions", {
        method: "POST",
        token,
        body: { category_slug: subject.slug, difficulty, num_questions: total },
      });
      navigate("/interview/" + session.id);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }
  return (
    <div className="configuration">
      <fieldset disabled={busy} className="space-y-8 min-w-0">
        <legend className="sr-only">Practice settings</legend>
        <Choices
          label="Subject"
          name="subjects"
          value={subject.slug}
          onChange={(slug) => {
            setSubject(categories.find((c) => c.slug === slug));
            setDifficulty("mixed");
            setError("");
          }}
          items={categories.map((c) => ({
            id: c.slug,
            disabled: !c.question_count,
            content: (
              <>
                <div className="flex justify-between items-center">
                  <SubjectIcon name={c.name} />
                  {subject.slug === c.slug && <Check size={20} />}
                </div>
                <strong>{c.name}</strong>
                <span>{c.description}</span>
                <small>{c.question_count} available</small>
              </>
            ),
          }))}
        />
        {loadError ? (
          <Alert retry={retry}>{loadError}</Alert>
        ) : !questions ? (
          <div role="status">
            <span className="sr-only">Loading difficulties</span>
            <Skeleton className="h-28" />
          </div>
        ) : (
          <Choices
            label="Difficulty"
            name="levels"
            value={difficulty}
            onChange={setDifficulty}
            items={levels.map(([id, Icon]) => ({
              id,
              disabled: !available(id),
              content: (
                <>
                  <Icon size={20} />
                  <strong className="capitalize">{id}</strong>
                  <small>{available(id)} available</small>
                </>
              ),
            }))}
          />
        )}
        <Choices
          label="Number of questions"
          name="counts"
          value={count}
          onChange={setCount}
          items={[...new Set([3, 5, 10, count])]
            .sort((a, b) => a - b)
            .map((id) => ({ id, content: <strong>{id}</strong> }))}
        />
      </fieldset>
      <Card className="configuration-summary">
        <h2 className="section-title">Your interview</h2>
        <dl aria-live="polite">
          {[
            ["Subject", subject.name],
            ["Difficulty", difficulty],
            ["Questions", questions ? total : "—"],
          ].map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {questions && total < count && (
          <p className="text-sm text-app-subtext mb-4">
            {total
              ? "This round includes all " + total + " available questions."
              : "No questions available for these settings."}
          </p>
        )}
        {error && <Alert>{error}</Alert>}
        <Button
          className="w-full mt-2"
          onClick={start}
          disabled={!total}
          loading={busy}
        >
          {busy ? "Starting…" : "Start interview"}
          <ArrowRight size={17} />
        </Button>
        <p className="text-xs text-app-subtext mt-4 leading-relaxed">
          Type your answers. You can leave and resume from your first unanswered
          question.
        </p>
      </Card>
    </div>
  );
}

export default function StartInterview() {
  const { data, error, retry } = useResource("/api/categories");
  return (
    <main className="page">
      <h1>Set up your interview</h1>
      <p className="mt-2 mb-8 text-app-subtext">
        Choose what you want to practice today.
      </p>
      {error ? (
        <Alert retry={retry}>{error}</Alert>
      ) : !data ? (
        <div role="status">
          <span className="sr-only">Loading subjects</span>
          <Skeleton className="h-48" />
        </div>
      ) : data.length ? (
        <Configuration categories={data} />
      ) : (
        <EmptyState
          title="No subjects available"
          icon={Library}
          action={<Button onClick={retry}>Retry</Button>}
        />
      )}
    </main>
  );
}
