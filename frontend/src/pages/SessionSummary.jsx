import {
  Check,
  CircleCheck,
  SkipForward,
  Timer,
  RotateCcw,
  ArrowRight,
} from "lucide-react";
import { Badge, Card, StatisticCard, Button } from "../components/ui";
import SessionLoader from "../components/SessionLoader";
import { formatTime, formatDate } from "../utils";
import "../styles/practice.css";

function Review({ session }) {
  const { answers, category_name: name, difficulty, status } = session;
  const done = status === "completed";
  const answered = answers.filter((a) => a.answer_text);
  const durations = answered
    .map((a) => a.time_taken_seconds)
    .filter((s) => s != null);
  const time = durations.length
    ? formatTime(durations.reduce((a, b) => a + b, 0))
    : "—";
  return (
    <main className="page review">
      <header className="section-heading">
        <div>
          <p className="eyebrow flex items-center gap-2 mb-3">
            {done && (
              <span className="finish">
                <Check size={17} />
              </span>
            )}
            {done ? "Interview complete" : "Interview in progress"}
          </p>
          <h1>{name} interview</h1>
          <div className="flex flex-wrap gap-3 items-center text-sm text-app-subtext mt-3">
            <Badge tone={difficulty}>{difficulty}</Badge>
            {formatDate(session.started_at)}
          </div>
        </div>
        {done ? (
          <Button
            to="/start"
            state={{ subject: name, difficulty, count: answers.length }}
          >
            <RotateCcw size={16} />
            Practice again
          </Button>
        ) : (
          <Button to={"/interview/" + session.id}>
            Resume <ArrowRight size={16} />
          </Button>
        )}
      </header>
      <Card className="metrics">
        <StatisticCard
          label="Answered"
          icon={CircleCheck}
          value={answered.length}
        />
        <StatisticCard
          label={done ? "Skipped" : "Unanswered"}
          icon={SkipForward}
          value={answers.length - answered.length}
        />
        <StatisticCard label="Recorded time" icon={Timer} value={time} />
      </Card>
      <div>
        <h2 className="section-title">Answer review</h2>
        <p className="text-sm text-app-subtext mt-1">
          AI scores and feedback are unavailable. Times include only recorded
          answers.
        </p>
      </div>
      <Card as="ol">
        {answers.map((a) => (
          <li key={a.id} className="review-item">
            <div className="flex gap-3 items-center flex-wrap text-sm text-app-subtext">
              <span>Question {a.position}</span>
              <Badge tone={a.question.difficulty}>
                {a.question.difficulty}
              </Badge>
              {a.time_taken_seconds != null && (
                <span className="ml-auto tabular-nums">
                  {formatTime(a.time_taken_seconds)}
                </span>
              )}
            </div>
            <h3 className="font-semibold mt-4 mb-3">{a.question.text}</h3>
            <p className="text-app-subtext whitespace-pre-wrap leading-relaxed">
              {a.answer_text || (done ? "Skipped" : "Unanswered")}
            </p>
          </li>
        ))}
      </Card>
      <div className="flex flex-wrap gap-3">
        <Button to="/start">New interview</Button>
        <Button to="/dashboard" variant="outline">
          Dashboard
        </Button>
      </div>
    </main>
  );
}
export default function SessionSummary() {
  return (
    <SessionLoader>{(session) => <Review session={session} />}</SessionLoader>
  );
}
