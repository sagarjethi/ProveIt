import type { ReactElement } from "react";

/**
 * Generative card art: one drawing style per field, seeded by the challenge id, so every
 * card is unique and the same card always draws the same picture. Pure SVG on a 320 x 140
 * canvas, no three.js, cheap enough to render hundreds at once.
 */

export const W = 320;
export const H = 140;

export interface Ink {
  /** The kind's accent: orange for math, sky blue for science. */
  readonly main: string;
  /** The other accent, used sparingly for highlights. */
  readonly alt: string;
  /** Quiet strokes and dots. */
  readonly faint: string;
}

export type Rand = () => number;

/** FNV-1a hash of a string to a 32-bit seed. */
export function hashSeed(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Deterministic mulberry32 generator. */
export function rng(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const between = (r: Rand, lo: number, hi: number) => lo + (hi - lo) * r();
const int = (r: Rand, lo: number, hi: number) => Math.floor(between(r, lo, hi + 1));
const f = (n: number) => Math.round(n * 10) / 10;
const path = (pts: ReadonlyArray<readonly [number, number]>) => pts.map(([x, y], i) => `${i ? "L" : "M"}${f(x)} ${f(y)}`).join("");

function isPrime(n: number): boolean {
  if (n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
}

type Motif = (r: Rand, ink: Ink) => ReactElement;

/* ---------------------------- Math ---------------------------- */

/** Primes on a square spiral (Ulam), offset by the seed. */
const numberTheory: Motif = (r, ink) => {
  const start = int(r, 1, 400);
  const step = 7;
  const dots: ReactElement[] = [];
  let x = 0;
  let y = 0;
  let dx = 1;
  let dy = 0;
  let len = 1;
  let n = start;
  for (let leg = 0; dots.length < 900 && leg < 200; leg++) {
    for (let k = 0; k < len; k++) {
      const px = W / 2 + x * step;
      const py = H / 2 + y * step;
      if (px > 4 && px < W - 4 && py > 4 && py < H - 4) {
        const p = isPrime(n);
        dots.push(<circle key={n} cx={px} cy={py} r={p ? 2.1 : 0.9} fill={p ? ink.main : ink.faint} />);
      }
      x += dx;
      y += dy;
      n++;
    }
    [dx, dy] = [-dy, dx];
    if (leg % 2 === 1) len++;
  }
  return <g>{dots}</g>;
};

/** A two-coloured grid with one highlighted monochromatic run, as in Ramsey and van der Waerden problems. */
const combinatorics: Motif = (r, ink) => {
  const cols = 24;
  const rows = 9;
  const size = 11;
  const ox = (W - cols * (size + 2)) / 2;
  const oy = (H - rows * (size + 2)) / 2;
  const hiRow = int(r, 0, rows - 1);
  const hiStart = int(r, 0, cols - 6);
  const cells: ReactElement[] = [];
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const lit = i === hiRow && j >= hiStart && j < hiStart + 5;
      const on = lit || r() < 0.5;
      cells.push(
        <rect key={`${i}-${j}`} x={ox + j * (size + 2)} y={oy + i * (size + 2)} width={size} height={size} rx={2} fill={lit ? ink.alt : on ? ink.main : ink.faint} opacity={lit ? 1 : on ? 0.55 : 0.5} />,
      );
    }
  }
  return <g>{cells}</g>;
};

/** A random geometric graph with a highlighted clique. */
const graphTheory: Motif = (r, ink) => {
  const n = int(r, 18, 28);
  const pts = Array.from({ length: n }, () => [between(r, 16, W - 16), between(r, 14, H - 14)] as const);
  const edges: ReactElement[] = [];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = pts[i] as readonly [number, number];
      const b = pts[j] as readonly [number, number];
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 62) {
        edges.push(<line key={`${i}-${j}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={ink.faint} strokeWidth={1.1} />);
      }
    }
  }
  const hub = int(r, 0, n - 1);
  return (
    <g>
      {edges}
      {pts.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i === hub ? 6 : 3.6} fill={i === hub ? ink.alt : ink.main} />
      ))}
    </g>
  );
};

/** Nested regular polygons and circles. */
const geometry: Motif = (r, ink) => {
  const cx = between(r, 110, 210);
  const cy = H / 2;
  const sides = int(r, 3, 7);
  const rot = between(r, 0, Math.PI);
  const shapes: ReactElement[] = [];
  for (let k = 0; k < 6; k++) {
    const rad = 14 + k * 11;
    const pts = Array.from({ length: sides }, (_, i) => {
      const t = rot + k * 0.18 + (i / sides) * Math.PI * 2;
      return [cx + rad * Math.cos(t), cy + rad * Math.sin(t)] as const;
    });
    shapes.push(<path key={k} d={`${path(pts)}Z`} fill="none" stroke={k === 3 ? ink.alt : ink.main} strokeWidth={k === 3 ? 2 : 1.3} opacity={1 - k * 0.1} />);
  }
  const circles = Array.from({ length: 5 }, (_, i) => (
    <circle key={`c${i}`} cx={between(r, 20, W - 20)} cy={between(r, 20, H - 20)} r={between(r, 6, 18)} fill="none" stroke={ink.faint} />
  ));
  return (
    <g>
      {circles}
      {shapes}
    </g>
  );
};

/** A few Fourier curves. */
const analysis: Motif = (r, ink) => {
  const curves = Array.from({ length: 4 }, (_, c) => {
    const a = Array.from({ length: 4 }, () => between(r, -1, 1));
    const pts = Array.from({ length: 81 }, (_, i) => {
      const x = (i / 80) * W;
      const t = (i / 80) * Math.PI * 2;
      const y = H / 2 + 22 * a.reduce((s, v, k) => s + (v / (k + 1)) * Math.sin((k + 1) * t + c), 0);
      return [x, y] as const;
    });
    return <path key={c} d={path(pts)} fill="none" stroke={c === 0 ? ink.main : ink.faint} strokeWidth={c === 0 ? 2.2 : 1.2} />;
  });
  return <g>{curves}</g>;
};

/** A symmetric star polygon, like a group orbit. */
const algebra: Motif = (r, ink) => {
  const n = int(r, 7, 13);
  const k = int(r, 2, Math.floor(n / 2));
  const cx = W / 2;
  const cy = H / 2;
  const rad = 56;
  const pts = Array.from({ length: n + 1 }, (_, i) => {
    const t = (i * k * Math.PI * 2) / n - Math.PI / 2;
    return [cx + rad * Math.cos(t), cy + rad * Math.sin(t)] as const;
  });
  return (
    <g>
      <circle cx={cx} cy={cy} r={rad} fill="none" stroke={ink.faint} />
      <path d={path(pts)} fill="none" stroke={ink.main} strokeWidth={1.6} />
      {pts.slice(0, n).map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={3.2} fill={i === 0 ? ink.alt : ink.main} />
      ))}
    </g>
  );
};

/** A rose curve: a closed knot-like loop. */
const topology: Motif = (r, ink) => {
  const p = int(r, 2, 5);
  const q = int(r, 3, 7);
  const pts = Array.from({ length: 361 }, (_, i) => {
    const t = (i / 360) * Math.PI * 2 * q;
    const rad = 52 * Math.cos((p / q) * t);
    return [W / 2 + rad * Math.cos(t) * 1.6, H / 2 + rad * Math.sin(t)] as const;
  });
  return <path d={path(pts)} fill="none" stroke={ink.main} strokeWidth={1.6} />;
};

/** Random walks fanning out from one point. */
const probability: Motif = (r, ink) => (
  <g>
    {Array.from({ length: 7 }, (_, w) => {
      let y = H / 2;
      const pts = Array.from({ length: 64 }, (_, i) => {
        y += (r() < 0.5 ? -1 : 1) * 4;
        return [12 + i * 4.8, Math.max(8, Math.min(H - 8, y))] as const;
      });
      return <path key={w} d={path(pts)} fill="none" stroke={w === 0 ? ink.main : ink.faint} strokeWidth={w === 0 ? 2 : 1.1} />;
    })}
  </g>
);

/** A binary tree of decisions. */
const logic: Motif = (r, ink) => {
  const lines: ReactElement[] = [];
  const nodes: ReactElement[] = [];
  const grow = (x: number, y: number, dx: number, depth: number, id: string) => {
    nodes.push(<circle key={`n${id}`} cx={x} cy={y} r={depth === 0 ? 4 : 2.8} fill={r() < 0.25 ? ink.alt : ink.main} />);
    if (depth >= 4) return;
    for (const side of [-1, 1]) {
      if (depth > 1 && r() < 0.2) continue;
      const nx = x + side * dx;
      const ny = y + 28;
      lines.push(<line key={`l${id}${side}`} x1={x} y1={y} x2={nx} y2={ny} stroke={ink.faint} strokeWidth={1.2} />);
      grow(nx, ny, dx / 2, depth + 1, `${id}${side > 0 ? "r" : "l"}`);
    }
  };
  grow(W / 2, 12, 76, 0, "");
  return (
    <g>
      {lines}
      {nodes}
    </g>
  );
};

/** Circuit traces on a grid. */
const computerScience: Motif = (r, ink) => {
  const traces = Array.from({ length: 9 }, (_, t) => {
    let x = Math.round(between(r, 1, 31)) * 10;
    let y = Math.round(between(r, 1, 13)) * 10;
    const pts: Array<readonly [number, number]> = [[x, y]];
    for (let s = 0; s < 6; s++) {
      if (r() < 0.5) x = Math.max(10, Math.min(W - 10, x + (r() < 0.5 ? -1 : 1) * int(r, 2, 6) * 10));
      else y = Math.max(10, Math.min(H - 10, y + (r() < 0.5 ? -1 : 1) * int(r, 1, 4) * 10));
      pts.push([x, y]);
    }
    const end = pts[pts.length - 1] as readonly [number, number];
    return (
      <g key={t}>
        <path d={path(pts)} fill="none" stroke={t === 0 ? ink.main : ink.faint} strokeWidth={t === 0 ? 2 : 1.3} />
        <rect x={end[0] - 3.5} y={end[1] - 3.5} width={7} height={7} fill={t === 0 ? ink.alt : ink.main} />
      </g>
    );
  });
  return <g>{traces}</g>;
};

/** Interference rings from two sources. */
const mathPhysics: Motif = (r, ink) => {
  const a = [between(r, 80, 140), H / 2] as const;
  const b = [between(r, 180, 240), H / 2] as const;
  return (
    <g>
      {Array.from({ length: 10 }, (_, i) => (
        <g key={i}>
          <circle cx={a[0]} cy={a[1]} r={8 + i * 12} fill="none" stroke={ink.main} opacity={0.75 - i * 0.06} />
          <circle cx={b[0]} cy={b[1]} r={8 + i * 12} fill="none" stroke={ink.faint} />
        </g>
      ))}
    </g>
  );
};

/** The logistic map's bifurcation cloud. */
const dynamical: Motif = (r, ink) => {
  const dots: ReactElement[] = [];
  const lo = between(r, 2.6, 3.2);
  for (let i = 0; i < 110; i++) {
    const rate = lo + (i / 110) * (4 - lo);
    let x = 0.5;
    for (let k = 0; k < 100; k++) x = rate * x * (1 - x);
    for (let k = 0; k < 14; k++) {
      x = rate * x * (1 - x);
      dots.push(<circle key={`${i}-${k}`} cx={10 + i * 2.75} cy={H - 8 - x * (H - 16)} r={0.9} fill={ink.main} />);
    }
  }
  return <g>{dots}</g>;
};

/* --------------------------- Science --------------------------- */

/** Wave packets and particle tracks. */
const physics: Motif = (r, ink) => {
  const k = between(r, 0.08, 0.16);
  const wave = Array.from({ length: 161 }, (_, i) => {
    const x = (i / 160) * W;
    const env = Math.exp(-(((x - W / 2) / 70) ** 2));
    return [x, H / 2 + 34 * env * Math.sin(k * x * 3)] as const;
  });
  const tracks = Array.from({ length: 6 }, (_, i) => {
    const c = between(r, -0.004, 0.004);
    const y0 = between(r, 10, H - 10);
    const pts = Array.from({ length: 41 }, (_, j) => [j * 8, y0 + c * (j * 8) ** 2 * (i % 2 ? 1 : -1)] as const);
    return <path key={i} d={path(pts)} fill="none" stroke={ink.faint} strokeDasharray="2 3" />;
  });
  return (
    <g>
      {tracks}
      <path d={path(wave)} fill="none" stroke={ink.main} strokeWidth={2.2} />
    </g>
  );
};

/** A starfield with an orbit. */
const astronomy: Motif = (r, ink) => {
  const cx = between(r, 120, 200);
  const rx = between(r, 70, 120);
  const ry = between(r, 18, 34);
  const t = between(r, 0, Math.PI * 2);
  return (
    <g>
      {Array.from({ length: 70 }, (_, i) => (
        <circle key={i} cx={between(r, 0, W)} cy={between(r, 0, H)} r={r() < 0.1 ? 1.6 : 0.8} fill={ink.faint} />
      ))}
      <ellipse cx={cx} cy={H / 2} rx={rx} ry={ry} fill="none" stroke={ink.main} strokeWidth={1.2} />
      <circle cx={cx} cy={H / 2} r={10} fill={ink.alt} />
      <circle cx={cx + rx * Math.cos(t)} cy={H / 2 + ry * Math.sin(t)} r={5} fill={ink.main} />
    </g>
  );
};

/** A DNA double helix. */
const biology: Motif = (r, ink) => {
  const phase = between(r, 0, Math.PI * 2);
  const amp = 30;
  const a: Array<readonly [number, number]> = [];
  const b: Array<readonly [number, number]> = [];
  const rungs: ReactElement[] = [];
  for (let i = 0; i <= 80; i++) {
    const x = 10 + (i / 80) * (W - 20);
    const t = phase + (i / 80) * Math.PI * 5;
    a.push([x, H / 2 + amp * Math.sin(t)]);
    b.push([x, H / 2 - amp * Math.sin(t)]);
    if (i % 4 === 0) {
      rungs.push(<line key={i} x1={x} y1={H / 2 + amp * Math.sin(t)} x2={x} y2={H / 2 - amp * Math.sin(t)} stroke={r() < 0.5 ? ink.alt : ink.faint} strokeWidth={2} />);
    }
  }
  return (
    <g>
      {rungs}
      <path d={path(a)} fill="none" stroke={ink.main} strokeWidth={2.4} />
      <path d={path(b)} fill="none" stroke={ink.main} strokeWidth={2.4} opacity={0.6} />
    </g>
  );
};

/** Fused hexagon rings, like an aromatic molecule. */
const chemistry: Motif = (r, ink) => {
  const rings = int(r, 2, 4);
  const s = 22;
  const hex = (cx: number, cy: number) =>
    Array.from({ length: 7 }, (_, i) => {
      const t = Math.PI / 6 + (i * Math.PI) / 3;
      return [cx + s * Math.cos(t), cy + s * Math.sin(t)] as const;
    });
  const startX = W / 2 - ((rings - 1) * s * Math.sqrt(3)) / 2;
  return (
    <g>
      {Array.from({ length: rings }, (_, i) => {
        const cx = startX + i * s * Math.sqrt(3);
        const pts = hex(cx, H / 2);
        return (
          <g key={i}>
            <path d={path(pts)} fill="none" stroke={ink.main} strokeWidth={2} />
            <circle cx={cx} cy={H / 2} r={10} fill="none" stroke={ink.faint} />
            {pts.slice(0, 6).map(([x, y], j) => (
              <circle key={j} cx={x} cy={y} r={3} fill={(i + j) % 5 === 0 ? ink.alt : ink.main} />
            ))}
          </g>
        );
      })}
    </g>
  );
};

/** Contour lines of a landscape. */
const earth: Motif = (r, ink) => {
  const phase = between(r, 0, 6);
  return (
    <g>
      {Array.from({ length: 9 }, (_, k) => {
        const pts = Array.from({ length: 81 }, (_, i) => {
          const x = (i / 80) * W;
          return [x, 12 + k * 14 + 8 * Math.sin(x / 40 + phase + k * 0.5) + 5 * Math.sin(x / 17 + k)] as const;
        });
        return <path key={k} d={path(pts)} fill="none" stroke={k === 4 ? ink.main : ink.faint} strokeWidth={k === 4 ? 2.2 : 1.1} />;
      })}
    </g>
  );
};

/** A heartbeat trace. */
const medicine: Motif = (r, ink) => {
  const beat = int(r, 70, 100);
  const pts: Array<readonly [number, number]> = [];
  for (let x = 0; x <= W; x += 2) {
    const ph = x % beat;
    let y = H / 2;
    if (ph > 20 && ph < 26) y -= 8;
    else if (ph >= 30 && ph < 33) y += 10;
    else if (ph >= 33 && ph < 37) y -= 46;
    else if (ph >= 37 && ph < 41) y += 18;
    else if (ph > 52 && ph < 62) y -= 9;
    pts.push([x, y]);
  }
  return (
    <g>
      {Array.from({ length: 8 }, (_, i) => (
        <line key={i} x1={0} x2={W} y1={10 + i * 17} y2={10 + i * 17} stroke={ink.faint} opacity={0.5} />
      ))}
      <path d={path(pts)} fill="none" stroke={ink.main} strokeWidth={2.2} strokeLinejoin="round" />
    </g>
  );
};

/** A branching tree. */
const ecology: Motif = (r, ink) => {
  const lines: ReactElement[] = [];
  const grow = (x: number, y: number, ang: number, len: number, depth: number, id: string) => {
    const nx = x + len * Math.cos(ang);
    const ny = y + len * Math.sin(ang);
    lines.push(<line key={id} x1={x} y1={y} x2={nx} y2={ny} stroke={depth > 4 ? ink.alt : ink.main} strokeWidth={Math.max(0.8, 4 - depth * 0.7)} strokeLinecap="round" />);
    if (depth >= 6) return;
    grow(nx, ny, ang - between(r, 0.25, 0.55), len * 0.74, depth + 1, `${id}a`);
    grow(nx, ny, ang + between(r, 0.25, 0.55), len * 0.74, depth + 1, `${id}b`);
  };
  grow(W / 2, H - 4, -Math.PI / 2, 34, 0, "t");
  return <g>{lines}</g>;
};

/** Neurons connected by curved dendrites. */
const neuroscience: Motif = (r, ink) => {
  const n = int(r, 9, 14);
  const pts = Array.from({ length: n }, () => [between(r, 20, W - 20), between(r, 18, H - 18)] as const);
  const links: ReactElement[] = [];
  pts.forEach(([x, y], i) => {
    for (let k = 0; k < 2; k++) {
      const [tx, ty] = pts[int(r, 0, n - 1)] as readonly [number, number];
      const mx = (x + tx) / 2 + between(r, -30, 30);
      const my = (y + ty) / 2 + between(r, -30, 30);
      links.push(<path key={`${i}-${k}`} d={`M${f(x)} ${f(y)}Q${f(mx)} ${f(my)} ${f(tx)} ${f(ty)}`} fill="none" stroke={ink.faint} strokeWidth={1.2} />);
    }
  });
  return (
    <g>
      {links}
      {pts.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i % 4 === 0 ? 6 : 4} fill={i % 4 === 0 ? ink.alt : ink.main} />
      ))}
    </g>
  );
};

/** A crystal lattice with one defect. */
const materials: Motif = (r, ink) => {
  const s = 18;
  const defect = [int(r, 2, 14), int(r, 1, 5)] as const;
  const atoms: ReactElement[] = [];
  for (let j = 0; j < 7; j++) {
    for (let i = 0; i < 17; i++) {
      const x = 16 + i * s + (j % 2) * (s / 2);
      const y = 16 + j * s;
      if (i === defect[0] && j === defect[1]) {
        atoms.push(<circle key={`${i}-${j}`} cx={x} cy={y} r={5} fill="none" stroke={ink.alt} strokeWidth={2} />);
      } else {
        atoms.push(<circle key={`${i}-${j}`} cx={x} cy={y} r={3.4} fill={ink.main} opacity={0.85} />);
      }
    }
  }
  return <g>{atoms}</g>;
};

/** A layered neural network. */
const ai: Motif = (r, ink) => {
  const layers = [4, int(r, 5, 7), int(r, 5, 7), 3];
  const pos = layers.map((n, l) => Array.from({ length: n }, (_, i) => [40 + l * 80, H / 2 + (i - (n - 1) / 2) * 18] as const));
  const lines: ReactElement[] = [];
  pos.slice(0, -1).forEach((layer, l) =>
    layer.forEach(([x, y], i) =>
      (pos[l + 1] ?? []).forEach(([nx, ny], j) => {
        const w = r();
        lines.push(<line key={`${l}-${i}-${j}`} x1={x} y1={y} x2={nx} y2={ny} stroke={w > 0.8 ? ink.main : ink.faint} strokeWidth={w > 0.8 ? 1.6 : 0.8} />);
      }),
    ),
  );
  return (
    <g>
      {lines}
      {pos.flat().map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={5} fill={i % 7 === 0 ? ink.alt : ink.main} />
      ))}
    </g>
  );
};

export const MOTIFS: Readonly<Record<string, Motif>> = {
  "number theory": numberTheory,
  combinatorics,
  "graph theory": graphTheory,
  geometry,
  analysis,
  algebra,
  topology,
  probability,
  "logic and foundations": logic,
  "computer science": computerScience,
  "mathematical physics": mathPhysics,
  "dynamical systems": dynamical,
  physics,
  astronomy,
  biology,
  chemistry,
  "earth and climate": earth,
  medicine,
  ecology,
  neuroscience,
  materials,
  "ai and computing": ai,
};

/** Fallback for a field with no motif yet: a quiet dot field. */
export const fallback: Motif = (r, ink) => (
  <g>
    {Array.from({ length: 60 }, (_, i) => (
      <circle key={i} cx={between(r, 6, W - 6)} cy={between(r, 6, H - 6)} r={between(r, 1, 3)} fill={i % 9 === 0 ? ink.main : ink.faint} />
    ))}
  </g>
);
