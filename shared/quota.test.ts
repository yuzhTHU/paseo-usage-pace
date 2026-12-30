import test from "node:test";
import assert from "node:assert/strict";
import { estimate, learn, pairFor, quotaPlan } from "./quota.ts";

const now = Date.UTC(2026, 11, 30);
const after = (minutes: number) => new Date(now + minutes * 60000).toISOString();
const week = { id: "gemini-weekly", label: "Weekly", usedPct: 14, remainingPct: 86, durationSec: 604800, resetsAt: after(2940) };
const round = { ...week, id: "gemini-5h", durationSec: 18000, usedPct: 6, resetsAt: after(56) };

test("pair only matching pools", () => {
  const other = { ...round, id: "3p-5h" };
  assert.equal(pairFor(week, [week, other, round]), round);
  assert.equal(pairFor(week, [week, other]), undefined);
  const codex = { ...week, id: "weekly" }, session = { ...round, id: "session" };
  assert.equal(pairFor(codex, [codex, session]), session);
});

test("allow current partial quota and exclude simultaneous resets", () => {
  const plan = (min: number) => quotaPlan({ ...week, resetsAt: after(min) }, round, now, 25)!;
  assert.deepEqual(plan(2940).ticks, [62.5, 37.5, 12.5]);
  assert.equal(plan(2940).required, 3);
  assert.equal(plan(2940).available, 10);
  assert.equal(plan(661).slack, 300000);
  assert.equal(plan(656).left, 12.5);
  assert.equal(plan(56).available, 0);
  assert.equal(quotaPlan({ ...week, usedPct: 80 }, round, now, 25)?.required, 0);
  assert.equal(quotaPlan(week, round, now + 56 * 60000, 25), undefined);
  assert.equal(quotaPlan(week, { ...round, resetsAt: null }, now, 25), undefined);
});

test("weekly bar starts from the right with the remaining fraction of the active round", () => {
  const ticks = (usedPct: number, weeklyUsed = 21) =>
    quotaPlan({ ...week, usedPct: weeklyUsed }, { ...round, usedPct }, now, 25)?.ticks;
  assert.deepEqual(ticks(36), [63, 38, 13]);
  assert.deepEqual(ticks(0), [54, 29, 4]);
  assert.deepEqual(ticks(100), [54, 29, 4]);
  assert.deepEqual(ticks(36, 90), []);
});

test("accumulate deltas, skip resets and report instability", () => {
  const a = learn(undefined, week, round, now);
  const b = learn(a, { ...week, usedPct: 15 }, { ...round, usedPct: 10 }, now + 1);
  assert.equal(a, b);
  const c = learn(b, { ...week, usedPct: 19 }, { ...round, usedPct: 26 }, now + 2);
  assert.deepEqual(c?.samples, [25]);
  assert.deepEqual(learn(c, week, { ...round, resetsAt: after(300) }, now + 3)?.samples, [25]);
  assert.equal(estimate([25]), undefined);
  assert.equal(estimate([24, 26])?.median, 25);
  assert.equal(estimate([25, 50])?.stable, false);
});
