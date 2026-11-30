/**
 * Parser for `problems/<id>/narrative.md`. The format is documented in
 * `problems/README-narratives.md`. Parsing is strict: a malformed narrative throws,
 * so a broken pack is caught by tests rather than shown half-rendered.
 */

export interface NarrativeBeat {
  readonly id: string;
  /** One short sentence shown under the canvas. */
  readonly caption: string;
  /** Longer text for the reading column, one sentence per entry. */
  readonly body: readonly string[];
}

export interface Resource {
  readonly title: string;
  readonly url: string;
  /** One sentence on what the page is. */
  readonly note: string;
}

export interface Narrative {
  readonly title: string;
  readonly hook: readonly string[];
  readonly beats: readonly NarrativeBeat[];
  readonly claim: string;
  readonly assumptions: readonly string[];
  readonly breakIt: readonly string[];
  readonly honesty: readonly string[];
  readonly handoff: readonly string[];
  /** Further reading; empty when the narrative has no `resources` section. */
  readonly resources: readonly Resource[];
}

const REQUIRED = ["hook", "claim", "assumptions", "break-it", "honesty", "handoff"] as const;

export function parseNarrative(source: string): Narrative {
  let title: string | undefined;
  const sections = new Map<string, string[]>();
  const beatOrder: string[] = [];
  let current: string[] | undefined;

  for (const raw of source.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith("# ")) {
      if (title !== undefined) throw new Error("A narrative has exactly one `# title` line.");
      title = line.slice(2).trim();
      continue;
    }
    if (line.startsWith("## ")) {
      const name = line.slice(3).trim();
      if (sections.has(name)) throw new Error(`Duplicate section "${name}".`);
      if (name.startsWith("beat:")) beatOrder.push(name);
      current = [];
      sections.set(name, current);
      continue;
    }
    if (line === "") continue;
    if (!current) throw new Error(`Text before the first section: "${line}".`);
    current.push(line);
  }

  if (!title) throw new Error("Missing `# title` line.");
  const need = (name: string): string[] => {
    const lines = sections.get(name);
    if (!lines || lines.length === 0) throw new Error(`Missing or empty section "${name}".`);
    return lines;
  };
  for (const name of REQUIRED) need(name);
  if (beatOrder.length === 0) throw new Error("A narrative needs at least one beat.");

  const beats = beatOrder.map((name): NarrativeBeat => {
    const id = name.slice("beat:".length).trim();
    if (!/^[a-z][a-z0-9-]*$/.test(id)) throw new Error(`Bad beat id "${id}".`);
    const [caption, ...body] = need(name);
    return { id, caption: caption as string, body };
  });

  const claim = need("claim");
  if (claim.length !== 1) throw new Error("The claim must be exactly one sentence on one line.");

  const assumptions = need("assumptions").map((line) => {
    if (!line.startsWith("- ")) throw new Error(`Assumptions must be a bullet list, got "${line}".`);
    return line.slice(2).trim();
  });

  const resources = (sections.get("resources") ?? []).map((line): Resource => {
    const match = /^- \[(.+?)\]\((https:\/\/[^\s)]+(?:\([^\s)]*\))?[^\s)]*)\): (.+)$/.exec(line);
    if (!match) throw new Error(`Resources must look like "- [Title](https://...): note", got "${line}".`);
    return { title: match[1] as string, url: match[2] as string, note: match[3] as string };
  });

  return {
    title,
    hook: need("hook"),
    beats,
    claim: claim[0] as string,
    assumptions,
    breakIt: need("break-it"),
    honesty: need("honesty"),
    handoff: need("handoff"),
    resources,
  };
}
