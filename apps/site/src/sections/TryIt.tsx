import { useState } from "react";
import { checkCase } from "../lib/gnomon";

const MAX = 100_000;

/** "Try to break it": every value the reader checks holds, and the count never gets anywhere. */
export function TryIt() {
  const [n, setN] = useState(7);
  const [tried, setTried] = useState<ReadonlySet<number>>(() => new Set([7]));
  const result = checkCase(n);

  function pick(value: number) {
    const next = Math.min(MAX, Math.max(1, Math.round(value) || 1));
    setN(next);
    setTried((prev) => (prev.has(next) ? prev : new Set(prev).add(next)));
  }

  return (
    <div className="tryit">
      <div className="tryit-controls">
        <label htmlFor="tryit-n">Pick any n</label>
        <div className="tryit-row">
          <input
            id="tryit-n"
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX}
            value={n}
            onChange={(e) => pick(Number(e.target.value))}
          />
          <button type="button" onClick={() => pick(1 + Math.floor(Math.random() * MAX))}>
            Random n
          </button>
        </div>
      </div>

      <dl className="tryit-result" aria-live="polite">
        <div>
          <dt>1 + 3 + 5 + ... ({n} odd numbers)</dt>
          <dd>{result.sum.toLocaleString("en")}</dd>
        </div>
        <div>
          <dt>
            {n} × {n}
          </dt>
          <dd>{result.square.toLocaleString("en")}</dd>
        </div>
      </dl>

      <p className="tryit-note">
        {result.holds ? "It holds." : "It fails."} You have checked {tried.size}{" "}
        {tried.size === 1 ? "value" : "values"}. Infinitely many are left, so checking can never
        finish. A proof covers all of them at once.
      </p>
    </div>
  );
}
