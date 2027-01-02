import { useState, useEffect, useRef } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Timer } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../auth-context";
import { draftKey, readDraft, saveDraft } from "../drafts";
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
  const [seconds, setSeconds] = useState(() =>
    recordedSeconds(started, Date.now()),
  );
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

// The answer editor owns input mode. A future voice editor can
// supply a transcript through the same onSubmit interface.
function TextAnswer({
  last,
  busy,
  onSubmit,
  text,
  onEdit,
  onSkip,
  saved,
  restored,
}) {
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
        onChange={(e) => onEdit(e.target.value)}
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
        <span role="status" className="draft-status">
          {text &&
            (saved
              ? restored
                ? "Draft restored"
                : "Draft saved in this tab"
              : "Draft unavailable on refresh")}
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
          onClick={onSkip}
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
  const { token, user } = useAuth();
  const key = draftKey(user.id, session.id);
  // A draft can be later than a skipped question. Never reopen a submitted answer.
  const pending = session.answers.filter((a) => !a.answer_text);
  const [initial] = useState(() => readDraft(key, pending, Date.now()));
  const [step, setStep] = useState(() =>
    Math.max(
      0,
      pending.findIndex((a) => a.id === initial?.answerId),
    ),
  );
  const [started, setStarted] = useState(() => initial?.started ?? Date.now());
  const [draft, setDraft] = useState({
    text: initial?.text ?? "",
    saved: true,
    restored: !!initial?.text,
  });
  const [submitted, setSubmitted] = useState(() =>
    session.answers.filter((a) => a.answer_text),
  );
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [dialog, setDialog] = useState(null);
  const heading = useRef(null);
  const current = pending[step];
  const last = step === pending.length - 1;
  const path = "/api/sessions/" + session.id;
  useEffect(() => {
    // Persist position even when the user refreshes before typing.
    if (current)
      saveDraft(key, {
        answerId: current.id,
        started,
        text: initial?.answerId === current.id ? initial.text : "",
      });
    else saveDraft(key, null);
  }, [key, current, initial, started]);

  function edit(text) {
    const saved = saveDraft(key, { answerId: current.id, started, text });
    setDraft({ text, saved, restored: false });
  }

  function leave() {
    if (current && draft.text && draft.saved) {
      saveDraft(key, {
        answerId: current.id,
        started,
        text: draft.text,
        pausedAt: Date.now(),
      });
    } else {
      saveDraft(key, null);
    }
    navigate("/dashboard", { replace: true });
  }
  useEffect(() => {
    document.title = "Practice · AI Interview Evaluator";
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [step]);
  useEffect(() => {
    function key(e) {
      if (e.key === "Escape" && !busy && !dialog) setDialog("exit");
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [busy, dialog]);

  async function finish() {
    setBusy("finish");
    setError("");
    try {
      await api(path + "/complete", { method: "POST", token });
      saveDraft(key, null);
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
        const result = await api(path + "/answers/" + current.id, {
          method: "PUT",
          token,
          body: {
            ...answer,
            time_taken_seconds: recordedSeconds(started, Date.now()),
          },
        });
        setSubmitted((items) =>
          [...items, result].sort((a, b) => a.position - b.position),
        );
      }
      saveDraft(key, null);
      setDraft({ text: "", saved: true, restored: false });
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
          onClick={() => setDialog("exit")}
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
          <TextAnswer
            busy={busy}
            last={last}
            onSubmit={advance}
            {...draft}
            onEdit={edit}
            onSkip={() =>
              draft.text.trim() ? setDialog("skip") : advance(null)
            }
          />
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
      {!!submitted.length && (
        <details className="previous-answers">
          <summary>Submitted answers ({submitted.length})</summary>
          {submitted.map((item) => (
            <article key={item.id}>
              <h2 className="font-semibold">
                {item.position}. {item.question.text}
              </h2>
              <p className="whitespace-pre-wrap text-app-subtext mt-2">
                {item.answer_text}
              </p>
            </article>
          ))}
        </details>
      )}
      <Modal
        title="Discard this draft?"
        open={dialog === "skip"}
        onClose={() => setDialog(null)}
      >
        <p className="text-app-subtext">
          Skipping will discard what you typed for this question.
        </p>
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="outline" onClick={() => setDialog(null)}>
            Keep editing
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              setDialog(null);
              advance(null);
            }}
          >
            Discard and skip
          </Button>
        </div>
      </Modal>
      <Modal
        title="Leave this interview?"
        open={dialog === "exit"}
        onClose={() => setDialog(null)}
      >
        <p className="text-app-subtext">
          Submitted answers are saved.{" "}
          {draft.text
            ? draft.saved
              ? "Resume in this tab to keep your draft. Closing the tab or logging out clears it."
              : "Your browser could not save this draft. Leaving will discard it."
            : "You can resume from the first unanswered question."}
        </p>
        <div className="flex flex-wrap gap-3 justify-end">
          <Button variant="outline" onClick={() => setDialog(null)}>
            Keep practicing
          </Button>
          <Button onClick={leave}>Leave interview</Button>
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
