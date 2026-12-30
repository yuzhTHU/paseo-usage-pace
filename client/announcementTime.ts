import { formatRemaining } from "../shared/pace.ts";
import type { ResetPost } from "../shared/tibo.ts";
import type { ProviderUsage } from "../shared/contract";

export function weeklyResetInWindow(post: ResetPost, provider: ProviderUsage, now: number) {
  if (post.banked || post.start == null || now >= post.until ||
      (post.precision !== "date" && post.precision !== "window")) return false;
  if (!/^(codex|openai)(:|$)/i.test(provider.id) && !/^codex\b/i.test(provider.name)) return false;
  const from = Math.max(post.start, post.at);
  // The weekly cycle remains identifiable after usage has resumed.
  return provider.windows.some(w => {
    if (w.durationSec !== 7 * 86400 || !w.resetsAt) return false;
    const started = Date.parse(w.resetsAt) - w.durationSec * 1000;
    return started >= from && started <= now;
  });
}

const pad = (n: number) => String(n).padStart(2, "0");

export function quoteParts(text: string) {
  const keywords = /\b(banked resets?|resets?|resetting|tomorrow|today|tonight|midnight|noon|eod|(?:next\s+)?(?:\d+|one|two|an?)\s*(?:hours?|minutes?|mins?|hrs?)|(?:by\s+|before\s+|at\s+)?\d{1,2}(?::\d{2})?\s*(?:am|pm)(?:\s+(?:pst|pdt|pt|utc|gmt))?)\b/gi;
  return text.split(keywords).map((part, index) => ({ text: part, bold: index % 2 === 1 }));
}

export function shortClock(at: number, now?: number) {
  const d = new Date(at);
  const clock = pad(d.getHours()) + ":" + pad(d.getMinutes());
  if (now != null && new Date(now).toDateString() === d.toDateString()) return clock;
  return pad(d.getMonth() + 1) + "." + pad(d.getDate()) + " " + clock;
}

export function zoneLabel(at: number, zh: boolean) {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (zh && zone === "Asia/Shanghai") return "北京时间";
  const minutes = -new Date(at).getTimezoneOffset();
  return "UTC" + (minutes < 0 ? "−" : "+") + pad(Math.floor(Math.abs(minutes) / 60)) + ":" + pad(Math.abs(minutes) % 60);
}

function durationUntil(at: number, now: number) {
  if (at - now < 60_000) return "<1m";
  return formatRemaining(new Date(at).toISOString(), now).replace(/ 0[hm]$/, "");
}

export function endpoint(at: number, now: number, zh: boolean) {
  const d = new Date(at);
  const day = new Date(now);
  const today = d.toDateString() === day.toDateString();
  day.setDate(day.getDate() + 1);
  const tomorrow = d.toDateString() === day.toDateString();
  const label = today ? (zh ? "今天" : "Today") : tomorrow ? (zh ? "明天" : "Tomorrow") :
    d.toLocaleDateString(zh ? "zh-CN" : "en", { weekday: "short" });
  const duration = durationUntil(at, now).replace(/^(\d+)d\b/, (_, days) => days + (days === "1" ? "day" : "days"));
  return {
    clock: shortClock(at, at),
    date: label + " " + pad(d.getMonth() + 1) + "." + pad(d.getDate()),
    countdown: at <= now ? (zh ? "已开始" : "Started") : zh ? duration + " 后" : "In " + duration,
  };
}

export function announcementTime(post: ResetPost, now: number, zh: boolean) {
  if (post.precision === "unknown") {
    return { relative: zh ? "时间未定" : "Time unconfirmed", interval: "", clock: "", zone: "" };
  }
  const range = post.precision === "window" || post.precision === "date";
  const before = range && post.start != null && post.start > now;
  const target = before ? post.start! : post.until;
  const duration = durationUntil(target, now);
  let relative = zh ? duration + " 后" : "In " + duration;
  if (range) {
    relative = zh ? duration + (before ? " 后开始" : " 后结束") : (before ? "Starts in " : "Ends in ") + duration;
  } else if (post.precision === "deadline") {
    relative = zh ? duration + " 内" : "Within " + duration;
  } else if (post.precision === "approximate") {
    relative = zh ? "约 " + duration + " 后" : "In about " + duration;
  }
  const interval = range && post.start != null
    ? shortClock(post.start) + " -- " + shortClock(post.until)
    : "";
  return { relative, interval, clock: interval ? "" : shortClock(target, now), zone: zoneLabel(target, zh) };
}
