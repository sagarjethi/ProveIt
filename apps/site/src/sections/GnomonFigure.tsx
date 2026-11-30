import { useEffect, useRef, useState } from "react";
import { gnomonCells, oddNumbers } from "../lib/gnomon";

const N = 6;
const CELL = 40;
const GAP = 4;
const STEP_MS = 650;
const LAYER_TONES = ["orange", "sky", "green", "yellow", "purple", "vermilion"] as const;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * The hero's one orchestrated moment: odd numbers arrive as L-shaped layers and
 * close into a square, then the Lean line confirms it holds for every n.
 */
export function GnomonFigure() {
  const [shown, setShown] = useState(() => (prefersReducedMotion() ? N : 0));
  const [run, setRun] = useState(0);
  const [inView, setInView] = useState(false);
  const ref = useRef<HTMLElement>(null);

  // Start only once the figure is on screen, so phones don't miss the moment.
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setShown(N);
      return;
    }
    if (!inView) return;
    setShown(0);
    let count = 0;
    const timer = window.setInterval(() => {
      count += 1;
      setShown(count);
      if (count >= N) window.clearInterval(timer);
    }, STEP_MS);
    return () => window.clearInterval(timer);
  }, [run, inView]);

  const size = N * CELL + (N - 1) * GAP;
  const odds = oddNumbers(N);
  const done = shown >= N;

  return (
    <figure
      ref={ref}
      className="gnomon"
      aria-label="Odd numbers 1, 3, 5, 7, 9 and 11 stack as L shapes into a 6 by 6 square of 36 cells"
    >
      <svg viewBox={`0 0 ${size} ${size}`} className="gnomon-grid" role="presentation">
        {gnomonCells(N).map((cell) => {
          const visible = cell.layer <= shown;
          const tone = LAYER_TONES[(cell.layer - 1) % LAYER_TONES.length];
          return (
            <rect
              key={`${cell.row}-${cell.col}`}
              x={cell.col * (CELL + GAP)}
              y={(N - 1 - cell.row) * (CELL + GAP)}
              width={CELL}
              height={CELL}
              rx={6}
              className={`cell tone-${tone} ${visible ? "is-on" : ""}`}
            />
          );
        })}
      </svg>

      <figcaption className="gnomon-caption">
        <p className="equation">
          {odds.map((odd, i) => (
            <span key={odd} className={`term tone-${LAYER_TONES[i]} ${i < shown ? "is-on" : ""}`}>
              {i > 0 ? <span className="plus">+</span> : null}
              {odd}
            </span>
          ))}
          <span className={`total ${done ? "is-on" : ""}`}>= 36 = 6 × 6</span>
        </p>
        <p className={`verdict ${done ? "is-on" : ""}`}>
          <span className="tick" aria-hidden="true">
            ✓
          </span>
          A Lean proof covers every n, not just 6.
        </p>
        <button
          type="button"
          className="replay"
          onClick={() => setRun((r) => r + 1)}
          disabled={!done}
        >
          Play again
        </button>
      </figcaption>
    </figure>
  );
}
