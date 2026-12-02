import { memo, useMemo } from "react";
import type { Challenge } from "@mathsui/core";
import { BESPOKE } from "./bespoke";
import { H, MOTIFS, W, fallback, hashSeed, rng, type Ink } from "./motifs";

const INK: Record<Challenge["kind"], Ink> = {
  math: { main: "var(--orange)", alt: "var(--sky-blue)", faint: "rgb(155 164 191 / 45%)" },
  science: { main: "var(--sky-blue)", alt: "var(--orange)", faint: "rgb(155 164 191 / 45%)" },
};

/** True when the challenge has its own hand-designed drawing rather than a generated one. */
export function hasBespokeArt(id: string): boolean {
  return id in BESPOKE;
}

/** The card picture for a challenge: hand-designed for famous ones, generated from its field and id otherwise. */
export const ChallengeArt = memo(function ChallengeArt({ challenge, className }: { readonly challenge: Challenge; readonly className?: string | undefined }) {
  const art = useMemo(() => {
    const ink = INK[challenge.kind];
    const own = BESPOKE[challenge.id];
    if (own) return own(ink);
    const motif = MOTIFS[challenge.field.toLowerCase()] ?? fallback;
    return motif(rng(hashSeed(challenge.id)), ink);
  }, [challenge]);
  const ended = challenge.status === "closed" || challenge.status === "solved";
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} role="presentation" aria-hidden="true" preserveAspectRatio="xMidYMid meet" style={ended ? { opacity: 0.55 } : undefined}>
      {art}
    </svg>
  );
});
