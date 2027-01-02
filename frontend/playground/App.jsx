import { useEffect, useEffectEvent, useRef, useState } from "react";
import { BookOpen, Braces, ChevronDown, CircleCheck, CircleHelp, CircleX, CircleDashed,
  Database, List, RotateCcw, Shuffle, Sparkles, SquarePen, Sun, Moon, MousePointer2,
  ArrowUpRight, LoaderCircle } from "lucide-react";
import "@fontsource-variable/inter";
import "./style.css";
import Results, { Dialog } from "./Results";
import Wave from "./Wave";
import { draw, readSession, request } from "./session";

const sampleTypes = [
  ["correct", "Correct", CircleCheck, "green"],
  ["partial", "Partial", CircleDashed, "amber"],
  ["incorrect", "Incorrect", CircleX, "red"],
];
const number = n => String(n).padStart(2, "0");

function Select({ label, icon: Icon, title, value, change, children }) {
  return <label className="control">
    <Icon size={17} /><span>{title}</span><ChevronDown size={15} />
    <select aria-label={label} value={value} onChange={event => change(event.target.value)}>
      {children}
    </select>
  </label>;
}

function Header({ engine, guide }) {
  const [dark, setDark] = useState(() => {
    try { return localStorage.getItem("playground-dark") === "true"; } catch { return false; }
  });
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    try { localStorage.setItem("playground-dark", String(dark)); } catch { /* optional */ }
  }, [dark]);
  return <header>
    <div className="wrap row">
      <div className="brand"><img alt="" src="/favicon.svg" width="40" height="40" />
        <span>AI Interview<br />Evaluator</span>
      </div>
      <nav aria-label="Tools">
        <span role="status" className={"engine " + engine}>
          <i />{{ ready: "Engine ready", loading: "Loading model", unavailable: "Model unavailable",
            offline: "Service offline" }[engine]}
        </span>
        <button className="guide" onClick={guide} aria-label="Playground guide">
          <CircleHelp size={18} /><span>Guide</span>
        </button>
        <button className="icon" aria-label={dark ? "Light theme" : "Dark theme"} onClick={() => setDark(!dark)}>
          {dark ? <Sun size={19} /> : <Moon size={19} />}
        </button>
      </nav>
    </div>
  </header>;
}

function Playground({ catalog }) {
  const [session, setSession] = useState(() => readSession(catalog));
  const { subject, index, mode, remaining, drafts } = session;
  const category = catalog.find(s => s.id === subject);
  const question = category.items[index];
  const answer = drafts[question.id] ?? "";
  const isRandom = mode === "random";
  const [engine, setEngine] = useState("loading");
  const [dialog, setDialog] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(null);
  const input = useRef(null);
  const initialDemo = useRef(true);
  const onReady = useEffectEvent(() => {
    if (!initialDemo.current) return;
    initialDemo.current = false;
    if (question.id === "python/1" && answer === question.samples.partial && !result && !busy) evaluate();
  });

  useEffect(() => {
    try { sessionStorage.setItem("playground-v1", JSON.stringify(session)); } catch { /* optional */ }
  }, [session]);

  useEffect(() => {
    let done = false, timer;
    async function poll() {
      let state;
      try { state = (await request("/status")).engine; } catch { state = "offline"; }
      if (done) return;
      setEngine(state);
      if (state === "ready") onReady();
      timer = setTimeout(poll, state === "loading" ? 1200 : 15000);
    }
    poll();
    return () => { done = true; clearTimeout(timer); pending.current?.abort(); };
  }, []);

  function clearResults() {
    initialDemo.current = false;
    pending.current?.abort();
    pending.current = null;
    setResult(null);
    setBusy(false);
    setError("");
  }

  function edit(text) {
    clearResults();
    setSession({ ...session, drafts: { ...drafts, [question.id]: text } });
  }

  function navigate(next) {
    clearResults();
    setSession({ ...session, remaining: [], ...next });
  }

  function chooseSubject(id) {
    const count = catalog.find(s => s.id === id).items.length;
    navigate({ subject: id, ...(isRandom ? draw(count, -1) : { index: 0 }) });
  }

  function chooseMode(value) {
    if (value === "random") navigate({ mode: value, ...draw(category.items.length, index) });
    else setSession({ ...session, mode: value, remaining: [] });
  }

  async function evaluate() {
    if (!answer.trim() || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const data = await request("/evaluate", { question: question.id, answer }, controller.signal);
      if (!controller.signal.aborted) {
        setResult(data);
        if (data.reference_similarity != null) setEngine("ready");
      }
    } catch (err) {
      if (!controller.signal.aborted) setError(err instanceof TypeError
        ? "Check that the local playground is running. Your draft is still here." : err.message);
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  }

  return <>
    <Header engine={engine} guide={() => setDialog("guide")} />
    <main className="wrap">
      <div className="top row">
        <h1>AI Evaluation Playground</h1>
        <div className="controls">
          <Select label="Subject" icon={subject === "python" ? Braces : Database}
            title={category.name} value={subject} change={chooseSubject}>
            {catalog.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
          <Select label="Question selection" icon={isRandom ? Shuffle : MousePointer2}
            title={isRandom ? "Random" : "Manual"} value={mode} change={chooseMode}>
            <option value="manual">Manual</option><option value="random">Random</option>
          </Select>
          {isRandom ? <button className="control shuffle" onClick={() => navigate(draw(category.items.length, index, remaining))}>
            <Shuffle size={17} />Shuffle
          </button> : <Select label="Question" icon={List} title={"Question " + number(index+1)}
            value={index} change={value => navigate({ index: Number(value) })}>
            {category.items.map((q, i) => <option key={q.id} value={i}>{number(i+1)} · {q.text}</option>)}
          </Select>}
        </div>
      </div>

      <section className="question" aria-live="polite">
        <Wave />
        <div className="question-meta">Question {number(index+1)} / {category.items.length}
          <span className={"difficulty " + question.difficulty}>{question.difficulty}</span>
        </div>
        <h2>{question.text}</h2>
      </section>

      <div className="workspace">
        <section className="card editor">
          <div className="row">
            <h2><SquarePen />Your answer</h2>
            <button className="text-btn" disabled={!answer} onClick={() => { edit(""); input.current.focus(); }}>
              <RotateCcw size={15} />Reset
            </button>
          </div>
          <div className="samples">
            <span>Try a sample</span>
            {sampleTypes.map(([key, label, Icon, tone]) =>
              <button key={key} className={"sample " + tone}
                aria-pressed={answer === question.samples[key]}
                onClick={() => edit(question.samples[key])}>
                <Icon size={15} />{label}
              </button>)}
          </div>
          <div className="writing">
            <textarea ref={input} aria-label="Your answer" maxLength={5000}
              placeholder="Explain your answer in your own words…" value={answer}
              onChange={event => edit(event.target.value)}
              onKeyDown={event => {
                if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
                  event.preventDefault();
                  evaluate();
                }
              }} />
            <div className="count">{answer.length.toLocaleString("en-US")} / 5,000</div>
          </div>
          <button className="evaluate" disabled={!answer.trim() || busy} onClick={evaluate}>
            {busy ? <LoaderCircle className="spin" size={19} /> : <Sparkles size={19} />}
            {busy ? "Evaluating…" : "Evaluate answer"}
            <kbd>Ctrl ↵</kbd>
          </button>
          <button className="compare" onClick={() => setDialog("compare")}>
            <BookOpen size={17} />Compare with reference answer<ArrowUpRight size={16} />
          </button>
        </section>
        <Results result={result} question={question} busy={busy} error={error} retry={evaluate} />
      </div>
      <footer>Phase 5 <span>·</span> Local MiniLM evaluation <span>·</span> Coverage and similarity are diagnostic only.</footer>
    </main>
    {dialog && <Dialog type={dialog} question={question} answer={answer} close={() => setDialog(null)} />}
  </>;
}

export default function App() {
  const [catalog, setCatalog] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { request("/questions").then(setCatalog).catch(() => setFailed(true)); }, []);
  if (!catalog) return <div role="status" className="empty startup">
    {failed ? <>Unable to open the local question bank.<button className="control" onClick={() => location.reload()}>Retry</button></>
      : <><LoaderCircle className="spin" />Loading playground…</>}
  </div>;
  return <Playground catalog={catalog} />;
}
