import { useEffect, useRef } from "react";
import { ChartNoAxesColumn, Timer, Check, X, Minus, CircleHelp, CircleDashed,
  ChevronDown, Activity, LoaderCircle, BookOpen, CircleAlert } from "lucide-react";

const states = {
  covered: ["Covered", Check, "green"],
  partially_covered: ["Partial", CircleDashed, "amber"],
  missing: ["Missing", Minus, "gray"],
  contradicted: ["Contradicted", X, "red"],
  uncertain: ["Uncertain", CircleHelp, "amber"],
};
const reasons = {
  conflicting_evidence: "The statement conflicts with a technical fact. It cannot support this related concept.",
  property_rule: "The explanation matches a technical relationship in the rubric.",
  possible_negation: "Check the negation in this statement.",
  no_topic_evidence: "No statement about this property was found.",
  claim_rule: "A technical claim rule matched this statement.",
  query_pattern: "Recognized a SQL pattern. The query was not executed.",
  unverified_query: "The engine could not verify this SQL pattern.",
  reversed_comparison: "The comparison direction is reversed.",
  insufficient_property_evidence: "The answer names the topic without explaining the property.",
  weak_semantic_evidence: "The similarity alone was too weak to confirm this concept.",
};
const flags = {
  question_repeated: "You repeated the question. Try explaining it in your own words.",
  keyword_list: "Try using the keywords in a complete explanation.",
  repetition: "Try removing repeated words or sentences.",
  question_echo: "The repeated question was excluded from evaluation.",
  no_answer: "Try explaining one idea you remember.",
  no_content: "Enter a technical explanation to get results.",
};

function Gauge({ value, title, color }) {
  const display = value == null ? "—" : Number((Math.max(0, value) * 100).toFixed(1)) + "%";
  return <div className="gauge">
    <svg width="60" height="60" viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="26" fill="none" stroke="var(--track)" strokeWidth="7" />
      <circle cx="32" cy="32" r="26" fill="none" stroke={color} strokeWidth="7"
        strokeLinecap="round" transform="rotate(-90 32 32)" pathLength="100"
        strokeDasharray={Math.max(0, value || 0) * 100 + " 100"} opacity={value > 0 ? 1 : 0} />
    </svg>
    <div><strong>{display}</strong><span>{title}</span></div>
  </div>;
}

function Concept({ finding: f, description }) {
  const [label, Icon, tone] = states[f.state];
  return <details>
    <summary>
      <span className="concept">{f.concept}</span>
      <span className={"pill " + tone}><Icon size={14} strokeWidth={2.4} />{label}</span>
      <ChevronDown size={15} className="expand" />
    </summary>
    <div className="evidence">
      <strong>Expected · Weight {f.weight}{f.alternative_group && " · Alternative method"}</strong>
      <p>{description}</p>
      {!!f.evidence.length && <><strong>From your answer</strong>
        {f.evidence.map((line, i) => <blockquote key={i}>{line}</blockquote>)}</>}
      {reasons[f.reason] && <p>{reasons[f.reason]}</p>}
      {!!f.matched_terms.length && <p>Matched terms · {f.matched_terms.join(", ")}</p>}
    </div>
  </details>;
}

export function Dialog({ type, question, answer, close }) {
  const ref = useRef(null);
  useEffect(() => { ref.current.showModal(); }, []);
  const help = type === "guide";
  return <dialog ref={ref} onClose={close} aria-labelledby="dialog-title"
    onClick={e => { if (e.target === ref.current) ref.current.close(); }}>
    <div className="dialog-body">
      <div className="row"><h2 id="dialog-title"><BookOpen />{help ? "Playground guide" : "Compare answers"}</h2>
        <button className="icon" aria-label="Close" onClick={() => ref.current.close()}><X /></button>
      </div>
      {help ? <>
        <h3>Choose a question</h3>
        <p>Pick a subject and use Manual to choose a question. Random draws a different question immediately. Use Shuffle to continue through the subject.</p>
        <h3>Test the engine</h3>
        <p>Type an answer or load a sample. Correct uses the bank’s reference. Partial and Incorrect are illustrative examples. Select Evaluate answer or press Ctrl + Enter.</p>
        <h3>Read the results</h3>
        <p>Coverage counts the weighted concepts supported by your answer. Partial concepts receive half weight. For alternative SQL methods only the best method counts. Expand a concept to inspect the evidence.</p>
        <p>Similarity measures wording and meaning against the reference. Negative cosine values display as zero. Even a wrong answer can have high similarity. Neither percentage is a final grade.</p>
        <h3>Local session</h3>
        <p>MiniLM runs on this computer. This tab remembers drafts for each question across refreshes. Reset clears the current draft. No interview records are created.</p>
      </> : <>
        <p className="dialog-question">{question.text}</p>
        <h3>Your answer</h3><p>{answer.trim() || "You haven’t written an answer yet."}</p>
        <h3>Reference answer</h3><p>{question.reference}</p>
      </>}
    </div>
  </dialog>;
}

export default function Results({ result, busy, error, question, retry }) {
  const findings = result?.findings || [];
  const message = result?.status === "off_topic" ? "This answer appears unrelated to the question."
    : result?.status === "insufficient" ? "More information needed"
    : result?.relevance === "uncertain" ? "Relevance is uncertain." : "";
  return <section className="card results" aria-label="Evaluation results" aria-busy={busy}>
    <div className="row">
      <h2><ChartNoAxesColumn />Evaluation results</h2>
      {result && <span className="timer" title="Processing time"><Timer size={15} />{result.elapsed_ms} ms</span>}
    </div>
    <div role="status" className="visually-hidden">{busy ? "Evaluating answer" :
      result ? "Evaluation complete. " + (result.coverage == null ? message : (result.coverage * 100).toFixed(1) + " percent coverage") : ""}</div>
    {!result ? <div className="empty">
      {busy ? <LoaderCircle className="spin" /> : error ? <CircleAlert /> : <Activity />}
      <h3>{busy ? "Evaluating your answer…" : error ? "Evaluation unavailable" : "Ready to evaluate"}</h3>
      <p>{busy ? "Checking meaning and technical concepts." : error || "Evaluate an answer to see coverage, similarity and concept evidence."}</p>
      {error && <button className="control" onClick={retry}>Retry evaluation</button>}
    </div> : <>
      <div className="metrics">
        <Gauge title="Concept coverage" value={result.coverage} color="var(--coverage)" />
        <Gauge title="Semantic similarity" value={result.reference_similarity} color="var(--similarity)" />
      </div>
      {(message || result.flags.length > 0) && <div className="notice">
        {message} {result.flags.map(f => flags[f]).join(" ")}
      </div>}
      {findings.length > 0 && <>
        <div className="row breakdown"><h3>Concept breakdown</h3>
          <span>{findings.filter(f => f.state === "covered").length} of {findings.length} covered</span></div>
        {findings.map(f => <Concept key={f.concept} finding={f} description={question.criteria[f.concept]} />)}
      </>}
    </>}
  </section>;
}
