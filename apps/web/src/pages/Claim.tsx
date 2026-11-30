import type { ReactNode } from "react";
import type { Problem } from "../problems/catalog";
import styles from "./ProblemPage.module.css";

/** CSS custom property for each palette name used by a pack's term links. */
const PALETTE_VAR: Record<Problem["pack"]["termLinks"][number]["palette"], string> = {
  orange: "var(--orange)",
  skyBlue: "var(--sky-blue)",
  bluishGreen: "var(--bluish-green)",
  yellow: "var(--yellow)",
  blue: "var(--sky-blue)",
  vermilion: "var(--vermilion)",
  reddishPurple: "var(--reddish-purple)",
};

/**
 * The plain-words claim with each linked phrase underlined in the colour of the thing
 * it names in the scene. The Lean term behind a phrase is shown as its tooltip and
 * listed below, so the link never depends on colour or hover alone.
 */
export function Claim({ problem }: { readonly problem: Problem }) {
  const claim = problem.narrative.claim;
  const links = problem.pack.termLinks
    .map((link) => ({ ...link, at: claim.indexOf(link.phrase) }))
    .filter((link) => link.at >= 0)
    .sort((a, b) => a.at - b.at);

  const parts: ReactNode[] = [];
  let cursor = 0;
  for (const link of links) {
    if (link.at < cursor) continue;
    parts.push(claim.slice(cursor, link.at));
    parts.push(
      <span key={link.phrase} className={styles.term} style={{ textDecorationColor: PALETTE_VAR[link.palette] }} title={`In Lean: ${link.leanTerm}`}>
        {link.phrase}
      </span>,
    );
    cursor = link.at + link.phrase.length;
  }
  parts.push(claim.slice(cursor));

  return (
    <>
      <p className={styles.claim}>{parts}</p>
      {links.length > 0 ? (
        <dl className={styles.terms}>
          {links.map((link) => (
            <div key={link.phrase}>
              <dt style={{ borderColor: PALETTE_VAR[link.palette] }}>{link.phrase}</dt>
              <dd>
                <code>{link.leanTerm}</code>
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
    </>
  );
}
