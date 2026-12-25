/**
 * What a piece of Lean source may contain before it reaches the compiler.
 * Lean can run arbitrary programs while it compiles (`#eval`, `elab`, `initialize`), so this is a
 * first line of defence and not a sandbox: see README, "Running the checker safely".
 */

const BLANK = /[^\n]/g;

/**
 * Replaces comments, and unless `keepStrings` also string contents, with spaces.
 * Length and line breaks stay the same, so an index here is an index in the source.
 * Follows Lean's rules: block comments nest, and a comment marker inside a string is text.
 */
export function mask(source: string, keepStrings = false): string {
  let out = "";
  let i = 0;
  const take = (end: number, blank: boolean) => {
    const text = source.slice(i, end);
    out += blank ? text.replace(BLANK, " ") : text;
    i = end;
  };
  while (i < source.length) {
    if (source.startsWith("--", i)) {
      const end = source.indexOf("\n", i);
      take(end < 0 ? source.length : end, true);
    } else if (source.startsWith("/-", i)) {
      let depth = 1;
      let j = i + 2;
      while (j < source.length && depth > 0) {
        if (source.startsWith("/-", j)) {
          depth++;
          j += 2;
        } else if (source.startsWith("-/", j)) {
          depth--;
          j += 2;
        } else j++;
      }
      take(j, true);
    } else {
      const raw = /^r(#*)"/.exec(source.slice(i, i + 64));
      const before = source[i - 1] ?? "";
      if (raw && !/[\p{L}\p{N}_'!?.]/u.test(before)) {
        const close = source.indexOf(`"${raw[1]}`, i + raw[0].length);
        take(close < 0 ? source.length : close + 1 + (raw[1] ?? "").length, !keepStrings);
      } else if (source[i] === '"') {
        let j = i + 1;
        while (j < source.length && source[j] !== '"') j += source[j] === "\\" ? 2 : 1;
        take(Math.min(j + 1, source.length), !keepStrings);
      } else if (source.startsWith("'\"'", i)) take(i + 3, !keepStrings);
      else if (source.startsWith("'\\\"'", i)) take(i + 4, !keepStrings);
      else take(i + 1, false);
    }
  }
  return out;
}

type Rule = readonly [pattern: RegExp, label: string];

/** Runs code, reads files or changes the parser while Lean compiles. Never allowed, also in scratch work. */
const RUNS_CODE: readonly Rule[] = [
  [/#(?:eval|exit|reduce|guard|html|widget|leansearch|loogle|moogle|search|unfold|test|help)/, "# command"],
  [/(?:^|\bin)\s*#(?!check\b)[a-z]/m, "# command"],
  [/\b(?:macro|macro_rules|syntax|declare_syntax_cat|elab|elab_rules|notation|notation3|infix|infixl|infixr)\b/, "syntax extension"],
  [/^\s*(?:local\s+|scoped\s+)?(?:prefix|postfix)\b/m, "syntax extension"],
  [/\b(?:run_cmd|run_elab|run_meta|run_tac|by_elab|eval_expr|eval%)/, "code run at compile time"],
  [/\b(?:builtin_)?(?:initialize|dsimproc|simproc|dsimproc_decl|simproc_decl)\b/, "code run at compile time"],
  [/\binclude_str\b|\bload_dynlib\b/, "file access"],
  [/\b(?:unsafe|implemented_by|extern|export|csimp)\b/, "unsafe or native code"],
  [/@\[[^\]]*\b(?:builtin_)?init\b/, "code run at compile time"],
];

/** Would let a wrong proof pass, or change what the statement means. */
const CHEATS: readonly Rule[] = [
  [/\bsorry\b/, "sorry"],
  [/\badmit\b/, "admit"],
  [/\baxiom\b/, "axiom declaration"],
  [/\bnative_decide\b/, "native_decide"],
  [/\bpartial\b/, "partial"],
  [/\b(?:instance|attribute)\b/, "instance or attribute"],
  [/@\[(?!\s*(?:simp|reducible)\s*\])/, "attribute"],
  [/\bset_option\b(?!\s+(?:maxHeartbeats|maxRecDepth)\b)/, "set_option"],
  [/__reference_statement/, "reserved name"],
];

const hits = (source: string, rules: readonly Rule[]) => {
  const code = mask(source);
  return [...new Set(rules.filter(([pattern]) => pattern.test(code)).map(([, label]) => label))];
};

/** Reasons a submission is refused before Lean sees it. */
export const lint = (source: string): string[] => hits(source, [...CHEATS, ...RUNS_CODE]);

/** Reasons a scratch snippet is refused. `sorry` is fine there; running code is not. */
export const lintScratch = (source: string): string[] => hits(source, RUNS_CODE);

/** Drops import lines but keeps the line count, so diagnostics stay at the right line. */
export function removeImports(source: string): string {
  return source
    .split("\n")
    .map((line) => (/^\s*import\s/.test(line) ? "" : line))
    .join("\n");
}

/**
 * The index in `source` just after `prefix`, ignoring white space and comments in both,
 * or undefined when `source` does not start with it.
 */
export function endOfPrefix(source: string, prefix: string): number | undefined {
  const text = mask(source, true);
  let i = 0;
  for (const char of mask(prefix, true).replace(/\s+/g, "")) {
    while (i < text.length && /\s/.test(text[i] as string)) i++;
    if (text[i] !== char) return undefined;
    i++;
  }
  return i;
}
