import type { ReactNode } from "react";

/** The kit's label roll: two stacked copies that swap on hover. Screen readers hear it once. */
export function RollLabel({ children }: { children: string }) {
  return (
    <span className="roll" aria-label={children}>
      <span aria-hidden="true">{children}</span>
      <span aria-hidden="true">{children}</span>
    </span>
  );
}

export function Arrow() {
  return (
    <svg
      className="arrow"
      viewBox="0 0 14 14"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <path d="M3 11 11 3M5 3h6v6" />
    </svg>
  );
}

/** Section anatomy from the kit: mono eyebrow, heading left, one or two sentences right. */
export function SectionHead({
  eyebrow,
  title,
  quiet,
  lead,
}: {
  eyebrow: string;
  title: string;
  quiet: string;
  lead?: ReactNode;
}) {
  return (
    <div className="head">
      <div>
        <p className="eyebrow section-eyebrow">{eyebrow}</p>
        <h2 className="h2" data-animate="split">
          {title} <span className="muted">{quiet}</span>
        </h2>
      </div>
      {lead ? (
        <p className="lead" data-animate="fade-up">
          {lead}
        </p>
      ) : null}
    </div>
  );
}
