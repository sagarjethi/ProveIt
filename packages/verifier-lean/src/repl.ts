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
  /** What every check starts from. Defaults to Mathlib and the audit command, which it must include. */
  header?: string;
  /** The program to run, for tests. Defaults to `lake exe repl`. */
  command?: readonly [string, ...string[]];
}

/** The only variables Lean gets. Submitted code runs in this process, so API keys must never reach it. */
const PASSED_ON = ["HOME", "ELAN_HOME", "ELAN_TOOLCHAIN", "LANG", "LC_ALL", "TMPDIR"];

function leanEnvironment(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { PATH: `${join(homedir(), ".elan", "bin")}:${process.env["PATH"] ?? ""}` };
  for (const name of PASSED_ON) {
    const value = process.env[name];
    if (value !== undefined) env[name] = value;
  }
  return env;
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
    this.headerEnv ??= this.send({ cmd: this.options.header ?? "import Mathlib\nimport MathsUI.Audit" }, 600_000).then((r) => {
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
    const proc = this.proc;
    if (!proc) return;
    this.lose(proc, new Error("Lean REPL closed"));
    // `lake` starts the REPL as a child of its own, so the whole process group has to go.
    try {
      if (proc.pid !== undefined) process.kill(-proc.pid, "SIGKILL");
    } catch {
      proc.kill("SIGKILL");
    }
  }

  /** Forgets a process that is gone, and only that one: a new process may already have taken its place. */
  private lose(proc: ChildProcessWithoutNullStreams, error: Error): void {
    if (this.proc !== proc) return;
    this.proc = undefined;
    this.headerEnv = undefined;
    const pending = this.pending;
    this.pending = undefined;
    pending?.reject(error);
  }

  private exchange(command: Record<string, unknown>, timeoutMs: number): Promise<ReplResponse> {
    return new Promise<ReplResponse>((resolve, reject) => {
      const proc = this.ensureProcess();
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
    const [program, ...args] = this.options.command ?? ["lake", "exe", "repl"];
    const proc = spawn(program, args, { cwd: this.options.projectDir, env: leanEnvironment(), detached: true });
    this.buffer = "";
    proc.stdout.setEncoding("utf8");
    proc.stdout.on("data", (chunk: string) => {
      if (this.proc === proc) this.onData(chunk);
    });
    proc.stderr.on("data", () => {});
    // A write to a process that just died fails here; its exit is what reports the reason.
    proc.stdin.on("error", () => {});
    proc.on("error", (error) => this.lose(proc, new Error(`Cannot start Lean (is elan installed?): ${error.message}`)));
    proc.on("exit", (code) => this.lose(proc, new Error(`Lean REPL exited with code ${code}`)));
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
