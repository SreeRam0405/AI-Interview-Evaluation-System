export const difficultyStyle = {
  easy: "bg-app-success-soft text-app-success",
  medium: "bg-app-warning-soft text-app-warning",
  hard: "bg-app-danger-soft text-app-danger",
  mixed: "bg-app-primary-soft text-app-primary-text",
};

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
