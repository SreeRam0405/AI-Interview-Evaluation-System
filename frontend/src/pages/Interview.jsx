import { useState, useEffect, useRef } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Timer } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../auth-context";
import { formatTime, MAX_ANSWER_SECONDS, recordedSeconds } from "../utils";
import {
  Badge,
  Button,
  Modal,
  ProgressBar,
  Textarea,
  Alert,
} from "../components/ui";
import SessionLoader from "../components/SessionLoader";
import { ThemeToggle } from "../components/ThemeToggle";
import Signal from "../components/Signal";
import "../styles/practice.css";

function QuestionTimer({ started }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const tick = setInterval(
      () => setSeconds(recordedSeconds(started, Date.now())),
      1000,
    );
    return () => clearInterval(tick);
  }, [started]);
  return (
    <span className="clock" role="timer" aria-label="Question time">
      <Timer size={17} />
      {formatTime(seconds)}
      {seconds === MAX_ANSWER_SECONDS && " (time limit)"}
    </span>
  );
}

// The answer editor owns input mode and draft. A future voice editor can
// supply a transcript through the same onSubmit interface.
function TextAnswer({ last, busy, onSubmit }) {
  const [text, setText] = useState("");
  const trimmed = text.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  function submit() {
    if (trimmed && !busy)
      onSubmit({ answer_text: trimmed, input_mode: "text" });
  }
  return (
    <>
      <Textarea
        label="Your answer"
        rows={6}
        value={text}
        readOnly={!!busy}
        onChange={(e) => setText(e.target.value)}
        maxLength={5000}
        placeholder="Explain your reasoning and include an example if you can."
        onKeyDown={(e) => {
          if (
            e.key === "Enter" &&
            (e.ctrlKey || e.metaKey) &&
            !e.nativeEvent.isComposing
          ) {
            e.preventDefault();
            submit();
          }
        }}
      />
      <div className="counts-line">
        <span>
          {words} {words === 1 ? "word" : "words"}
        </span>
        <span>{text.length} / 5000 characters</span>
      </div>
      <div className="answer-actions">
        <span className="shortcut">
          <kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>Enter</kbd> to submit
        </span>
        <Button
          variant="outline"
          disabled={!!busy}
          loading={busy === "skip"}
          onClick={() => onSubmit(null)}
        >
          {last ? "Skip & finish" : "Skip"}
        </Button>
        <Button
          disabled={!!busy || !trimmed}
          loading={busy === "submit"}
          onClick={submit}
        >
          {busy === "submit"
            ? "Saving…"
            : last
              ? "Submit & finish"
              : "Submit & next"}
          {!busy && <ArrowRight size={16} />}
        </Button>
      </div>
    </>
  );
}

function Workspace({ session }) {
  const navigate = useNavigate();
  const { token } = useAuth();
  // The API leaves skips blank. Only visit unanswered positions on resume.
  const pending = session.answers.filter((a) => !a.answer_text);
  const [step, setStep] = useState(0);
  const [started, setStarted] = useState(Date.now);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [exit, setExit] = useState(false);
  const heading = useRef(null);
  const current = pending[step];
  const last = step === pending.length - 1;
  const path = "/api/sessions/" + session.id;
  useEffect(() => {
    document.title = "Practice · AI Interview Evaluator";
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [step]);
  useEffect(() => {
    function key(e) {
      if (e.key === "Escape" && !busy && !exit) setExit(true);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [busy, exit]);

  async function finish() {
    setBusy("finish");
    setError("");
    try {
      await api(path + "/complete", { method: "POST", token });
      navigate("/sessions/" + session.id, { replace: true });
    } catch (e) {
      setError(e.message);
      setBusy("");
    }
  }

  async function advance(answer) {
    if (busy) return;
    setBusy(answer ? "submit" : "skip");
    setError("");
    try {
      if (answer) {
        await api(path + "/answers/" + current.id, {
          method: "PUT",
          token,
          body: {
            ...answer,
            time_taken_seconds: recordedSeconds(started, Date.now()),
          },
        });
      }
      setStep(step + 1);
      if (last) await finish();
      else {
        setStarted(Date.now());
        setBusy("");
      }
    } catch (e) {
      setError(e.message);
      setBusy("");
    }
  }

  return (
    <main className="room">
      <header className="section-heading">
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setExit(true)}
          disabled={!!busy}
        >
          <ArrowLeft size={16} />
          Exit
        </Button>
        <strong>{session.category_name} interview</strong>
        <ThemeToggle />
      </header>
      {current ? (
        <section key={current.id} className="question app-fade-in">
          <div className="flex flex-wrap gap-3 items-center text-sm font-medium mb-3">
            Question {current.position} of {session.answers.length}
            <Badge tone={current.question.difficulty}>
              {current.question.difficulty}
            </Badge>
            <QuestionTimer started={started} />
          </div>
          <ProgressBar
            label="Question position"
            value={current.position}
            max={session.answers.length}
          />
          <div className="prompt stage">
            <Signal />
            <h1 tabIndex={-1} ref={heading}>
              {current.question.text}
            </h1>
          </div>
          <TextAnswer busy={busy} last={last} onSubmit={advance} />
        </section>
      ) : (
        <section className="grid gap-5 justify-items-start py-12">
          <h1 className="section-title" tabIndex={-1} ref={heading}>
            Finish your interview
          </h1>
          <p>Submitted answers are saved. Finish to review this session.</p>
          <Button onClick={finish} loading={!!busy}>
            {busy ? "Finishing…" : "Finish interview"}
          </Button>
        </section>
      )}
      {error && <Alert>{error}</Alert>}
      <Modal
        title="Leave this interview?"
        open={exit}
        onClose={() => setExit(false)}
      >
        <p className="text-app-subtext">
          Submitted answers are saved. Your current draft will be lost. You can
          resume from the first unanswered question.
        </p>
        <div className="flex flex-wrap gap-3 justify-end">
          <Button variant="outline" onClick={() => setExit(false)}>
            Keep practicing
          </Button>
          <Button onClick={() => navigate("/dashboard", { replace: true })}>
            Leave interview
          </Button>
        </div>
      </Modal>
    </main>
  );
}

export default function Interview() {
  return (
    <SessionLoader>
      {(session) =>
        session.status === "completed" ? (
          <Navigate replace to={"/sessions/" + session.id} />
        ) : (
          <Workspace key={session.id} session={session} />
        )
      }
    </SessionLoader>
  );
}
