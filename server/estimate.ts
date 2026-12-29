// Historical baseline for the December replay. Not used by the live monitor.

const hour = 3_600_000;
const pacific = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Los_Angeles", hourCycle: "h23", hour: "2-digit",
});

function offsetHours(zone: string, at: number) {
  if (zone === "pst") return -8;
  if (zone === "pdt") return -7;
  if (zone !== "pt") return 0;
  return (Number(pacific.format(at)) - new Date(at).getUTCHours() + 24) % 24 - 24;
}

// Interpret relative days in the announcement's zone, never the daemon's zone.
export function estimateReset(text: string, posted: number): { at: number; deadline: boolean } | null {
  const s = text.toLowerCase().replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ");
  if (!/\bresets?\b|\bresetting\b/.test(s) ||
      /\b(no|not|never|cancelled|canceled|might|maybe|yesterday|bank|expires?|if)\b|\?/.test(s)) return null;
  const relative = s.match(/\b(?:resets?|resetting|lands?|landing)\s+(in|within)\s+(\d{1,3})\s*(hours?|hrs?|h|minutes?|mins?|m)\b/);
  const clocks = [...s.matchAll(/\b(?:(by|before|at|around)\s+)?(1[0-2]|[1-9])(?::([0-5]\d))?\s*(am|pm)\s*(pst|pdt|pt|utc|gmt)\b/g)];
  if (relative && !clocks.length) {
    const delay = Number(relative[2]) * (relative[3]!.startsWith("h") ? hour : 60_000);
    return delay > 0 && delay <= 48 * hour ? { at: posted + delay, deadline: relative[1] === "within" } : null;
  }
  if (relative || clocks.length !== 1 || /\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|next week|after)\b/.test(s)) return null;
  const [, qualifier, h, m, period, zone] = clocks[0]!;
  const tomorrow = /\btomorrow\b/.test(s);
  if (tomorrow && /\btoday\b/.test(s)) return null;
  if (!tomorrow && !/\btoday\b/.test(s) && !/\b(?:reset|lands?|landing)\s+(?:by|before|at|around)\b/.test(s)) return null;
  const localDay = new Date(posted + offsetHours(zone!, posted) * hour);
  localDay.setUTCDate(localDay.getUTCDate() + Number(tomorrow));
  const wall = localDay.setUTCHours(Number(h) % 12 + (period === "pm" ? 12 : 0), Number(m ?? 0), 0, 0);
  const at = wall - offsetHours(zone!, wall + 8 * hour) * hour;
  if (at <= posted || at + offsetHours(zone!, at) * hour !== wall) return null;
  return { at, deadline: qualifier === "by" || qualifier === "before" };
}
