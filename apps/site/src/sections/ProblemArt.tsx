/**
 * One small, exact drawing per starter problem. Every number in a drawing is the
 * real one from the problem, so the picture never says something the claim does not.
 */

function Galileo() {
  // Ball positions at equal time steps: distance grows as t squared, so the gaps are 1, 3, 5, 7, 9.
  const ys = [0, 1, 4, 9, 16, 25].map((t2) => 30 + t2 * 10);
  return (
    <svg
      viewBox="0 0 400 320"
      role="img"
      aria-label="A dropped ball at equal time steps falls 1, 3, 5, 7 and 9 units"
    >
      <line x1="150" y1="20" x2="150" y2="300" className="art-line" />
      {ys.map((y, i) => (
        <circle key={y} cx="150" cy={y} r="9" className="art-tone" opacity={0.35 + i * 0.13} />
      ))}
      {ys.slice(1).map((y, i) => {
        const top = ys[i] ?? 0;
        return (
          <g key={y}>
            <path d={`M190 ${top} h12 V${y} h-12`} className="art-line" />
            {i > 0 ? (
              <text x="216" y={(top + y) / 2 + 5} className="art-label">
                {2 * i + 1}
              </text>
            ) : null}
          </g>
        );
      })}
      <text x="216" y="30" className="art-label">
        1
      </text>
    </svg>
  );
}

function Codons() {
  // 64 codons into 21 meanings: 20 columns hold 3, so one column must hold 4.
  const columns = Array.from({ length: 21 }, (_, i) => (i === 13 ? 4 : 3));
  return (
    <svg
      viewBox="0 0 400 320"
      role="img"
      aria-label="64 codons in 21 columns: one column has to hold 4"
    >
      {columns.map((count, col) =>
        Array.from({ length: count }, (_, k) => (
          <rect
            key={`${col}-${k}`}
            x={24 + col * 17}
            y={250 - (k + 1) * 34}
            width="13"
            height="30"
            className={count === 4 ? "art-tone" : "art-soft"}
          />
        )),
      )}
      <line x1="20" y1="252" x2="380" y2="252" className="art-line" />
      <text x="24" y="290" className="art-label">
        64 codons, 21 meanings
      </text>
    </svg>
  );
}

function Molecule() {
  // Acetaldehyde: bond counts 4, 4, 2 and four 1s. The odd ones (the four H) are an even number.
  const atoms = [
    { id: "C1", x: 150, y: 165, label: "C", degree: 4 },
    { id: "C2", x: 250, y: 165, label: "C", degree: 4 },
    { id: "O", x: 315, y: 95, label: "O", degree: 2 },
    { id: "H1", x: 85, y: 105, label: "H", degree: 1 },
    { id: "H2", x: 85, y: 225, label: "H", degree: 1 },
    { id: "H3", x: 150, y: 260, label: "H", degree: 1 },
    { id: "H4", x: 315, y: 235, label: "H", degree: 1 },
  ];
  const at = (id: string) => atoms.find((a) => a.id === id) ?? { x: 0, y: 0 };
  const bonds: [string, string, number][] = [
    ["C1", "C2", 1],
    ["C2", "O", 2],
    ["C1", "H1", 1],
    ["C1", "H2", 1],
    ["C1", "H3", 1],
    ["C2", "H4", 1],
  ];
  return (
    <svg
      viewBox="0 0 400 320"
      role="img"
      aria-label="A molecule where the four atoms with an odd bond count make an even number"
    >
      {bonds.map(([a, b, order]) => {
        const p = at(a);
        const q = at(b);
        const dx = q.y - p.y;
        const dy = p.x - q.x;
        const len = Math.hypot(dx, dy) || 1;
        const offsets = order === 2 ? [-4, 4] : [0];
        return offsets.map((o) => (
          <line
            key={`${a}${b}${o}`}
            x1={p.x + (dx / len) * o}
            y1={p.y + (dy / len) * o}
            x2={q.x + (dx / len) * o}
            y2={q.y + (dy / len) * o}
            className="art-line art-line--strong"
          />
        ));
      })}
      {atoms.map((a) => (
        <g key={a.id}>
          <circle cx={a.x} cy={a.y} r="19" className={a.degree % 2 ? "art-tone" : "art-soft"} />
          <text x={a.x} y={a.y + 6} textAnchor="middle" className="art-atom">
            {a.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

function Parallax() {
  return (
    <svg
      viewBox="0 0 400 320"
      role="img"
      aria-label="Earth on two sides of the Sun and a distant star form a triangle"
    >
      <ellipse cx="200" cy="250" rx="125" ry="30" className="art-line" fill="none" />
      <circle cx="200" cy="250" r="12" className="art-soft" />
      <path d="M75 250 L200 40 L325 250 Z" className="art-line art-line--strong" fill="none" />
      <path d="M75 250 L325 250" className="art-line" strokeDasharray="5 6" />
      <path d="M188 60 Q200 70 212 60" className="art-line art-line--tone" fill="none" />
      <circle cx="75" cy="250" r="9" className="art-tone" />
      <circle cx="325" cy="250" r="9" className="art-tone" />
      <path d="M200 30 l4 8 9 1 -7 6 2 9 -8 -5 -8 5 2 -9 -7 -6 9 -1z" className="art-star" />
      <text x="40" y="295" className="art-label">
        January
      </text>
      <text x="300" y="295" className="art-label">
        July
      </text>
    </svg>
  );
}

function Projectile() {
  // Five moments on one flight: the two energy bars always stack to the same height.
  const point = (t: number) => {
    const s = 1 - t;
    return { x: 40 + 320 * t, y: s * s * 230 + 2 * s * t * -90 + t * t * 230 };
  };
  const moments = [0, 0.25, 0.5, 0.75, 1].map(point);
  return (
    <svg
      viewBox="0 0 400 320"
      role="img"
      aria-label="A thrown ball at five moments; motion energy plus height energy stays the same"
    >
      <path d="M40 230 Q200 -90 360 230" className="art-line" fill="none" />
      <line x1="20" y1="232" x2="380" y2="232" className="art-line" />
      {moments.map((p) => {
        const height = (230 - p.y) / 160;
        const total = 52;
        return (
          <g key={p.x}>
            <circle cx={p.x} cy={p.y} r="8" className="art-tone" />
            <rect
              x={p.x - 7}
              y={250}
              width="14"
              height={total * (1 - height)}
              className="art-tone"
            />
            <rect
              x={p.x - 7}
              y={250 + total * (1 - height)}
              width="14"
              height={total * height}
              className="art-soft"
            />
          </g>
        );
      })}
    </svg>
  );
}

const ART: Record<string, () => React.JSX.Element> = {
  "galileo-odd-sum": Galileo,
  "codon-pigeonhole": Codons,
  "molecule-handshake": Molecule,
  "parallax-triangle": Parallax,
  "projectile-energy": Projectile,
};

export function ProblemArt({ id }: { id: string }) {
  const Art = ART[id];
  return Art ? <Art /> : null;
}
