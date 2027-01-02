// A random round excludes the current question and draws without replacement.
export function draw(count, current, remaining = [], random = Math.random) {
  const deck = remaining.length
    ? [...remaining]
    : Array.from({ length: count }, (_, i) => i).filter(i => i !== current);
  const [index] = deck.splice(Math.floor(random() * deck.length), 1);
  return { index: index ?? 0, remaining: deck };
}

export function readSession(catalog) {
  const initial = {
    subject: catalog[0].id, mode: "manual", index: 0, remaining: [],
    drafts: { [catalog[0].items[0].id]: catalog[0].items[0].samples.partial },
  };
  try {
    const saved = JSON.parse(sessionStorage.getItem("playground-v1"));
    const items = catalog.find(s => s.id === saved?.subject)?.items;
    if (items?.[saved.index] && ["manual", "random"].includes(saved.mode)
        && saved.remaining.every(i => Number.isInteger(i) && items[i])
        && saved.drafts && Object.values(saved.drafts).every(s => typeof s === "string" && s.length <= 5000)) {
      return saved;
    }
  } catch { /* Storage may be disabled. */ }
  return initial;
}

export async function request(path, payload, signal) {
  const response = await fetch(path, {
    signal, cache: "no-store",
    ...(payload && {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  });
  if (!response.ok) {
    const detail = (await response.json().catch(() => ({}))).detail;
    throw new Error(typeof detail === "string" ? detail : "The local engine could not complete this request.");
  }
  return response.json();
}
