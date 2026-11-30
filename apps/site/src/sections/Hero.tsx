import { useEffect, useRef, useState } from "react";
import { oddNumbers } from "../lib/gnomon";
import { SOURCE_URL, appLink } from "../lib/content";
import { Arrow, RollLabel } from "./ui";
import type { GnomonScene } from "../three/gnomonScene";

const ODDS = oddNumbers(6);
/** Same order as the cube layers in gnomonScene.ts, so a chip and its layer share a colour. */
const TONES = ["orange", "sky", "green", "yellow", "purple", "vermilion"] as const;

function media(query: string): boolean {
  return typeof window !== "undefined" && window.matchMedia(query).matches;
}

/**
 * Split hero: the promise on the left; on the right a framed 3D stage where the first six
 * odd numbers fall in as L-shaped layers and close into a square, with a readout below.
 */
export function Hero() {
  const stage = useRef<HTMLDivElement>(null);
  const scene = useRef<GnomonScene | null>(null);
  const [landed, setLanded] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const host = stage.current;
    if (!host) return;
    let cancelled = false;
    let io: IntersectionObserver | undefined;
    const reducedMotion = media("(prefers-reduced-motion: reduce)");

    // three.js loads after first paint so the headline never waits on it.
    import("../three/gnomonScene")
      .then(({ GnomonScene }) => {
        if (cancelled) return;
        const instance = new GnomonScene(host, {
          reducedMotion,
          finePointer: media("(hover: hover) and (pointer: fine)"),
          onLanded: setLanded,
        });
        scene.current = instance;
        if (reducedMotion) setLanded(ODDS.length);
        window.setTimeout(() => instance.play(), 450);
        io = new IntersectionObserver(([entry]) =>
          instance.setVisible(Boolean(entry?.isIntersecting)),
        );
        io.observe(host);
      })
      .catch(() => setFailed(true));

    return () => {
      cancelled = true;
      io?.disconnect();
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  const done = landed >= ODDS.length;
  const total = ODDS.slice(0, landed).reduce((sum, odd) => sum + odd, 0);

  return (
    <section className="hero" id="hero-split" data-section="hero-split" data-animate="hero">
      <div className="wrap hero__grid">
        <div className="hero__copy">
          <p className="eyebrow" data-animate="fade">
            <b>●</b>&nbsp; Math and science, proved by AI, checked by Lean
          </p>
          <h1 className="display hero__title" data-animate="split-hero">
            See it.
            <br />
            Break it.
            <br />
            <span className="muted">Prove it.</span>
          </h1>
          <p className="lead" data-animate="fade">
            ProveIt shows you why a fact from science is true, dares you to find a case where it
            fails, then lets you watch AI agents prove it for every case at once.
          </p>
          <div className="hero__cta" data-animate="fade">
            <a href={appLink()} className="btn btn--primary" data-animate="magnetic">
              <RollLabel>Open the app</RollLabel>
              <Arrow />
            </a>
            <a href={SOURCE_URL} className="btn btn--ghost" data-animate="magnetic">
              <RollLabel>Read the code</RollLabel>
            </a>
          </div>
        </div>

        <figure className="frame crop hero__visual" data-animate="fade">
          <span className="crop-b"></span>
          <figcaption className="hero__label mono">Galileo's law, n = 6</figcaption>
          <div className="hero__stage" ref={stage} aria-hidden="true">
            {failed ? (
              <p className="mono muted hero__fallback">1 + 3 + 5 + 7 + 9 + 11 = 6 × 6</p>
            ) : null}
          </div>
          <div className="hero__readout" aria-live="polite">
            <div className="hero__chips">
              {ODDS.map((odd, i) => (
                <span
                  key={odd}
                  className={`hero__chip tone-${TONES[i]}${i < landed ? " is-on" : ""}`}
                >
                  {odd}
                </span>
              ))}
              <span className="hero__total">
                = <b>{total}</b>
                <span className={done ? "is-on" : undefined}> = 6 × 6</span>
              </span>
            </div>
            <div className="hero__status">
              <span className={`hero__check${done ? " is-on" : ""}`}>
                <span className="hero__tick" aria-hidden="true">
                  ✓
                </span>
                {done ? "A proof covers every n, not just 6." : "Odd numbers falling into place..."}
              </span>
              <button
                type="button"
                className="hero__replay"
                onClick={() => {
                  setLanded(0);
                  scene.current?.play();
                }}
                disabled={!done}
              >
                Drop again
              </button>
            </div>
          </div>
        </figure>
      </div>
    </section>
  );
}
