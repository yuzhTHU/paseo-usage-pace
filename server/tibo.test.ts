import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { watchTibo } from "./tibo.ts";
import { estimateReset } from "./estimate.ts";
import { beijingTime, postUrl } from "../shared/tibo.ts";
import { announcementTime, endpoint, quoteParts, weeklyResetInWindow } from "../client/announcementTime.ts";

const id = "2136995950824673692";

test("compact countdown and local date without repeated time zones", () => {
  const now = new Date(2026, 11, 29, 10).getTime();
  const hour = 3600_000;
  const post = { id, eventId: id, at: now, source: "AIHOT", banked: false, inferred: false,
    precision: "exact", start: null, until: now + 8 * hour } as const;
  const same = announcementTime(post, now, true);
  assert.equal(same.relative, "8h 后");
  assert.equal(same.clock, "18:00");
  const later = announcementTime({ ...post, until: now + 49 * hour }, now, true);
  assert.equal(later.relative, "2d 1h 后");
  assert.equal(later.clock, "12.31 11:00");
  assert.equal(announcementTime({ ...post, precision: "deadline" }, now, true).relative, "8h 内");
  assert.equal(announcementTime({ ...post, precision: "unknown" }, now, true).clock, "");
  const range = { ...post, precision: "date", start: now + 6 * hour, until: now + 30 * hour } as const;
  assert.equal(announcementTime(range, now, true).relative, "6h 后开始");
  assert.deepEqual(endpoint(range.start, now, true), { clock: "16:00", date: "今天 12.29", countdown: "6h 后" });
  assert.deepEqual(endpoint(range.until, now, true), { clock: "16:00", date: "明天 12.30", countdown: "1day 6h 后" });
  assert.equal(endpoint(range.start, now - 20 * 60000, true).countdown, "6h 20m 后");
  assert.equal(endpoint(range.start, range.start, true).countdown, "已开始");
  for (const time of [now, now + 7 * hour, now + 24 * hour]) {
    assert.equal(announcementTime(range, time, true).interval, "12.29 16:00 -- 12.30 16:00");
    assert.equal(announcementTime(range, time, true).clock, "");
  }
  const windowPost = { ...range, precision: "window", until: now + 8 * hour } as const;
  assert.equal(announcementTime(windowPost, now, true).interval, "12.29 16:00 -- 12.29 18:00");
  assert.equal(announcementTime(range, now + 7 * hour, true).relative, "23h 后结束");
});

const nextId = String(BigInt(id) + 1n);


const posted = Date.parse("2026-12-27T01:21:52Z");
const holiday = "Plus reset got a bit stuck, but done now. Tomorrow there is another one to celebrate the holidays. Lands by 4pm PST. https://t.co/kNRVie2zPr";

test("tomorrow uses the Pacific posting date, even when UTC is a day ahead", () => {
  const estimate = estimateReset(holiday, posted);
  assert.deepEqual(estimate, { at: Date.parse("2026-12-28T00:00:00Z"), deadline: true });
  assert.equal(beijingTime(estimate!.at), "12-28 08:00");
  assert.deepEqual(estimateReset("Reset lands before 1pm PST today.", Date.parse("2026-12-25T19:39:35Z")),
    { at: Date.parse("2026-12-25T21:00:00Z"), deadline: true });
});

test("Pacific summer, relative duration and ambiguous timing", () => {
  assert.deepEqual(estimateReset("Reset tomorrow at 4:30pm PT", Date.parse("2026-06-01T15:00Z")),
    { at: Date.parse("2026-06-02T23:30Z"), deadline: false });
  assert.deepEqual(estimateReset("Codex reset within 30 minutes", posted),
    { at: posted + 1_800_000, deadline: true });
  for (const text of ["Reset tomorrow", "No reset today at 6pm PST", "Reset bank expires at 7pm PST",
    "Reset tomorrow at 4pm", "Reset today at 1pm PST", "Reset at 6pm PST or 8pm PST"]) {
    assert.equal(estimateReset(text, posted), null);
  }
});

import { primarySchedules, backupSchedules } from "./schedules.ts";
import { scheduleText } from "../shared/tibo.ts";

const now = Date.now();
const future = new Date(now + 3600_000).toISOString();
const event = {
  id: "a", type: "direct_reset", status: "announced",
  presentation: { expired: false, phase: "announced", timeInferred: true },
  schedule: { precision: "deadline", from: future, through: future },
  posts: [{ id, publishedAt: new Date(now).toISOString(), stage: "预告", author: "thsottiaux", url: postUrl(id) }],
};
const status = { schemaVersion: 1, product: "codex", revision: "v1" };
const feed = { ...status, monitor: { status: "healthy" }, events: [event] };

test("only a new Codex week within the announced range counts", () => {
  const post = { ...primarySchedules(feed, now).posts[0]!, precision: "date" as const, start: now + 1000 };
  const week = 604800;
  const window = { id: "weekly", label: "Weekly", durationSec: week, usedPct: 2, remainingPct: 98,
    resetsAt: new Date(now + 2000 + week * 1000).toISOString() };
  const provider = { id: "codex", name: "Codex", windows: [window], iconSvg: null, problem: null,
    plan: null, showingLastReading: false };
  assert.ok(weeklyResetInWindow(post, provider, now + 3000));
  assert.ok(!weeklyResetInWindow(post, provider, now + 1500));
  assert.ok(!weeklyResetInWindow({ ...post, banked: true }, provider, now + 3000));
  assert.ok(!weeklyResetInWindow({ ...post, start: now + 2500 }, provider, now + 3000));
  assert.ok(!weeklyResetInWindow(post, { ...provider, id: "other", name: "Other" }, now + 3000));
  assert.ok(!weeklyResetInWindow(post, { ...provider, windows: [{ ...window, durationSec: 18000,
    resetsAt: new Date(now + 2000 + 18000000).toISOString() }] }, now + 3000));
});

test("retain explicit completion until the schedule expires", () => {
  const done = { ...event, status: "confirmed", presentation: { ...event.presentation, phase: "completed" } };
  const input = { ...feed, events: [done] };
  assert.equal(primarySchedules(input, now).posts[0]?.completed, true);
  assert.equal(primarySchedules(input, Date.parse(future)).posts.length, 0);
});
const scheduled = {
  id, status: "scheduled", reset_type: "regular", announced_at: new Date(now).toISOString(),
  scheduled_for: future, source: { author: "thsottiaux", type: "x_post", url: postUrl(id) },
};
const fallback = { data: { scheduled_reset: scheduled } };

test("quote and highlights come from the linked announcement", () => {
  const originalText = "We will reset again tomorrow";
  const posts = [{ ...event.posts[0], id: nextId, url: postUrl(nextId), stage: "进展", originalText: "Done" },
    { ...event.posts[0], originalText }];
  const result = primarySchedules({ ...feed, events: [{ ...event, posts }] }, now).posts[0]!;
  assert.equal(result.id, id);
  assert.equal(result.quote, originalText);
  const parts = quoteParts(result.quote!);
  assert.equal(parts.map(p => p.text).join(""), originalText);
  assert.deepEqual(parts.filter(p => p.bold).map(p => p.text), ["reset", "tomorrow"]);
  assert.deepEqual(quoteParts("Lands by 4pm PST").filter(p => p.bold).map(p => p.text), ["by 4pm PST"]);
});

test("ignore completed, expired and unrelated records", () => {
  const posts = primarySchedules({ ...feed, events: [
    { ...event, status: "confirmed" },
    { ...event, presentation: { ...event.presentation, expired: true } },
    { ...event, posts: [{ ...event.posts[0], author: "other" }] },
    { ...event, schedule: { ...event.schedule, through: new Date(now).toISOString() } },
    { ...event, type: "reset_credit" },
  ] }, now).posts;
  assert.equal(posts.length, 1);
  assert.equal(posts[0]?.banked, true);
  assert.ok(posts[0]?.inferred);
  assert.match(scheduleText(posts[0]!, beijingTime, true), /^最晚/);
  assert.deepEqual(backupSchedules({ data: { scheduled_reset: null, active_watch: scheduled } }, now), []);
  assert.deepEqual(backupSchedules(fallback, now + 3600_000), []);
  assert.throws(() => primarySchedules({ ...feed, monitor: { status: "stale" } }, now));
});

test("a model forecast is not a scheduled time", () => {
  const result = primarySchedules({ ...feed, events: [{ ...event, schedule: null, estimate: { basis: "model", through: future } }] }, now);
  assert.equal(result.posts[0]?.precision, "unknown");
  assert.equal(scheduleText(result.posts[0]!, beijingTime, true), "时间未定");
});

test("revision caching, failover, recovery, notification deduplication and retirement", async t => {
  const dir = await mkdtemp(join(tmpdir(), "pace-test-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const sent: string[] = [];
  const calls: string[] = [];
  async function run(revision: string, events: unknown[], down = false, backup = false) {
    const monitor = watchTibo({
      async send(input) {
        sent.push(String(input.data?.postId));
        return { status: "sent", notificationId: "test" };
      },
    }, dir, async url => {
      calls.push(url);
      if (backup && url.includes("codex-resets.com")) return fallback;
      if (down) throw Error("offline");
      return url.endsWith("/status") ? { ...status, revision } : { ...feed, revision, events };
    });
    await monitor.ready;
    monitor.stop();
    return monitor.snapshot();
  }
  assert.equal((await run("a", [])).post, null);
  assert.equal(calls.length, 2);
  await run("a", []);
  assert.equal(calls.length, 3);
  assert.equal((await run("a", [], true, true)).post?.source, "Codex Resets");
  assert.deepEqual(sent, [id]);
  assert.equal((await run("b", [event])).post?.source, "AIHOT");
  assert.deepEqual(sent, [id]);
  const offline = await run("b", [], true);
  assert.equal(offline.offline, true);
  assert.equal(offline.post?.id, id);
  await run("c", [event, { ...event, id: "b", posts: [{ ...event.posts[0], id: nextId, url: postUrl(nextId) }] }]);
  await run("c", []);
  assert.deepEqual(sent, [id, nextId]);
  assert.equal((await run("d", [])).post, null);
});

test("opening the bell persists across reloads and leaves the next event unread", async t => {
  const dir = await mkdtemp(join(tmpdir(), "pace-open-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  for (const [revision, opened] of [["a", false], ["a", true], ["backup", true], ["b", false]] as const) {
    const monitor = watchTibo({ async send() {
      return { status: "sent", notificationId: "test" };
    } }, dir, async url => {
      if (revision === "backup") return url.includes("codex-resets.com") ? fallback : {};
      return { ...feed, events: [{ ...event, id: revision }], revision };
    });
    await monitor.ready;
    monitor.stop();
    assert.equal(monitor.snapshot().post?.eventId, revision === "backup" ? id : revision);
    assert.equal(monitor.snapshot().opened, opened);
    if (revision === "a") {
      monitor.markRead("b");
      monitor.markRead("a");
      assert.equal(monitor.snapshot().opened, true);
    }
  }
});

test("first load silent, separate events for the same tweet", async t => {
  const dir = await mkdtemp(join(tmpdir(), "pace-test-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const sent: string[] = [];
  for (const revision of ["1", "2", "3"]) {
    const events = revision === "1" ? [event] : [event, { ...event, id: "b" }];
    const monitor = watchTibo({ async send(input) {
      sent.push(String(input.key));
      return { status: "sent", notificationId: "test" };
    } }, dir, async () => ({ ...feed, events, revision }));
    await monitor.ready;
    monitor.stop();
  }
  assert.deepEqual(sent, ["AIHOT:b"]);
});
