import type { CheckRequest, Diagnostic, Verdict, Verifier } from "@mathsui/core";
import type { LeanRepl, ReplMessage } from "./repl.js";
import { endOfPrefix, lint, removeImports } from "./source-policy.js";

export const ALLOWED_AXIOMS = ["propext", "Classical.choice", "Quot.sound"];
const REFERENCE = "MathsUI.__reference_statement";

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

function toDiagnostic(m: ReplMessage, lineOffset = 0): Diagnostic {
  return {
    severity: m.severity,
    message: m.data,
    line: m.pos.line + lineOffset,
    column: m.pos.column,
    ...(m.endPos ? { endLine: m.endPos.line + lineOffset, endColumn: m.endPos.column } : {}),
  };
}

/** Reads one audit line. Pass only messages of the verifier's own commands: a submission can print too. */
function parseAudit(messages: ReplMessage[], tag: string): string[] | undefined {
  const line = messages.find((m) => m.severity === "info" && m.data.startsWith(`${tag} `));
  if (!line) return undefined;
  try {
    return JSON.parse(line.data.slice(tag.length + 1)) as string[];
  } catch {
    return undefined;
  }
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
    const preludeEnd = endOfPrefix(body, statement.prelude);
    if (preludeEnd === undefined) {
      return verdict("rejected", "The definitions before the theorem were changed; they must match the statement file exactly.");
    }

    // The reference statement is read right after our own copy of the prelude, before any line of the
    // submission, so nothing the submission opens or defines can change what the statement means.
    const head = [statement.prelude, `theorem ${REFERENCE} ${statement.signature} := by sorry`, ""].join("\n");
    const lineStart = body.lastIndexOf("\n", preludeEnd - 1) + 1;
    const proof = " ".repeat(preludeEnd - lineStart) + body.slice(preludeEnd);
    const appendix = [
      `example : type_of% @_root_.${REFERENCE} := @_root_.${request.theoremName}`,
      `#audit _root_.${request.theoremName}`,
    ].join("\n");
    const headLines = head.split("\n").length - 1;
    const proofLines = proof.split("\n").length;
    const sourceOffset = body.slice(0, lineStart).split("\n").length - 1 - headLines;

    let messages: ReplMessage[];
    try {
      const response = await this.repl.run(`${head}${proof}\n${appendix}`);
      if (response.message && !response.messages) return verdict("fault", `Lean REPL: ${response.message}`);
      messages = response.messages ?? [];
    } catch (error) {
      return verdict("fault", error instanceof Error ? error.message : String(error));
    }

    const inHead = messages.filter((m) => m.pos.line <= headLines);
    const inProof = messages.filter((m) => m.pos.line > headLines && m.pos.line <= headLines + proofLines);
    const inAppendix = messages.filter((m) => m.pos.line > headLines + proofLines);
    const headErrors = inHead.filter((m) => m.severity === "error");
    if (headErrors.length) return verdict("fault", `The statement file does not compile: ${headErrors[0]?.data}`);
    const diagnostics = inProof.filter((m) => m.severity !== "info").map((m) => toDiagnostic(m, sourceOffset));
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

    const axioms = parseAudit(inAppendix, "AUDIT_AXIOMS");
    const constants = parseAudit(inAppendix, "AUDIT_CONSTANTS");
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
