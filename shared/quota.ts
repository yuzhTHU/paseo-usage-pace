import type { UsageWindow } from "./contract";

const ROUND = 5 * 3600_000;
const WEEK = 7 * 86400_000;

export function pairFor(week: UsageWindow, windows: UsageWindow[]) {
  if (week.durationSec !== WEEK / 1000) return;
  const pool = (w: UsageWindow) => w.id.toLowerCase().replace(/[-_.: ]?(weekly|7d|5h|five_hour|session)$/, "");
  const rounds = windows.filter(w => w.durationSec === ROUND / 1000);
  const matches = rounds.filter(w => pool(w) === pool(week));
  if (matches.length === 1 && windows.filter(w => w.durationSec === week.durationSec && pool(w) === pool(week)).length === 1)
    return matches[0];
  if (rounds.length === 1 && windows.filter(w => w.durationSec === week.durationSec).length === 1 &&
      /^(weekly|secondary|7d)$/i.test(week.id) && /^(session|primary|5h|five_hour)$/i.test(rounds[0].id))
    return rounds[0];
}

export function quotaPlan(week: UsageWindow, round: UsageWindow, now: number, ratio: number) {
  const end = Date.parse(week.resetsAt ?? "") - now;
  const next = Date.parse(round.resetsAt ?? "") - now;
  if (!(end > 0 && end <= WEEK && next > 0 && next <= ROUND && ratio > 0) ||
      week.usedPct == null || round.usedPct == null || week.usedPct >= 100) return;
  const remaining = 100 - week.usedPct;
  const need = remaining / ratio;
  const current = (100 - round.usedPct) / 100;
  const required = Math.max(0, Math.ceil(need - current - 1e-9));
  // A simultaneous reset offers no extra capacity before the weekly deadline.
  const available = Math.max(0, Math.ceil((end - next) / ROUND));
  const slack = end - (required ? next + (required - 1) * ROUND : 0);
  const left = Math.max(0, remaining - (available + current) * ratio);
  // The rightmost segment is what remains of this round. Skip an empty round.
  const firstBoundary = remaining - (current > 0 ? current : 1) * ratio;
  const ticks: number[] = [];
  for (let x = firstBoundary; x > 0.2 && ticks.length < 20; x -= ratio) {
    ticks.push(x);
  }
  return { need, required, available, slack, left, ticks };
}

export type History = { at: number; end: number; next: number; week: number; round: number; samples: number[] };

export function learn(old: History | undefined, week: UsageWindow, round: UsageWindow, at: number): History | undefined {
  if (!quotaPlan(week, round, at, 25)) return;
  const point = { at, end: Date.parse(week.resetsAt!), next: Date.parse(round.resetsAt!),
    week: week.usedPct!, round: round.usedPct! };
  if (!old || at - old.at > WEEK) return { ...point, samples: [] };
  if (at <= old.at) return old;
  const samples = old.samples;
  const dw = point.week - old.week, dr = point.round - old.round;
  if (at >= old.next || at >= old.end || Math.abs(point.next - old.next) > 120000 ||
      Math.abs(point.end - old.end) > 120000 || dw < 0 || dr < 0)
    return { ...point, samples };
  // Accumulate small changes to reduce percentage rounding noise.
  if (dr < 10 || dw < 1) return old;
  return { ...point, samples: [...samples.slice(-6), 100 * dw / dr] };
}

export function estimate(samples: number[]) {
  const sorted = [...samples].sort((a, b) => a - b);
  const n = sorted.length;
  if (n < 2) return;
  const median = (sorted[Math.floor(n / 2)] + sorted[Math.floor((n - 1) / 2)]) / 2;
  const stable = sorted.filter(x => Math.abs(x - median) <= median * 0.2).length >= n * 0.7;
  return { median, low: sorted[0], high: sorted[n - 1], stable };
}
