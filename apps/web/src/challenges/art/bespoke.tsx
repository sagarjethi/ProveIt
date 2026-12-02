import type { ReactElement } from "react";
import { H, W, type Ink } from "./motifs";

/**
 * Hand-designed art for the most famous challenges. Each draws the actual mathematics or data
 * behind the problem (real zeta zeros, the real Collatz path of 27, real prime pairs), never a
 * decoration that only looks mathematical.
 */

const f = (n: number) => Math.round(n * 10) / 10;
const path = (pts: ReadonlyArray<readonly [number, number]>) => pts.map(([x, y], i) => `${i ? "L" : "M"}${f(x)} ${f(y)}`).join("");

function isPrime(n: number): boolean {
  if (n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
}

const label = (x: number, y: number, text: string, fill: string, anchor: "start" | "middle" | "end" = "start") => (
  <text x={x} y={y} fill={fill} fontSize={10} fontFamily="ui-monospace, Menlo, monospace" textAnchor={anchor}>
    {text}
  </text>
);

/** The first ten nontrivial zeros of zeta, all on the critical line Re(s) = 1/2. */
const ZETA_ZEROS = [14.135, 21.022, 25.011, 30.425, 32.935, 37.586, 40.919, 43.327, 48.005, 49.774];

function riemann(ink: Ink): ReactElement {
  const y = H / 2;
  const x = (t: number) => 20 + (t / 52) * (W - 40);
  return (
    <g>
      <rect x={14} y={y - 26} width={W - 28} height={52} fill={ink.main} opacity={0.08} />
      <line x1={14} x2={W - 14} y1={y} y2={y} stroke={ink.main} strokeWidth={1.5} strokeDasharray="4 3" />
      {ZETA_ZEROS.map((t) => (
        <circle key={t} cx={x(t)} cy={y} r={5} fill={ink.alt} />
      ))}
      {label(16, y - 32, "critical strip, Re(s) = 1/2", ink.faint)}
      {label(W - 16, y + 42, "zeros at t = 14.13, 21.02, 25.01 ...", ink.faint, "end")}
    </g>
  );
}

function collatz(ink: Ink): ReactElement {
  const seq = [27];
  while ((seq.at(-1) as number) !== 1) {
    const n = seq.at(-1) as number;
    seq.push(n % 2 === 0 ? n / 2 : 3 * n + 1);
  }
  const max = Math.log(Math.max(...seq));
  const pts = seq.map((v, i) => [12 + (i / (seq.length - 1)) * (W - 24), H - 12 - (Math.log(v) / max) * (H - 30)] as const);
  const peak = seq.indexOf(Math.max(...seq));
  const [px, py] = pts[peak] as readonly [number, number];
  return (
    <g>
      <path d={path(pts)} fill="none" stroke={ink.main} strokeWidth={1.8} />
      <circle cx={px} cy={py} r={4.5} fill={ink.alt} />
      {label(px + 8, py + 4, "9,232", ink.faint)}
      {label(14, 16, `27 reaches 1 after ${seq.length - 1} steps`, ink.faint)}
    </g>
  );
}

function goldbach(ink: Ink): ReactElement {
  const max = 60;
  const x = (n: number) => 14 + (n / max) * (W - 28);
  const base = H - 22;
  const evens = [20, 32, 44, 56];
  const arcs = evens.flatMap((e, k) => {
    const p = [3, 5, 7, 11, 13, 17, 19, 23, 29].find((q) => isPrime(e - q)) as number;
    const q = e - p;
    const r = (x(q) - x(p)) / 2;
    return [<path key={e} d={`M${f(x(p))} ${base}A${f(r)} ${f(Math.min(r, 70))} 0 0 1 ${f(x(q))} ${base}`} fill="none" stroke={k === 3 ? ink.alt : ink.main} strokeWidth={1.6} />];
  });
  return (
    <g>
      <line x1={14} x2={W - 14} y1={base} y2={base} stroke={ink.faint} />
      {Array.from({ length: max + 1 }, (_, n) => (isPrime(n) ? <circle key={n} cx={x(n)} cy={base} r={2.6} fill={ink.main} /> : null))}
      {arcs}
      {label(W - 14, 16, "56 = 3 + 53, 44 = 3 + 41 ...", ink.faint, "end")}
    </g>
  );
}

function twinPrimes(ink: Ink): ReactElement {
  const max = 200;
  const x = (n: number) => 12 + (n / max) * (W - 24);
  const y = H / 2;
  const marks: ReactElement[] = [];
  for (let n = 2; n <= max; n++) {
    if (!isPrime(n)) continue;
    const twin = isPrime(n + 2) || isPrime(n - 2);
    marks.push(<line key={n} x1={x(n)} x2={x(n)} y1={y - (twin ? 22 : 9)} y2={y + (twin ? 22 : 9)} stroke={twin ? ink.main : ink.faint} strokeWidth={twin ? 2 : 1.2} />);
  }
  return (
    <g>
      <line x1={12} x2={W - 12} y1={y} y2={y} stroke={ink.faint} />
      {marks}
      {label(12, H - 12, "tall marks: primes two apart, (3,5) (5,7) (11,13) ...", ink.faint)}
    </g>
  );
}

function pVsNp(ink: Ink): ReactElement {
  return (
    <g>
      <ellipse cx={W / 2} cy={H / 2} rx={120} ry={56} fill={ink.main} opacity={0.1} stroke={ink.main} strokeWidth={1.5} />
      <ellipse cx={W / 2 - 40} cy={H / 2 + 8} rx={52} ry={30} fill={ink.alt} opacity={0.2} stroke={ink.alt} strokeWidth={1.5} />
      {label(W / 2 - 40, H / 2 + 12, "P", ink.alt, "middle")}
      {label(W / 2 + 70, H / 2 - 20, "NP", ink.main, "middle")}
      {label(W / 2 + 70, H / 2 + 28, "equal?", ink.faint, "middle")}
    </g>
  );
}

function navierStokes(ink: Ink): ReactElement {
  const cx = W / 2;
  const cy = H / 2;
  const R = 20;
  const lines = Array.from({ length: 11 }, (_, k) => {
    const y0 = 10 + k * 12;
    const pts = Array.from({ length: 81 }, (_, i) => {
      const x = (i / 80) * W;
      const dx = x - cx;
      const dy = y0 - cy;
      const r2 = dx * dx + dy * dy;
      const push = r2 > R * R ? (R * R * dy) / r2 : 0;
      return [x, y0 + push] as const;
    });
    return <path key={k} d={path(pts)} fill="none" stroke={k === 5 ? ink.main : ink.faint} strokeWidth={k === 5 ? 1.8 : 1.1} />;
  });
  return (
    <g>
      {lines}
      <circle cx={cx} cy={cy} r={R} fill={ink.alt} opacity={0.85} />
    </g>
  );
}

function yangMills(ink: Ink): ReactElement {
  return (
    <g>
      {Array.from({ length: 6 }, (_, i) => (
        <line key={i} x1={20} x2={W - 20} y1={H - 18 - i * 6} y2={H - 18 - i * 6} stroke={ink.faint} opacity={0.4} />
      ))}
      <line x1={20} x2={W - 20} y1={H - 18} y2={H - 18} stroke={ink.main} strokeWidth={2} />
      <line x1={20} x2={W - 20} y1={42} y2={42} stroke={ink.alt} strokeWidth={2} />
      <line x1={W / 2} x2={W / 2} y1={46} y2={H - 22} stroke={ink.faint} strokeDasharray="3 3" />
      {label(W / 2 + 6, H / 2 + 6, "mass gap > 0 ?", ink.faint)}
      {label(24, 34, "first excited state", ink.faint)}
      {label(24, H - 6, "vacuum", ink.faint)}
    </g>
  );
}

function hodge(ink: Ink): ReactElement {
  const rings = Array.from({ length: 7 }, (_, i) => {
    const t = (i / 6) * Math.PI;
    return <ellipse key={i} cx={W / 2} cy={H / 2} rx={110 * Math.sin(t) + 10} ry={44} fill="none" stroke={i === 3 ? ink.main : ink.faint} strokeWidth={i === 3 ? 1.8 : 1} />;
  });
  return (
    <g>
      {rings}
      <ellipse cx={W / 2} cy={H / 2} rx={120} ry={20} fill="none" stroke={ink.alt} strokeWidth={1.6} />
    </g>
  );
}

function bsd(ink: Ink): ReactElement {
  // y^2 = x^3 - x + 1, with a few rational points on it.
  const sx = (x: number) => W / 2 + x * 48;
  const sy = (y: number) => H / 2 - y * 20;
  const upper: Array<readonly [number, number]> = [];
  const lower: Array<readonly [number, number]> = [];
  for (let x = -1.3247; x <= 2.6; x += 0.02) {
    const v = x ** 3 - x + 1;
    if (v < 0) continue;
    upper.push([sx(x), sy(Math.sqrt(v))]);
    lower.push([sx(x), sy(-Math.sqrt(v))]);
  }
  const pts: Array<readonly [number, number]> = [[-1, 1], [0, 1], [1, 1], [1, -1], [0, -1], [-1, -1]];
  return (
    <g>
      <line x1={10} x2={W - 10} y1={sy(0)} y2={sy(0)} stroke={ink.faint} />
      <path d={path([...upper].reverse().concat(lower))} fill="none" stroke={ink.main} strokeWidth={2} />
      {pts.map(([x, y]) => (
        <circle key={`${x},${y}`} cx={sx(x)} cy={sy(y)} r={4} fill={ink.alt} />
      ))}
      {label(14, 16, "y² = x³ − x + 1", ink.faint)}
    </g>
  );
}

function poincare(ink: Ink): ReactElement {
  const cx = W / 2;
  const cy = H / 2;
  return (
    <g>
      <circle cx={cx} cy={cy} r={56} fill="none" stroke={ink.main} strokeWidth={1.6} />
      {[0.35, 0.7].map((k) => (
        <ellipse key={k} cx={cx} cy={cy} rx={56} ry={56 * k} fill="none" stroke={ink.faint} />
      ))}
      <ellipse cx={cx} cy={cy} rx={20} ry={56} fill="none" stroke={ink.faint} />
      {[34, 22, 10].map((r, i) => (
        <circle key={r} cx={cx + 22} cy={cy - 18} r={r / 2.2} fill="none" stroke={ink.alt} strokeWidth={1.6} opacity={1 - i * 0.25} />
      ))}
      {label(cx + 72, cy, "every loop shrinks", ink.faint)}
    </g>
  );
}

function beal(ink: Ink): ReactElement {
  const block = (x: number, n: number, color: string) =>
    Array.from({ length: n }, (_, i) => <rect key={`${x}-${i}`} x={x + (i % 3) * 13} y={H - 24 - Math.floor(i / 3) * 13} width={11} height={11} rx={2} fill={color} />);
  return (
    <g>
      {block(30, 8, ink.main)}
      {label(88, H - 16, "+", ink.faint)}
      {block(104, 8, ink.main)}
      {label(160, H - 16, "=", ink.faint)}
      {block(176, 16, ink.alt)}
      {label(14, 18, "Aˣ + Bʸ = Cᶻ: a common factor?", ink.faint)}
    </g>
  );
}

function darkMatter(ink: Ink): ReactElement {
  const x = (r: number) => 20 + r * 28;
  const y = (v: number) => H - 16 - v * 90;
  const observed = Array.from({ length: 41 }, (_, i) => {
    const r = i / 4;
    return [x(r), y(1 - Math.exp(-r / 1.2))] as const;
  });
  const expected = Array.from({ length: 41 }, (_, i) => {
    const r = i / 4;
    const v = r < 1.6 ? r / 1.6 : Math.sqrt(1.6 / r);
    return [x(r), y(v * 0.95)] as const;
  });
  return (
    <g>
      {Array.from({ length: 30 }, (_, i) => (
        <circle key={i} cx={(i * 97) % W} cy={(i * 53) % H} r={0.8} fill={ink.faint} />
      ))}
      <path d={path(expected)} fill="none" stroke={ink.faint} strokeWidth={1.6} strokeDasharray="4 3" />
      <path d={path(observed)} fill="none" stroke={ink.main} strokeWidth={2.2} />
      {label(W - 14, 30, "observed: stays flat", ink.main, "end")}
      {label(W - 14, H - 34, "visible mass predicts: falls", ink.faint, "end")}
    </g>
  );
}

function abiogenesis(ink: Ink): ReactElement {
  const cx = W / 2 + 40;
  const cy = H / 2;
  return (
    <g>
      {Array.from({ length: 26 }, (_, i) => {
        const a = (i / 26) * Math.PI * 2;
        return <circle key={i} cx={cx + 44 * Math.cos(a)} cy={cy + 44 * Math.sin(a)} r={4} fill={ink.main} />;
      })}
      <path d={`M${cx - 20} ${cy}Q${cx} ${cy - 22} ${cx + 18} ${cy}T${cx + 30} ${cy + 8}`} fill="none" stroke={ink.alt} strokeWidth={2} />
      {Array.from({ length: 14 }, (_, i) => (
        <circle key={`m${i}`} cx={20 + ((i * 37) % 120)} cy={14 + ((i * 59) % (H - 28))} r={2.4} fill={ink.faint} />
      ))}
    </g>
  );
}

export const BESPOKE: Readonly<Record<string, (ink: Ink) => ReactElement>> = {
  "millennium-riemann-hypothesis": riemann,
  "millennium-p-vs-np": pVsNp,
  "millennium-navier-stokes": navierStokes,
  "millennium-yang-mills-mass-gap": yangMills,
  "millennium-hodge-conjecture": hodge,
  "millennium-birch-swinnerton-dyer": bsd,
  "millennium-poincare-conjecture": poincare,
  "beal-conjecture": beal,
  "collatz-conjecture-bakuage-prize": collatz,
  "goldbach-conjecture": goldbach,
  "twin-prime-conjecture": twinPrimes,
  "dark-matter": darkMatter,
  abiogenesis,
};
