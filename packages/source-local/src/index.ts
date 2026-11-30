import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { ProblemPack, type PackSummary, type ProblemSource, type SolvedProof } from "@mathsui/core";

/** Reads problem packs from `problems/<id>/` folders on disk. */
export class LocalPackSource implements ProblemSource {
  readonly id = "local";

  constructor(private readonly root: string) {}

  async list(): Promise<PackSummary[]> {
    const entries = await readdir(this.root, { withFileTypes: true });
    const ids = entries.filter((e) => e.isDirectory()).map((e) => e.name).sort();
    const packs = await Promise.all(ids.map((id) => this.get(id)));
    return packs
      .map((p) => ({ id: p.id, title: p.title, scienceHook: p.scienceHook, difficulty: p.difficulty, engine: p.level.engine }))
      .sort((a, b) => a.difficulty - b.difficulty);
  }

  async get(id: string): Promise<ProblemPack> {
    const raw = await readFile(join(this.dir(id), "pack.json"), "utf8");
    const parsed = ProblemPack.safeParse(JSON.parse(raw));
    if (!parsed.success) {
      throw new Error(`Invalid pack ${id}: ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`);
    }
    if (parsed.data.id !== id) throw new Error(`Pack folder ${id} declares id ${parsed.data.id}`);
    return parsed.data;
  }

  async statement(id: string): Promise<string> {
    const pack = await this.get(id);
    return readFile(join(this.dir(id), pack.lean.statementFile), "utf8");
  }

  async saveSolution(proof: SolvedProof): Promise<void> {
    const pack = await this.get(proof.problemId);
    await writeFile(join(this.dir(proof.problemId), pack.lean.solutionFile), proof.source, "utf8");
  }

  private dir(id: string): string {
    if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`Invalid problem id: ${id}`);
    return join(this.root, id);
  }
}
