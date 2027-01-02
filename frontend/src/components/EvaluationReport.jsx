import { CheckCircle2, CircleHelp, CircleDashed, CircleMinus, CircleX, Sparkles } from "lucide-react";
import { Button, Card, ProgressBar, Spinner } from "./ui";
import "../styles/evaluation.css";

const states = {
  covered: ["Covered", CheckCircle2, "success"],
  partially_covered: ["Partial", CircleDashed, "warning"],
  contradicted: ["Contradiction", CircleX, "danger"],
  missing: ["Missing", CircleMinus, "muted"],
  uncertain: ["Needs review", CircleHelp, "warning"],
};

export function ScoreCard({ report, error, retry }) {
  const state = report?.status;
  const ready = state === "ready";
  const canStart = state === "not_requested" || state === "failed" || error;
  const message = {
    queued: "Your answers are saved. Evaluation will start shortly.",
    running: "Checking your answers against the technical concepts. You can return here later.",
    failed: "Evaluation stopped. Your answers are saved and your score is pending.",
    not_requested: "Request feedback for this past interview using the current question bank.",
  };
  return (
    <Card className="score-panel">
      <div className="flex-1" role="status">
        <h2 className="section-title flex items-center gap-2">
          <Sparkles size={19} /> Practice score
        </h2>
        {ready ? (
          <>
            <p className="mt-2 mb-4">
              Each question counts equally. Skipped questions count as zero.
            </p>
            <ProgressBar value={report.score} label="Overall practice score" />
            <details className="mt-4">
              <summary>How scoring works</summary>
              <p className="mt-2">
                Each concept has a weight. Partial explanations earn half credit.
                Missing, contradicted and unverified points earn zero. For alternative
                SQL solutions, the best method counts once. Similarity compares meaning
                with the reference and adds no extra marks.
              </p>
            </details>
          </>
        ) : (
          <p className="mt-2">{error || message[state] || "Loading feedback…"}</p>
        )}
      </div>
      {ready ? (
        <strong className="practice-mark">{report.score}<span> / 100</span></strong>
      ) : canStart ? (
        <Button variant="outline" onClick={retry}>
          {error ? "Check again" : state === "failed" ? "Retry evaluation" : "Evaluate interview"}
        </Button>
      ) : <Spinner label="Preparing evaluation" />}
    </Card>
  );
}

export function AnswerFeedback({ result }) {
  if (!result) return null;
  const { feedback, similarity, score } = result;
  return (
    <div className="answer-feedback">
      <div className="flex flex-wrap gap-3 items-center mb-3">
        <strong className="answer-mark">{score} / 100</strong>
        {feedback.review && <span className="needs-review">Needs review</span>}
        {similarity != null && (
          <span className="text-xs text-app-subtext">
            Semantic similarity {Math.max(0, similarity * 100).toFixed(1)}%
          </span>
        )}
      </div>
      <p>{feedback.summary}</p>
      {!!feedback.next_steps.length && (
        <div className="next-steps">
          <h4 className="font-semibold">What to practice</h4>
          <ul className="list-disc pl-5">
            {feedback.next_steps.map((step) => <li key={step}>{step}</li>)}
          </ul>
        </div>
      )}
      {!!feedback.concepts.length && (
        <details>
          <summary>Concept breakdown ({feedback.concepts.length})</summary>
          <ul>
            {feedback.concepts.map((concept) => {
              const [label, Icon, tone] = states[concept.state];
              return (
                <li key={concept.name} className="concept-finding">
                  <span>{concept.name}</span>
                  <span className={"finding-" + tone}><Icon size={15} /> {label}</span>
                  {concept.excerpt && <blockquote>{concept.excerpt}</blockquote>}
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </div>
  );
}
