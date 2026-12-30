import { z } from "zod";
import { postUrl, resetPostSchema, type ResetPost } from "../shared/tibo.ts";

const timestamp = z.string().transform(s => Date.parse(s)).pipe(z.number().positive());
const day = 86_400_000;
const recentSchema = z.object({
  schemaVersion: z.literal(1),
  revision: z.string().min(1),
  monitor: z.object({ status: z.literal("healthy") }),
  events: z.array(z.object({
    id: z.string().min(1), type: z.string(), status: z.string(),
    presentation: z.object({
      expired: z.boolean(), phase: z.string(), timeInferred: z.boolean().optional(),
    }),
    schedule: z.object({
      precision: resetPostSchema.shape.precision,
      from: timestamp.nullable(), through: timestamp,
    }).nullable(),
    posts: z.array(z.object({
      id: z.string(), stage: z.string(), author: z.string(), url: z.string(), publishedAt: timestamp,
      originalText: z.string().nullish(), fullOriginalText: z.string().nullish(),
    })),
  })),
});

export function primarySchedules(raw: unknown, now: number) {
  const { events, revision } = recentSchema.parse(raw);
  const posts: ResetPost[] = [];
  for (const event of events) {
    const { presentation, schedule, type } = event;
    const completed = type === "direct_reset" && !!schedule &&
      ["completed", "received"].includes(presentation.phase);
    if (presentation.expired || (!completed && (event.status !== "announced" ||
        ["completed", "received", "mostly"].includes(presentation.phase))) ||
        !["direct_reset", "reset_credit"].includes(type)) continue;
    const sources = event.posts.filter(p => p.author === "thsottiaux" &&
      /^\d{15,20}$/.test(p.id) && p.url === postUrl(p.id));
    const post = sources.find(p => p.stage === "预告" || p.stage === "发卡预告") ?? sources.at(-1);
    if (!post) continue;
    // Do not substitute a statistical model estimate for a source announcement.
    const until = schedule?.through ?? post.publishedAt + day;
    if (until <= now || post.publishedAt > now + 60_000) continue;
    posts.push({
      source: "AIHOT", eventId: event.id, id: post.id, at: post.publishedAt,
      completed,
      quote: excerpt(post.originalText?.trim() || post.fullOriginalText),
      banked: type === "reset_credit", inferred: presentation.timeInferred ?? false,
      precision: schedule?.precision ?? "unknown", start: schedule?.from ?? null, until,
    });
  }
  return { revision, posts };
}

function excerpt(text?: string | null) {
  const clean = text?.replace(/\s+/g, " ").trim();
  if (!clean) return null;
  if (clean.length <= 320) return clean;
  const match = clean.search(/\b(?:resets?|resetting|tomorrow|midnight|eod)\b/i);
  const start = match < 160 ? 0 : clean.lastIndexOf(" ", match - 90) + 1;
  return (start ? "…" : "") + clean.slice(start, start + 320) + (clean.length > start + 320 ? "…" : "");
}

const backupSchema = z.object({
  data: z.object({
    scheduled_reset: z.object({
      status: z.literal("scheduled"), reset_type: z.enum(["banked", "regular"]),
      id: z.string(), announced_at: timestamp, scheduled_for: timestamp.nullable(),
      text: z.string().nullish(),
      source: z.object({ type: z.string(), author: z.string().optional(), url: z.string().optional() }),
    }).nullable(),
  }),
});

export function backupSchedules(raw: unknown, now: number): ResetPost[] {
  const event = backupSchema.parse(raw).data.scheduled_reset;
  if (!event || event.source.type !== "x_post" || event.source.author !== "thsottiaux") return [];
  const id = event.source.url?.split("/").pop();
  const until = event.scheduled_for ?? event.announced_at + day;
  if (!id || !/^\d{15,20}$/.test(id) || event.source.url !== postUrl(id) ||
      until <= now || event.announced_at > now + 60_000) return [];
  return [{
    id, eventId: event.id, source: "Codex Resets", at: event.announced_at,
    quote: excerpt(event.text),
    banked: event.reset_type === "banked", inferred: false,
    precision: event.scheduled_for ? "approximate" : "unknown", start: null, until,
  }];
}
