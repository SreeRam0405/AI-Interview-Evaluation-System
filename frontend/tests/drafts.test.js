import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { draftKey, readDraft, saveDraft, clearDrafts } from "../src/drafts.js";

const key = draftKey(3, 5);
const pending = [{ id: 1 }, { id: 2 }];
const sample = {
  answerId: 2,
  text: "  My answer\ncontinues here.  ",
  started: 500,
};

beforeEach(() => {
  globalThis.sessionStorage = {
    getItem(k) {
      return this[k] ?? null;
    },
    setItem(k, value) {
      this[k] = value;
    },
    removeItem(k) {
      delete this[k];
    },
  };
});
afterEach(() => {
  delete globalThis.sessionStorage;
});

test("refresh restores the exact text and timer after an earlier skip", () => {
  assert.ok(saveDraft(key, sample));
  assert.deepEqual(readDraft(key, pending, 3000), sample);
});
test("explicit exit excludes time spent away from the interview", () => {
  saveDraft(key, { ...sample, pausedAt: 3000 });
  assert.equal(readDraft(key, pending, 10000).started, 7500);
});
test("submitted answers have priority over stale drafts", () => {
  saveDraft(key, sample);
  assert.equal(readDraft(key, [{ id: 1 }], 3000), null);
});
test("accounts and interviews stay separate and logout preserves unrelated storage", () => {
  sessionStorage.setItem("unrelated", "keep");
  saveDraft(key, sample);
  assert.equal(readDraft(draftKey(1, 5), pending, 3000), null);
  assert.equal(readDraft(draftKey(3, 6), pending, 3000), null);
  saveDraft(draftKey(3, 6), sample);
  saveDraft(key, null);
  assert.equal(readDraft(key, pending, 3000), null);
  assert.deepEqual(readDraft(draftKey(3, 6), pending, 3000), sample);
  clearDrafts();
  assert.equal(readDraft(draftKey(3, 6), pending, 3000), null);
  assert.equal(sessionStorage.getItem("unrelated"), "keep");
});
test("malformed or oversized drafts are ignored", () => {
  sessionStorage.setItem(key, "invalid JSON");
  assert.equal(readDraft(key, pending, 3000), null);
  saveDraft(key, { ...sample, text: "a".repeat(5001) });
  assert.equal(readDraft(key, pending, 3000), null);
});
test("blocked storage does not interrupt answering or logout", () => {
  delete globalThis.sessionStorage;
  assert.equal(readDraft(key, pending, 3000), null);
  assert.equal(saveDraft(key, sample), false);
  assert.doesNotThrow(clearDrafts);
});
