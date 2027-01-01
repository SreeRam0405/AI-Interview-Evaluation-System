import { useEffect, useState } from "react";
import { api } from "./api";
import { useAuth } from "./auth-context";

export function useResource(path) {
  const { token } = useAuth();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!path) return;
    let active = true;
    // Allow a StrictMode probe or an immediate route change to clean up first.
    queueMicrotask(async () => {
      if (!active) return;
      try {
        const data = await api(path, { token });
        if (active) setResult({ path, attempt, data });
      } catch (error) {
        if (active) setResult({ path, attempt, error: error.message });
      }
    });
    return () => {
      active = false;
    };
  }, [path, token, attempt]);
  const current =
    result?.path === path && result?.attempt === attempt ? result : null;
  return {
    data: current?.data,
    error: current?.error,
    retry: () => setAttempt((i) => i + 1),
  };
}
