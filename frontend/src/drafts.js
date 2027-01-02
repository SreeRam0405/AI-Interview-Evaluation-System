// Keep temporary answers in the current tab. A saved API answer always wins.
const prefix = "interview-draft:v1:";

export function draftKey(userId, sessionId) {
  return prefix + userId + ":" + sessionId;
}

export function readDraft(key, pending, now) {
  try {
    const draft = JSON.parse(sessionStorage.getItem(key));
    if (
      !draft ||
      !pending.some((item) => item.id === draft.answerId) ||
      typeof draft.text !== "string" ||
      draft.text.length > 5000 ||
      !Number.isSafeInteger(draft.started) ||
      draft.started <= 0
    )
      return null;
    const stoppedAt = draft.pausedAt ?? now;
    if (!Number.isSafeInteger(stoppedAt)) return null;
    const elapsed = Math.max(0, Math.min(now, stoppedAt) - draft.started);
    return {
      answerId: draft.answerId,
      text: draft.text,
      started: now - elapsed,
    };
  } catch {
    return null;
  }
}

export function saveDraft(key, draft) {
  try {
    if (draft) sessionStorage.setItem(key, JSON.stringify(draft));
    else sessionStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function clearDrafts() {
  try {
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith(prefix)) sessionStorage.removeItem(key);
    }
  } catch {
    // Signing out must still work if tab storage is blocked.
  }
}
