import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  CircleDashed,
  Layers,
  History,
  Search,
  CalendarDays,
} from "lucide-react";
import { useResource } from "../useResource";
import { useAuth } from "../auth-context";
import { formatDate } from "../utils";
import {
  Button,
  Badge,
  Card,
  ProgressBar,
  Input,
  Select,
  StatisticCard,
  EmptyState,
  Skeleton,
  Alert,
} from "../components/ui";
import Signal from "../components/Signal";
import SubjectIcon from "../components/SubjectIcon";
import "../styles/dashboard.css";

function SessionRow({ session }) {
  const {
    id,
    status,
    category_name: name,
    started_at: date,
    difficulty,
    answered_count: answered,
    num_questions: total,
  } = session;
  const done = status === "completed";
  return (
    <li className="session-row">
      <div className="flex gap-3 items-center">
        <SubjectIcon name={name} />
        <div>
          <h3 className="font-semibold">{name}</h3>
          <time className="text-xs text-app-subtext" dateTime={date}>
            {formatDate(date)}
          </time>
        </div>
      </div>
      <Badge tone={difficulty}>{difficulty}</Badge>
      <div className="grid gap-2 text-xs text-app-subtext">
        <span>
          {answered} of {total} answered
        </span>
        <ProgressBar max={total} value={answered} label={name + " answers"} />
      </div>
      <span className="status">
        {done ? <CheckCircle2 size={15} /> : <CircleDashed size={15} />}
        {done ? (
          session.practice_score != null
            ? <strong className="tabular-nums">{session.practice_score} / 100</strong>
            : ({ queued: "Queued", running: "Evaluating", failed: "Retry available",
                 not_requested: "Completed" }[session.evaluation_status] || "Completed")
        ) : "In progress"}
      </span>
      <Button
        to={done ? "/sessions/" + id : "/interview/" + id}
        variant={done ? "ghost" : "outline"}
        size="sm"
        aria-label={(done ? "View " : "Resume ") + name + " interview"}
      >
        {done ? "View" : "Resume"}
        <ArrowUpRight size={15} />
      </Button>
    </li>
  );
}

function Sessions({ sessions, historyOnly }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const matching = sessions.filter(
    (s) =>
      (!status || s.status === status) &&
      (s.category_name + " " + s.difficulty)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const shown = historyOnly ? matching : matching.slice(0, 4);
  const completed = sessions.filter((s) => s.status === "completed").length;
  return (
    <>
      {!historyOnly && (
        <Card className="metrics">
          <StatisticCard
            icon={Layers}
            label={sessions.length >= 20 ? "Recent sessions" : "Total sessions"}
            value={sessions.length}
          />
          <StatisticCard
            icon={CheckCircle2}
            label="Completed"
            value={completed}
          />
          <StatisticCard
            icon={CircleDashed}
            label="In progress"
            value={sessions.length - completed}
          />
        </Card>
      )}
      {sessions.length >= 20 && (
        <p className="text-sm text-app-subtext">
          Showing data for your latest 20 interviews.
        </p>
      )}
      {!historyOnly && (
        <div className="section-heading">
          <h2>Recent interviews</h2>
          {!!sessions.length && (
            <Button variant="ghost" size="sm" to="/history">
              View all <ArrowRight size={15} />
            </Button>
          )}
        </div>
      )}
      {historyOnly && !!sessions.length && (
        <div className="filters">
          <Input
            type="search"
            icon={Search}
            aria-label="Search interviews"
            placeholder="Search by subject or difficulty"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            <option value="completed">Completed</option>
            <option value="in_progress">In progress</option>
          </Select>
        </div>
      )}
      {historyOnly && <h2 className="sr-only">Session results</h2>}
      <Card>
        {!sessions.length ? (
          <EmptyState
            icon={History}
            title="No interviews yet"
            action={
              historyOnly ? (
                <Button to="/start" className="mt-3">
                  Start an interview
                </Button>
              ) : null
            }
          >
            Your sessions will appear here after you start practicing.
          </EmptyState>
        ) : shown.length ? (
          <ul>
            {shown.map((s) => (
              <SessionRow session={s} key={s.id} />
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={Search}
            title="No matching interviews"
            action={
              <Button
                variant="outline"
                onClick={() => {
                  setStatus("");
                  setQuery("");
                }}
              >
                Clear filters
              </Button>
            }
          />
        )}
      </Card>
    </>
  );
}

export default function Dashboard({ historyOnly }) {
  const { user } = useAuth();
  const { data, error, retry } = useResource("/api/sessions");
  return (
    <main className="page dashboard">
      {historyOnly ? (
        <header className="section-heading">
          <h1>Interview history</h1>
          <Button to="/start">
            New interview <ArrowRight size={16} />
          </Button>
        </header>
      ) : (
        <>
          <header className="section-heading">
            <h1>Welcome back, {user.full_name.trim().split(/\s+/)[0]}.</h1>
            <span className="date">
              <CalendarDays size={16} />
              {new Date().toLocaleDateString(undefined, {
                weekday: "short",
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </span>
          </header>
          <section className="stage banner">
            <div>
              <p className="eyebrow">Interview practice</p>
              <h2>Ready for your next round?</h2>
              <p>Choose a subject and practice at your own pace.</p>
              <Button to="/start">
                Start new interview <ArrowRight size={17} />
              </Button>
            </div>
            <Signal />
          </section>
        </>
      )}
      {error ? (
        <Alert retry={retry}>{error}</Alert>
      ) : data ? (
        <Sessions sessions={data} historyOnly={historyOnly} />
      ) : (
        <div role="status" className="grid gap-5">
          <span className="sr-only">Loading interviews</span>
          <Skeleton className="h-28" />
          <Skeleton className="h-52" />
        </div>
      )}
    </main>
  );
}
