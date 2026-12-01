/**
 * Validates every data/challenges/*.json batch against the Challenge schema and checks ids are
 * unique across batches. Run: pnpm challenges:check
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ChallengeBatch } from "@mathsui/core";

const dir = new URL("../data/challenges", import.meta.url).pathname;
const files = readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
const owner = new Map<string, string>();
let errors = 0;
let total = 0;

for (const file of files) {
  const parsed = ChallengeBatch.safeParse(JSON.parse(readFileSync(join(dir, file), "utf8")));
  if (!parsed.success) {
    errors++;
    for (const issue of parsed.error.issues.slice(0, 20)) console.error(`${file}: ${issue.path.join(".")}: ${issue.message}`);
    continue;
  }
  for (const c of parsed.data.challenges) {
    total++;
    const prev = owner.get(c.id);
    if (prev) {
      errors++;
      console.error(`${file}: id ${c.id} already used in ${prev}`);
    }
    owner.set(c.id, file);
  }
  console.log(`${file}: ${parsed.data.challenges.length} challenges OK`);
}
console.log(`${total} challenges in ${files.length} batches, ${errors} error(s)`);
process.exit(errors ? 1 : 0);
