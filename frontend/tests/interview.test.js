import { test } from "node:test";
import assert from "node:assert/strict";
import { reviewStats, formatTime, recordedSeconds } from "../src/utils.js";
import { cn } from "../src/cn.js";
import { isValidTheme, resolveTheme } from "../src/context/theme-utils.js";

test("recorded duration is in whole seconds and respects the answer API range", () => {
  assert.equal(recordedSeconds(1000, 1999), 0);
  assert.equal(recordedSeconds(1000, 2200), 1);
  assert.equal(recordedSeconds(2000, 10), 0);
  assert.equal(recordedSeconds(1000, 5000000), 3600);
  assert.equal(formatTime(3600), "60:00");
});
test("unanswered positions do not contribute to total time", () => {
  assert.deepEqual(
    reviewStats([
      { answer_text: "One", time_taken_seconds: 7 },
      { answer_text: null, time_taken_seconds: 50 },
      { answer_text: "Two", time_taken_seconds: 12 },
      { answer_text: "Three", time_taken_seconds: null },
    ]),
    { answered: 3, remaining: 1, duration: 19 },
  );
});
test("a missing duration and an answer under a second stay distinct", () => {
  assert.equal(reviewStats([{ answer_text: null }]).duration, null);
  assert.equal(
    reviewStats([{ answer_text: "OK", time_taken_seconds: 0 }]).duration,
    0,
  );
});
test("theme choices preserve explicit preferences", () => {
  assert.equal(resolveTheme("dark"), "dark");
  assert.equal(resolveTheme("light"), "light");
  assert.equal(isValidTheme("system"), true);
  assert.equal(isValidTheme("unknown"), false);
});
test("class names accept nested lists and conditional sets", () => {
  assert.equal(
    cn("btn", false, ["rounded", null, { active: true, disabled: false }]),
    "btn rounded active",
  );
});
