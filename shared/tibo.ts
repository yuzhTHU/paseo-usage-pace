import { z } from "zod";

export const resetPostSchema = z.object({
  id: z.string().regex(/^\d{15,20}$/),
  eventId: z.string(),
  quote: z.string().max(1200).nullable().optional(),
  at: z.number().positive(),
  source: z.enum(["AIHOT", "Codex Resets"]),
  banked: z.boolean(),
  completed: z.boolean().optional(),
  inferred: z.boolean(),
  precision: z.enum(["deadline", "exact", "approximate", "window", "date", "unknown"]),
  start: z.number().nullable(),
  until: z.number().positive(),
});
export type ResetPost = z.infer<typeof resetPostSchema>;

export function postUrl(id: string) {
  return `https://x.com/thsottiaux/status/${id}`;
}

export function beijingTime(at: number) {
  return new Date(at + 8 * 3600_000).toISOString().slice(5, 16).replace("T", " ");
}

export function scheduleText(post: ResetPost, format: (at: number) => string, zh: boolean) {
  if (post.precision === "unknown") return zh ? "时间未定" : "Time unconfirmed";
  const end = format(post.until);
  if (post.precision === "deadline") return (zh ? "最晚 " : "By ") + end;
  if (post.precision === "approximate") return (zh ? "约 " : "Around ") + end;
  if ((post.precision === "window" || post.precision === "date") && post.start) {
    return format(post.start) + " – " + end;
  }
  return end;
}
