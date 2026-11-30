import type { BoardItem } from "../events/run-events.js";

/** The team's shared list of subgoals: open, taken, done, dead. */
export class Board {
  private readonly items = new Map<string, BoardItem>();
  private next = 1;

  constructor(private readonly onChange: (items: BoardItem[]) => void) {}

  list(): BoardItem[] {
    return [...this.items.values()].map((item) => ({ ...item }));
  }

  get(id: string): BoardItem | undefined {
    const item = this.items.get(id);
    return item ? { ...item } : undefined;
  }

  add(title: string, lemma: string): BoardItem {
    const item: BoardItem = { id: `S${this.next++}`, title, lemma, status: "open" };
    this.items.set(item.id, item);
    this.changed();
    return { ...item };
  }

  take(id: string, owner: string): BoardItem {
    const item = this.require(id);
    if (item.status === "taken" && item.owner !== owner) throw new Error(`${id} is taken by ${item.owner}`);
    if (item.status === "done" || item.status === "dead") throw new Error(`${id} is already ${item.status}`);
    item.status = "taken";
    item.owner = owner;
    this.changed();
    return { ...item };
  }

  done(id: string, owner: string, code: string): BoardItem {
    const item = this.require(id);
    if (item.owner !== owner) throw new Error(`${id} is not held by ${owner}`);
    item.status = "done";
    item.detail = code;
    this.changed();
    return { ...item };
  }

  dead(id: string, owner: string, reason: string): BoardItem {
    const item = this.require(id);
    if (item.owner !== undefined && item.owner !== owner) throw new Error(`${id} is not held by ${owner}`);
    item.status = "dead";
    item.owner = owner;
    item.detail = reason;
    this.changed();
    return { ...item };
  }

  /** Give a taken item back (for example when its helper gave up without a verdict). */
  release(id: string): void {
    const item = this.require(id);
    if (item.status !== "taken") return;
    item.status = "open";
    delete item.owner;
    this.changed();
  }

  open(): BoardItem[] {
    return this.list().filter((item) => item.status === "open");
  }

  /** Every done lemma's Lean code, in board order, ready to paste above the main theorem. */
  bundle(): string {
    return this.list()
      .filter((item) => item.status === "done" && item.detail)
      .map((item) => `-- ${item.id}: ${item.title}\n${item.detail}`)
      .join("\n\n");
  }

  private require(id: string): BoardItem {
    const item = this.items.get(id);
    if (!item) throw new Error(`No board item ${id}`);
    return item;
  }

  private changed(): void {
    this.onChange(this.list());
  }
}
