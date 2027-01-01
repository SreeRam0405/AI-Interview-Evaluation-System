export const MAX_ANSWER_SECONDS = 3600;

export function recordedSeconds(started, now) {
  return Math.max(
    0,
    Math.min(MAX_ANSWER_SECONDS, Math.floor((now - started) / 1000)),
  );
}

export function reviewStats(answers) {
  const submitted = answers.filter((item) => item.answer_text);
  const durations = submitted
    .map((item) => item.time_taken_seconds)
    .filter((time) => time != null);
  return {
    answered: submitted.length,
    remaining: answers.length - submitted.length,
    duration: durations.length ? durations.reduce((a, b) => a + b, 0) : null,
  };
}

export function formatTime(totalSeconds) {
  const m = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const s = String(totalSeconds % 60).padStart(2, "0");
  return `${m}:${s}`;
}

export function formatDate(value) {
  return new Date(value).toLocaleString([], {
    dateStyle: "medium",
    timeStyle: "short",
  });
}
