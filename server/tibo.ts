import type { PluginServerContext } from "@getpaseo/plugin/server";
import { existsSync, mkdirSync, renameSync, writeFileSync } from "node:fs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import { beijingTime, resetPostSchema, scheduleText, type ResetPost } from "../shared/tibo.ts";
import { backupSchedules, primarySchedules } from "./schedules.ts";

const base = "https://aihot.news/api/v1/codex-resets";
const backup = "https://codex-resets.com/api/v1/status";
const directory = join(homedir(), ".paseo", "plugin-data", "usage-pace");
const interval = 600_000;
const statusSchema = z.object({ schemaVersion: z.literal(1), product: z.literal("codex"), revision: z.string().min(1) });
const cacheSchema = z.object({
  revision: z.string().nullable(),
  posts: z.array(resetPostSchema),
  seen: z.array(z.string()),
});

async function request(url: string, signal: AbortSignal, direct: boolean): Promise<unknown> {
  if (!direct && process.platform !== "win32") {
    const response = await fetch(url, { signal, redirect: "error", headers: { "Accept-Encoding": "gzip" } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  }
  const { stdout } = await promisify(execFile)("curl", [
    "-q", "--compressed", "--fail", "--silent", "--show-error",
    ...(direct ? ["--noproxy", "aihot.news,codex-resets.com"] : []),
    "--max-time", "14", url,
  ], { signal, maxBuffer: 2 * 1024 * 1024, windowsHide: true });
  return JSON.parse(stdout);
}

function active(posts: ResetPost[], now: number) {
  return posts.filter(p => p.until > now).sort((a, b) =>
    Number(!!a.completed) - Number(!!b.completed) ||
    Number(a.precision === "unknown") - Number(b.precision === "unknown") || a.until - b.until);
}

// A tweet may announce several resets. Match by tweet and timing only across providers.
function identities(post: ResetPost) {
  const token = ":" + post.id + ":" + post.banked + ":" + post.until;
  return {
    key: post.source + ":" + post.eventId,
    alias: post.source + token,
    other: (post.source === "AIHOT" ? "Codex Resets" : "AIHOT") + token,
  };
}

export function watchTibo(notifications: PluginServerContext["notifications"], dir = directory, get = request) {
  const file = join(dir, "schedules.json");
  const readPath = join(dir, "opened.json");
  // Notification delivery is independent of opening the bell.
  let opened: string[] = [];
  const direct = existsSync(join(dir, "tibo-direct"));
  const controller = new AbortController();
  const { signal } = controller;
  let timer: ReturnType<typeof setTimeout>;
  let cache: z.infer<typeof cacheSchema> | undefined;
  let offline = true;

  async function load(url: string) {
    const attempt = new AbortController();
    const cancel = () => attempt.abort();
    signal.addEventListener("abort", cancel, { once: true });
    const timeout = setTimeout(cancel, 16_000);
    try {
      return await get(url, attempt.signal, direct);
    } finally {
      clearTimeout(timeout);
      signal.removeEventListener("abort", cancel);
    }
  }

  async function readSchedules() {
    try {
      const status = statusSchema.parse(await load(base + "/status"));
      // Refresh pre-quote caches once without losing the notification history.
      if (cache && status.revision === cache.revision && cache.posts.every(p => p.quote !== undefined)) return cache;
      return primarySchedules(await load(base + "/recent"), Date.now());
    } catch (error) {
      if (signal.aborted) throw error;
      console.warn("AIHOT unavailable, checking Codex Resets", String(error).slice(0, 240));
      const posts = backupSchedules(await load(backup), Date.now());
      // An empty backup cannot retract an unexpired announcement from the primary.
      if (!posts.length && cache?.posts.some(p => p.source === "AIHOT" && p.until > Date.now())) throw error;
      return { revision: null, posts };
    }
  }

  async function poll() {
    try {
      const { revision, posts } = await readSchedules();
      if (signal.aborted) return;
      const seen = new Set(cache?.seen);
      const silent = !cache || existsSync(join(dir, "sidebar-only"));
      for (const post of active(posts, Date.now())) {
        const { key, alias, other } = identities(post);
        if (!post.completed && !silent && !seen.has(key) && !seen.has(other)) {
          const result = await notifications.send({
            title: post.banked ? "Tibo · 重置卡发放预告" : "Tibo · 额度重置预告",
            body: (post.precision === "unknown" ? "" : "北京时间 · ") +
              scheduleText(post, beijingTime, true) + (post.inferred ? "（推算）" : "") + " · 查看原帖",
            key, data: { postId: post.id },
          }).catch(error => { console.warn("Reset notification failed", String(error)); return null; });
          if (!result || result.status === "rate_limited") continue;
        }
        seen.add(key);
        seen.add(alias);
      }
      const next = { revision, posts, seen: [...seen].slice(-256) };
      const changed = JSON.stringify(next) !== JSON.stringify(cache);
      cache = next;
      offline = false;
      if (changed) {
        await mkdir(dir, { recursive: true });
        const temp = `${file}.${process.pid}.tmp`;
        await writeFile(temp, JSON.stringify(next));
        await rename(temp, file);
        console.log("Reset schedule:", revision ? "AIHOT" : "Codex Resets", posts.length, "active");
      }
    } catch (error) {
      if (!signal.aborted) console.warn("Reset monitor:", String(error).slice(0, 240));
      offline = true;
    } finally {
      if (!signal.aborted) timer = setTimeout(poll, interval);
    }
  }

  const ready = readFile(readPath, "utf8")
    .then(raw => { opened = z.array(z.string()).parse(JSON.parse(raw)); })
    .catch(() => { /* No previous reads. */ })
    .then(() => readFile(file, "utf8"))
    .then(raw => { cache = cacheSchema.parse(JSON.parse(raw)); })
    .catch(() => { /* Missing or outdated cache. */ })
    .then(() => { if (!signal.aborted) return poll(); });

  return {
    ready,
    snapshot() {
      const post = active(cache?.posts ?? [], Date.now())[0] ?? null;
      if (!post) return { post, offline, opened: false };
      const { key, other } = identities(post);
      return { post, offline, opened: opened.includes(key) || opened.includes(other) };
    },
    markRead(eventId: string) {
      const post = cache?.posts.find(p => p.eventId === eventId);
      if (!post) return;
      const { key, alias } = identities(post);
      if (opened.includes(key)) return;
      const next = [...opened.slice(-126), key, alias];
      mkdirSync(dir, { recursive: true });
      const temp = `${readPath}.${process.pid}.tmp`;
      writeFileSync(temp, JSON.stringify(next));
      renameSync(temp, readPath);
      opened = next;
    },
    stop() { controller.abort(); clearTimeout(timer); },
  };
}
