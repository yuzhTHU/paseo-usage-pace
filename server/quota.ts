import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { z } from "zod";
import type { ProviderUsage } from "../shared/contract";
import { estimate, learn, pairFor, type History } from "../shared/quota";

const path = join(homedir(), ".paseo", "plugin-data", "usage-pace", "quota.json");
const schema = z.record(z.string(), z.object({
  at: z.number(), end: z.number(), next: z.number(), week: z.number(), round: z.number(),
  samples: z.array(z.number().positive()).max(7),
}));

function load(): Record<string, History> {
  try { return schema.parse(JSON.parse(readFileSync(path, "utf8"))); }
  catch { return {}; }
}
const history = load();

export function annotate(providers: ProviderUsage[]) {
  let dirty = false;
  for (const p of providers) {
    for (const week of p.windows) {
      const round = pairFor(week, p.windows);
      if (!round) continue;
      const key = JSON.stringify([p.id, p.plan, week.id, round.id]);
      // A fallback reading can reuse the ratio but must never train it.
      const point = p.problem ? history[key] :
        learn(history[key], week, round, Date.parse(p.readingAt ?? "") || Date.now());
      if (!point) continue;
      if (history[key] !== point) {
        history[key] = point;
        dirty = true;
      }
      week.quota = estimate(point.samples);
    }
  }
  if (!dirty) return;
  try {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path + ".tmp", JSON.stringify(history), { mode: 0o600 });
    renameSync(path + ".tmp", path);
  } catch { /* Keep in-memory samples if the plugin directory is read-only. */ }
}
