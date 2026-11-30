import type { ReactNode } from "react";
import type { ProblemId } from "@mathsui/core";
import styles from "./posters.module.css";

/**
 * One small inline-SVG poster per problem: the idea in a single picture. They are plain
 * SVG so the home view loads no three.js.
 */

function GalileoPoster() {
  const layers = ["var(--orange)", "var(--sky-blue)", "var(--bluish-green)", "var(--reddish-purple)", "var(--yellow)"];
  const unit = 22;
  const ox = 150;
  const oy = 184;
  return (
    <>
      <line x1="58" y1="24" x2="58" y2="184" stroke="var(--line-strong)" strokeWidth="2" />
      {[0, 1, 4, 9, 16, 25].map((d, i) => {
        const y = 28 + d * 5.8;
        return (
          <g key={d}>
            <line x1="64" x2="74" y1={y} y2={y} stroke="var(--muted)" strokeWidth="1.5" />
            <circle cx="46" cy={y} r={i === 5 ? 7 : 4.5} fill="var(--chalk)" fillOpacity={i === 5 ? 1 : 0.3} />
          </g>
        );
      })}
      {layers.map((color, k) => {
        const size = k + 1;
        const cells: ReactNode[] = [];
        for (let i = 0; i < size; i++) {
          for (let j = 0; j < size; j++) {
            if (i === k || j === k) {
              cells.push(<rect key={`${i}-${j}`} x={ox + i * unit} y={oy - (j + 1) * unit} width={unit - 2} height={unit - 2} rx="3" fill={color} />);
            }
          }
        }
        return <g key={k}>{cells}</g>;
      })}
      <text x="258" y="44" className={styles.text} textAnchor="middle">
        1+3+5+7+9 = 5²
      </text>
    </>
  );
}

function CodonPoster() {
  const counts = [4, 2, 2, 2, 2, 4, 2, 3, 2, 6, 1, 2, 4, 2, 6, 6, 4, 4, 1, 2, 3];
  return (
    <>
      {counts.map((n, i) => {
        const col = i % 7;
        const row = Math.floor(i / 7);
        const x = 40 + col * 36;
        const y = 70 + row * 46;
        return (
          <g key={i}>
            <rect x={x - 2} y={y + 30} width="28" height="4" rx="2" fill="var(--line-strong)" />
            <rect x={x + 1} y={y + 12.5} width="22" height="17" rx="2" fill="none" stroke="var(--yellow)" strokeOpacity="0.45" strokeDasharray="2 2" />
            {Array.from({ length: Math.min(n, 6) }, (_, k) => (
              <rect key={k} x={x + 4} y={y + 24.5 - k * 5.5} width="16" height="4.5" rx="1" fill={k >= 3 ? "var(--vermilion)" : "var(--sky-blue)"} />
            ))}
          </g>
        );
      })}
      <text x="160" y="40" className={styles.text} textAnchor="middle">
        64 codons → 21 bins
      </text>
    </>
  );
}

function MoleculePoster() {
  const atoms: Array<[number, number, number, string, boolean]> = [
    [150, 100, 15, "var(--muted)", false],
    [205, 92, 14, "var(--vermilion)", false],
    [112, 62, 10, "var(--chalk)", true],
    [108, 136, 10, "var(--chalk)", true],
    [160, 150, 10, "var(--chalk)", true],
    [240, 60, 10, "var(--chalk)", true],
  ];
  const bonds: Array<[number, number]> = [[0, 1], [0, 2], [0, 3], [0, 4], [1, 5]];
  return (
    <>
      <path d="M112 62 Q 70 100 108 136" fill="none" stroke="var(--yellow)" strokeWidth="2" strokeDasharray="5 4" />
      <path d="M160 150 Q 230 150 240 60" fill="none" stroke="var(--yellow)" strokeWidth="2" strokeDasharray="5 4" />
      {bonds.map(([a, b]) => {
        const A = atoms[a] as (typeof atoms)[number];
        const B = atoms[b] as (typeof atoms)[number];
        return <line key={`${a}-${b}`} x1={A[0]} y1={A[1]} x2={B[0]} y2={B[1]} stroke="var(--chalk)" strokeOpacity="0.7" strokeWidth="4" />;
      })}
      {atoms.map(([x, y, r, fill, odd], i) => (
        <g key={i}>
          {odd ? <circle cx={x} cy={y} r={r + 6} fill="none" stroke="var(--yellow)" strokeWidth="2" /> : null}
          <circle cx={x} cy={y} r={r} fill={fill} />
        </g>
      ))}
      <text x="292" y="176" className={styles.text} textAnchor="end">
        odd atoms: 4
      </text>
    </>
  );
}

function ParallaxPoster() {
  const stars = [[30, 30], [80, 18], [290, 28], [270, 120], [40, 150], [300, 170], [220, 22], [130, 26]];
  return (
    <>
      {stars.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="1.6" fill="var(--chalk)" opacity="0.6" />
      ))}
      <ellipse cx="110" cy="130" rx="70" ry="22" fill="none" stroke="var(--line-strong)" strokeDasharray="4 4" />
      <circle cx="110" cy="130" r="11" fill="var(--yellow)" />
      <circle cx="180" cy="130" r="6" fill="var(--sky-blue)" />
      <circle cx="250" cy="44" r="4" fill="var(--chalk)" />
      <polygon points="110,130 180,130 250,44" fill="var(--sky-blue)" fillOpacity="0.08" stroke="var(--chalk)" strokeWidth="1.5" />
      <path d="M128 130 A18 18 0 0 0 124 121" fill="none" stroke="var(--orange)" strokeWidth="4" />
      <path d="M166 130 A14 14 0 0 1 171 119" fill="none" stroke="var(--bluish-green)" strokeWidth="4" />
      <path d="M243 53 A12 12 0 0 0 240 49" fill="none" stroke="var(--reddish-purple)" strokeWidth="4" />
      <text x="292" y="176" className={styles.text} textAnchor="end">
        α + β + γ = 180°
      </text>
    </>
  );
}

function ProjectilePoster() {
  // Points on the same quadratic Bezier as the dashed path, so the ball sits on the curve.
  const points = Array.from({ length: 7 }, (_, i) => {
    const t = i / 6;
    const u = 1 - t;
    return [u * u * 40 + 2 * u * t * 135 + t * t * 230, u * u * 160 + 2 * u * t * 30 + t * t * 160] as const;
  });
  return (
    <>
      <path d="M40 160 Q 135 30 230 160" fill="none" stroke="var(--line-strong)" strokeDasharray="4 4" />
      {points.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i === 3 ? 7 : 4} fill="var(--chalk)" opacity={i === 3 ? 1 : 0.4} />
      ))}
      <line x1="248" y1="44" x2="300" y2="44" stroke="var(--chalk)" strokeDasharray="4 3" />
      {[
        [254, 0.25],
        [270, 0.6],
        [286, 0.9],
      ].map(([x, k]) => (
        <g key={x}>
          <rect x={x} y={44 + (1 - (k as number)) * 0} width="12" height={116 * (1 - (k as number))} fill="var(--sky-blue)" />
          <rect x={x} y={44 + 116 * (1 - (k as number))} width="12" height={116 * (k as number)} fill="var(--orange)" />
        </g>
      ))}
      <text x="40" y="36" className={styles.text}>
        motion + height = constant
      </text>
    </>
  );
}

const POSTERS: Record<ProblemId, () => ReactNode> = {
  "galileo-odd-sum": GalileoPoster,
  "codon-pigeonhole": CodonPoster,
  "molecule-handshake": MoleculePoster,
  "parallax-triangle": ParallaxPoster,
  "projectile-energy": ProjectilePoster,
};

export function Poster({ id }: { readonly id: ProblemId }) {
  const Art = POSTERS[id];
  return (
    <svg className={styles.poster} viewBox="0 0 320 200" role="presentation" aria-hidden="true">
      <Art />
    </svg>
  );
}
