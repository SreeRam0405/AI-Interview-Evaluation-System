import { useEffect, useState } from "react";
import { api } from "./api";
import { useAuth } from "./auth-context";

export function useEvaluation(id, completed) {
  const { token } = useAuth();
  const [attempt, setAttempt] = useState(0);
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  const path = "/api/sessions/" + id + "/evaluation";

  useEffect(() => {
    if (!completed) return;
    let active = true;
    let timer;
    async function load() {
      if (!active) return;
      try {
        const data = await api(path, { token });
        if (!active) return;
        setReport(data);
        setError("");
        if (["queued", "running"].includes(data.status)) {
          timer = setTimeout(load, 2500);
        }
      } catch {
        if (active) setError("Couldn’t load feedback. Your answers are saved.");
      }
    }
    queueMicrotask(load);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [completed, path, token, attempt]);

  async function retry() {
    setError("");
    setReport(null);
    try {
      if (!error) await api(path, { method: "POST", token });
      setAttempt((value) => value + 1);
    } catch {
      setError("Couldn’t start evaluation. Check the connection and try again.");
    }
  }

  return { report, error, retry };
}
