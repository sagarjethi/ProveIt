import type { CheckRequest, Diagnostic, Verdict, Verifier } from "@mathsui/core";
import type { LeanRepl, ReplMessage } from "./repl.js";

export const ALLOWED_AXIOMS = ["propext", "Classical.choice", "Quot.sound"];
const REFERENCE = "MathsUI.__reference_statement";

/** Tokens that could cheat the checker or change what the statement means. */
const FORBIDDEN: Array<[RegExp, string]> = [
  [/\bsorry\b/, "sorry"],
  [/\badmit\b/, "admit"],
  [/^\s*axiom\b/m, "axiom declaration"],
  [/\bnative_decide\b/, "native_decide"],
  [/\bunsafe\b/, "unsafe"],
  [/\bpartial\b/, "partial"],
  [/\bimplemented_by\b/, "implemented_by"],
  [/\bextern\b/, "extern"],
  [/^\s*(macro|syntax|elab|macro_rules|elab_rules|notation|infix|infixl|infixr|prefix|postfix)\b/m, "syntax extension"],
  [/^\s*(local\s+|scoped\s+)?(instance|attribute)\b/m, "instance or attribute"],
  [/^\s*#(?!check\b)/m, "# command"],
  [/^\s*set_option\b(?!\s+maxHeartbeats\b|\s+maxRecDepth\b)/m, "set_option"],
  [/^\s*run_cmd\b/m, "run_cmd"],
  [/__reference_statement/, "reserved name"],
];

function stripComments(source: string): string {
  return source.replace(/\/-[\s\S]*?-\//g, " ").replace(/--.*$/gm, "");
}

export function lint(source: string): string[] {
  const code = stripComments(source);
  return FORBIDDEN.filter(([pattern]) => pattern.test(code)).map(([, label]) => label);
}

export interface SplitStatement {
  /** Everything before the theorem (imports removed), for example helper definitions. */
  prelude: string;
  name: string;
  /** Binders and type: the text between the theorem name and `:=`. */
  signature: string;
}

/** Parses the pack's statement file: a prelude, then `theorem <name> <signature> := by sorry`. */
export function splitStatement(statement: string, theoremName: string): SplitStatement {
  const escaped = theoremName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`(?:^|\\n)theorem\\s+${escaped}(\\s[\\s\\S]*?):=\\s*by\\s+sorry\\s*$`).exec(statement.trimEnd());
  if (!match || match[1] === undefined) throw new Error(`Statement file does not end with 'theorem ${theoremName} ... := by sorry'`);
  const before = statement.slice(0, match.index);
  return { prelude: removeImports(before).trim(), name: theoremName, signature: match[1].trim() };
}

function removeImports(source: string): string {
  return source
    .split("\n")
    .map((line) => (/^\s*import\s/.test(line) ? "" : line))
    .join("\n");
}

const normalise = (text: string) => stripComments(text).replace(/\s+/g, " ").trim();

function toDiagnostic(m: ReplMessage): Diagnostic {
  return {
    severity: m.severity,
    message: m.data,
    line: m.pos.line,
    column: m.pos.column,
    ...(m.endPos ? { endLine: m.endPos.line, endColumn: m.endPos.column } : {}),
  };
}

function parseAudit(messages: ReplMessage[], tag: string): string[] | undefined {
  for (const m of messages) {
    const index = m.data.indexOf(`${tag} `);
    if (index >= 0) return JSON.parse(m.data.slice(index + tag.length + 1)) as string[];
  }
  return undefined;
}

export class LeanVerifier implements Verifier {
  readonly id = "lean";
  readonly trust = "kernel-checked" as const;

  constructor(private readonly repl: LeanRepl) {}

  async check(request: CheckRequest): Promise<Verdict> {
    const started = Date.now();
    const verdict = (status: Verdict["status"], summary: string, extra: Partial<Verdict> = {}): Verdict => ({
      status,
      trust: this.trust,
      diagnostics: [],
      axioms: [],
      usedBannedConstants: [],
      durationMs: Date.now() - started,
      summary,
      ...extra,
    });

    const imports = request.source.split("\n").filter((line) => /^\s*import\s/.test(line)).map((l) => l.trim());
    const badImports = imports.filter((line) => line !== "import Mathlib");
    if (badImports.length) return verdict("rejected", `Only 'import Mathlib' is allowed, found: ${badImports.join(", ")}`);
    const lintHits = lint(request.source);
    if (lintHits.length) return verdict("rejected", `Forbidden in submissions: ${lintHits.join(", ")}`);

    let statement: SplitStatement;
    try {
      statement = splitStatement(request.statement, request.theoremName);
    } catch (error) {
      return verdict("fault", error instanceof Error ? error.message : String(error));
    }
    const body = removeImports(request.source);
    if (!normalise(body).startsWith(normalise(statement.prelude))) {
      return verdict("rejected", "The definitions before the theorem were changed; they must match the statement file exactly.");
    }

    const bodyLines = body.split("\n").length;
    const appendix = [
      "",
      `theorem ${REFERENCE} ${statement.signature} := by sorry`,
      `example : type_of% @${REFERENCE} := @${request.theoremName}`,
      `#audit ${request.theoremName}`,
    ].join("\n");

    let messages: ReplMessage[];
    try {
      const response = await this.repl.run(`${body}\n${appendix}`);
      if (response.message && !response.messages) return verdict("fault", `Lean REPL: ${response.message}`);
      messages = response.messages ?? [];
    } catch (error) {
      return verdict("fault", error instanceof Error ? error.message : String(error));
    }

    const inBody = messages.filter((m) => m.pos.line <= bodyLines);
    const inAppendix = messages.filter((m) => m.pos.line > bodyLines);
    const diagnostics = inBody.filter((m) => m.severity !== "info").map(toDiagnostic);
    const errors = diagnostics.filter((d) => d.severity === "error");
    if (errors.length) return verdict("rejected", `Lean found ${errors.length} error(s).`, { diagnostics });

    const appendixErrors = inAppendix.filter((m) => m.severity === "error");
    if (appendixErrors.length) {
      const unknown = appendixErrors.some((m) => /unknown (identifier|constant)/.test(m.data));
      return verdict(
        "rejected",
        unknown
          ? `The theorem ${request.theoremName} is missing from the submission.`
          : "The proved theorem does not have exactly the statement's type.",
        { diagnostics: appendixErrors.map((m) => ({ ...toDiagnostic(m), line: undefined as never })) },
      );
    }

    const axioms = parseAudit(messages, "AUDIT_AXIOMS");
    const constants = parseAudit(messages, "AUDIT_CONSTANTS");
    if (!axioms || !constants) return verdict("fault", "Audit output missing.", { diagnostics });
    const badAxioms = axioms.filter((a) => !ALLOWED_AXIOMS.includes(a));
    if (badAxioms.length) {
      return verdict("rejected", `Uses disallowed axioms: ${badAxioms.join(", ")}`, { diagnostics, axioms });
    }
    const banned = new Set(request.bannedConstants);
    const usedBanned = constants.filter((c) => banned.has(c));
    if (usedBanned.length) {
      return verdict("shortcut", `Correct, but uses banned lemma(s): ${usedBanned.join(", ")}`, {
        diagnostics,
        axioms,
        usedBannedConstants: usedBanned,
      });
    }
    return verdict("accepted", "Accepted by the Lean kernel.", { diagnostics, axioms });
  }
}
