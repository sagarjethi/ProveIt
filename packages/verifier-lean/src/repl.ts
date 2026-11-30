import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";

export interface ReplPos {
  line: number;
  column: number;
}

export interface ReplMessage {
  severity: "error" | "warning" | "info";
  pos: ReplPos;
  endPos?: ReplPos | null;
  data: string;
}

export interface ReplTactic {
  tactic: string;
  goals: string;
  pos: ReplPos;
  endPos: ReplPos;
  proofState?: number;
}

export interface ReplResponse {
  env?: number;
  messages?: ReplMessage[];
  tactics?: ReplTactic[];
  sorries?: unknown[];
  message?: string;
}

export interface ReplOptions {
  /** The Lake project directory (contains lakefile.toml). */
  projectDir: string;
  /** Milliseconds before a command is abandoned and the process restarted. */
  timeoutMs?: number;
}

/**
 * One long-lived Lean REPL process. Commands are serialised (the REPL is single-threaded).
 * The Mathlib header is imported once and its environment reused by every check.
 */
export class LeanRepl {
  private proc: ChildProcessWithoutNullStreams | undefined;
  private buffer = "";
  private pending: { resolve: (r: ReplResponse) => void; reject: (e: Error) => void } | undefined;
  private queue: Promise<unknown> = Promise.resolve();
  private headerEnv: Promise<number> | undefined;

  constructor(private readonly options: ReplOptions) {}

  /** Environment with `import Mathlib` and the audit commands loaded. */
  header(): Promise<number> {
    this.headerEnv ??= this.send({ cmd: "import Mathlib\nimport MathsUI.Audit" }, 600_000).then((r) => {
      const errors = (r.messages ?? []).filter((m) => m.severity === "error");
      if (r.env === undefined || errors.length) {
        this.headerEnv = undefined;
        throw new Error(`Lean header failed: ${errors.map((e) => e.data).join("; ") || r.message || "no env"}`);
      }
      return r.env;
    });
    return this.headerEnv;
  }

  /** Runs `code` in the header environment. */
  async run(code: string, opts: { allTactics?: boolean; timeoutMs?: number } = {}): Promise<ReplResponse> {
    const env = await this.header();
    return this.send({ cmd: code, env, ...(opts.allTactics ? { allTactics: true } : {}) }, opts.timeoutMs);
  }

  send(command: Record<string, unknown>, timeoutMs = this.options.timeoutMs ?? 120_000): Promise<ReplResponse> {
    const job = this.queue.then(() => this.exchange(command, timeoutMs));
    this.queue = job.catch(() => undefined);
    return job;
  }

  async close(): Promise<void> {
    this.proc?.kill();
    this.proc = undefined;
    this.headerEnv = undefined;
  }

  private exchange(command: Record<string, unknown>, timeoutMs: number): Promise<ReplResponse> {
    const proc = this.ensureProcess();
    return new Promise<ReplResponse>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending = undefined;
        void this.close();
        reject(new Error(`Lean REPL timed out after ${timeoutMs} ms`));
      }, timeoutMs);
      this.pending = {
        resolve: (r) => {
          clearTimeout(timer);
          resolve(r);
        },
        reject: (e) => {
          clearTimeout(timer);
          reject(e);
        },
      };
      proc.stdin.write(`${JSON.stringify(command)}\n\n`);
    });
  }

  private ensureProcess(): ChildProcessWithoutNullStreams {
    if (this.proc && this.proc.exitCode === null) return this.proc;
    const path = `${join(homedir(), ".elan", "bin")}:${process.env["PATH"] ?? ""}`;
    const proc = spawn("lake", ["exe", "repl"], { cwd: this.options.projectDir, env: { ...process.env, PATH: path } });
    this.buffer = "";
    proc.stdout.setEncoding("utf8");
    proc.stdout.on("data", (chunk: string) => this.onData(chunk));
    proc.stderr.on("data", () => {});
    proc.on("exit", (code) => {
      this.pending?.reject(new Error(`Lean REPL exited with code ${code}`));
      this.pending = undefined;
      this.headerEnv = undefined;
    });
    this.proc = proc;
    return proc;
  }

  private onData(chunk: string): void {
    this.buffer += chunk;
    let index: number;
    while ((index = this.buffer.indexOf("\n\n")) >= 0) {
      const block = this.buffer.slice(0, index).trim();
      this.buffer = this.buffer.slice(index + 2);
      if (!block) continue;
      const pending = this.pending;
      this.pending = undefined;
      try {
        pending?.resolve(JSON.parse(block) as ReplResponse);
      } catch {
        pending?.reject(new Error(`Unparseable REPL output: ${block.slice(0, 200)}`));
      }
    }
  }
}
