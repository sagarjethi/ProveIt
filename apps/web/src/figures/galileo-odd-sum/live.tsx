import {
  useCallback,
  useEffect,
  useId,
  useRef,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { IsoFigure } from "../iso/react/draw";
import { follow, spring, useInView, useLoop, useReadout, type Spring } from "../iso/react/live";
import {
  BELL_AT_REST,
  BELL_PLACES,
  RAMP_ART,
  bellPose,
  clockPose,
  type BellPose,
} from "./geometry";
import {
  BELL_DISTANCES,
  STOP,
  TICK_SECONDS,
  TOUR,
  TOUR_AWAY_AT,
  TRACK,
  describe,
  kickOf,
  readoutOf,
  speedAt,
  strikeTick,
  strikesBetween,
  studsPassed,
  swingAt,
  tickAt,
  tourAt,
} from "./model";
import { GANTRIES, HEIGHT, UNIT, WIDTH, distanceUnder, rollTo, translate } from "./view";

interface BellRampLiveProps {
  label: string;
  base: ReactNode;
  clock: ReactNode;
  clockPin: ReactNode;
  bob: ReactNode;
  stand: ReactNode;
  farPosts: ReactNode;
  ramp: ReactNode;
  gate: ReactNode;
  ball: ReactNode;
  clapper: ReactNode;
  gantryFronts: ReactNode[];
  stop: ReactNode;
}

/** A bell is a lightly damped pendulum: about two swings a second, dying away in a second or so. */
const BELL_STIFFNESS = 160;
const BELL_DAMPING = 3.4;
const BELL_RATE = Math.sqrt(BELL_STIFFNESS);
/** Seconds without input before the idle loop takes the ball back. */
const QUIET = 3600;
/** The still frame shown under reduced motion: the ball half way to the fourth bell. */
const STILL = 12.25;
/** The ball is drawn behind a bell until its centre is this far (world units) past it. */
const PASSED = 3;

interface State {
  touring: boolean;
  touched: boolean;
  clock: number;
  distance: number;
  target: number;
  /** Ticks on the clock: the idle loop's own time, or the time the ball's place implies. */
  time: number;
  /** What the pendulum still has to make up after a jump in time, so it never snaps. */
  lag: number;
  swing: number;
  gate: number;
  present: number;
  bells: Spring[];
  drawn: { bells: BellPose[]; slot: number; studs: number };
}

const initial = (): State => ({
  touring: true,
  touched: false,
  clock: 0,
  distance: 0,
  target: 0,
  time: 0,
  lag: 0,
  swing: swingAt(0),
  gate: 0,
  present: 1,
  bells: GANTRIES.map(() => ({ at: 0, rate: 0 })),
  drawn: { bells: GANTRIES.map(() => BELL_AT_REST), slot: 0, studs: 0 },
});

/** Where the ball sits in the painter's order: 0 behind the catch, then behind each bell in turn. */
function slotOf(distance: number) {
  if (distance < 0.03) return 0;
  return 1 + BELL_DISTANCES.filter((at) => distance * UNIT > at * UNIT + PASSED).length;
}

/**
 * Eases the ball toward where the reader put it, and finishes at a steady crawl so it
 * arrives under a bell instead of creeping up on it for ever.
 */
function approach(current: number, target: number, dt: number, calm: boolean) {
  const eased = follow(current, target, dt, 0.16, calm);
  const least = 1.2 * dt;
  if (Math.abs(target - current) <= least) return target;
  return Math.abs(eased - current) < least ? current + Math.sign(target - current) * least : eased;
}

function writeBell(group: Element, pose: BellPose) {
  const [rod, clapper, bell] = group.children;
  rod?.setAttribute("d", pose.rod);
  clapper?.setAttribute("transform", pose.clapper);
  if (!bell) return;
  const { fill, shades, top, crease, outline } = pose.bell;
  const paths = [fill, shades[0], shades[1], shades[2], shades[3], top, crease, pose.lip, outline];
  paths.forEach((d, index) => bell.children[index]?.setAttribute("d", d ?? ""));
}

function Bell({ pose, clapper }: { pose: BellPose; clapper: ReactNode }) {
  const { fill, shades, top, crease, outline } = pose.bell;
  return (
    <>
      <path className="iso-line" data-tone="hi" d={pose.rod} />
      <g>{clapper}</g>
      <g className="iso-solid" data-seamless="">
        <path className="iso-fill" d={fill} />
        {[0, 1, 2, 3].map((shade) => (
          <path key={shade} className="iso-shade" data-shade={shade} d={shades[shade] ?? ""} />
        ))}
        <path className="iso-top" d={top} />
        <path className="iso-line iso-crease" data-tone="lo" d={crease} />
        <path className="iso-line" data-tone="lo" d={pose.lip} />
        <path className="iso-line iso-edge" data-tone="hi" d={outline} />
      </g>
    </>
  );
}

const REST_CLOCK = clockPose(swingAt(0));

export function BellRampLive(props: BellRampLiveProps) {
  const { anchor, say } = useReadout<HTMLDivElement>();
  const clip = useId();
  const state = useRef<State | null>(null);
  const thread = useRef<SVGPathElement>(null);
  const bob = useRef<SVGGElement>(null);
  const gate = useRef<SVGGElement>(null);
  const ball = useRef<SVGGElement>(null);
  const studs = useRef<SVGGElement>(null);
  const stop = useRef<SVGGElement>(null);
  const gateSlot = useRef<SVGGElement>(null);
  const gantries = useRef<Array<SVGGElement | null>>([]);
  const bells = useRef<Array<SVGGElement | null>>([]);
  const quiet = useRef(0);
  const dragging = useRef(false);
  const visible = useInView(anchor);

  const stateOf = () => (state.current ??= initial());

  const kick = useLoop((dt, calm) => {
    const s = stateOf();
    const before = s.distance;
    const was = s.swing;
    let held: boolean;
    let present = 1;
    let jumped = false;

    if (calm && !s.touched) {
      s.touring = false;
      s.target = STILL;
    }
    if (s.touring) {
      const earlier = tourAt(s.clock).tick;
      s.clock += dt;
      const frame = tourAt(s.clock);
      jumped = frame.tick < earlier;
      s.distance = frame.distance;
      s.target = frame.distance;
      s.time = Math.max(0, frame.tick);
      held = frame.held;
      present = frame.present ? 1 : 0;
    } else {
      s.distance = approach(s.distance, s.target, dt, calm);
      s.time = tickAt(s.distance);
      held = s.target <= 0.005 && s.distance <= 0.005;
    }
    s.present = follow(s.present, present, dt, 0.12, calm);
    s.gate = follow(s.gate, held ? 0 : 1, dt, 0.06, calm);

    const pure = swingAt(s.time);
    if (jumped) s.lag = was - pure;
    s.lag = follow(s.lag, 0, dt, 0.28, calm);
    s.swing = pure + s.lag;

    if (!calm && s.present > 0.5) {
      const pace = (Math.abs(s.distance - before) / dt) * TICK_SECONDS;
      for (const { bell, direction } of strikesBetween(before, s.distance)) {
        const struck = s.bells[bell - 1];
        const speed = s.touring ? speedAt(strikeTick(bell)) : pace;
        if (struck) struck.rate += direction * kickOf(speed) * BELL_RATE;
      }
    }
    let ringing = false;
    s.bells.forEach((bell, index) => {
      if (!spring(bell, 0, dt, BELL_STIFFNESS, BELL_DAMPING, calm)) ringing = true;
      const group = bells.current[index];
      const step = bellPose(bell.at);
      if (!group || s.drawn.bells[index] === step) return;
      s.drawn.bells[index] = step;
      writeBell(group, step);
    });

    const node = ball.current;
    if (node) {
      node.setAttribute("transform", rollTo(s.distance));
      node.setAttribute("opacity", s.present.toFixed(3));
      const slot = slotOf(s.distance);
      if (slot !== s.drawn.slot) {
        const next = slot === 0 ? gateSlot.current : (gantries.current[slot - 1] ?? stop.current);
        if (next?.parentNode) next.parentNode.insertBefore(node, next);
        s.drawn.slot = slot;
      }
    }
    gate.current?.setAttribute(
      "transform",
      translate([RAMP_ART.gateDrop[0] * s.gate, RAMP_ART.gateDrop[1] * s.gate]),
    );
    const pose = clockPose(s.swing);
    thread.current?.setAttribute("d", pose.thread);
    bob.current?.setAttribute("transform", pose.bob);

    const lit = studsPassed(s.distance);
    if (lit !== s.drawn.studs && studs.current) {
      Array.from(studs.current.children).forEach((stud, index) =>
        stud.toggleAttribute("data-on", index < lit),
      );
      s.drawn.studs = lit;
    }
    say(readoutOf(s.distance));

    return (
      s.touring ||
      ringing ||
      s.distance !== s.target ||
      s.lag !== 0 ||
      s.present !== 1 ||
      s.gate !== (held ? 0 : 1)
    );
  }, visible);

  /** Hands the ball back to the idle loop: lifted away first unless it is already at the top. */
  const resume = useCallback(() => {
    const s = stateOf();
    if (s.touring) return;
    s.touring = true;
    s.touched = false;
    s.clock = s.distance < 0.02 ? 0 : TOUR_AWAY_AT;
    s.lag = s.swing - swingAt(Math.max(0, tourAt(s.clock).tick));
    kick();
  }, [kick]);

  const hush = useCallback(() => window.clearTimeout(quiet.current), []);
  const later = useCallback(() => {
    hush();
    quiet.current = window.setTimeout(resume, QUIET);
  }, [hush, resume]);

  useEffect(() => hush, [hush]);

  /** The reader takes the ball: it eases to `distance` from wherever it is now. */
  const steer = (distance: number) => {
    const s = stateOf();
    if (s.touring) {
      s.touring = false;
      s.present = Math.max(s.present, 0.001);
    }
    s.touched = true;
    s.target = Math.max(0, Math.min(STOP, distance));
    anchor.current?.setAttribute("aria-valuenow", String(Math.round(Math.min(TRACK, s.target))));
    anchor.current?.setAttribute("aria-valuetext", describe(s.target));
    hush();
    kick();
  };

  const under = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.querySelector("svg")?.getBoundingClientRect();
    if (!box || !box.width) return null;
    return distanceUnder([
      ((event.clientX - box.left) / box.width) * WIDTH,
      ((event.clientY - box.top) / box.height) * HEIGHT,
    ]);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const distance = under(event);
    if (distance === null) return;
    dragging.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.toggleAttribute("data-held", true);
    steer(distance);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragging.current && event.pointerType !== "mouse") return;
    const distance = under(event);
    if (distance !== null) steer(distance);
  };
  const release = (event: PointerEvent<HTMLDivElement>) => {
    dragging.current = false;
    event.currentTarget.toggleAttribute("data-held", false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    later();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const s = stateOf();
    const from = s.touring ? s.distance : s.target;
    const next = BELL_DISTANCES.find((at) => at > from + 1e-6) ?? STOP;
    const previous = [0, ...BELL_DISTANCES].reverse().find((at) => at < from - 1e-6) ?? 0;
    let to: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      to = event.shiftKey ? next : Math.min(TRACK, Math.floor(from + 1e-6) + 1);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      to = event.shiftKey ? previous : Math.max(0, Math.ceil(from - 1e-6) - 1);
    } else if (event.key === "Home") to = 0;
    else if (event.key === "End") to = TRACK;
    else if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      hush();
      if (s.touring) return;
      resume();
      if (s.distance < 0.02) s.clock = TOUR.hold - TOUR.lead;
      return;
    } else if (event.key === "Escape") {
      event.currentTarget.blur();
      return;
    }
    if (to === null) return;
    event.preventDefault();
    steer(to);
  };

  return (
    <div
      ref={anchor}
      className="gb"
      tabIndex={0}
      role="slider"
      aria-label="Ball on Galileo's bell ramp. Drag, or use the arrow keys, to move the ball along the ramp; hold Shift to jump from bell to bell; press Space to let it roll from the top."
      aria-orientation="horizontal"
      aria-valuemin={0}
      aria-valuemax={TRACK}
      aria-valuenow={0}
      aria-valuetext={describe(0)}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={release}
      onPointerCancel={release}
      onPointerLeave={later}
      onKeyDown={onKeyDown}
      onBlur={later}
    >
      <IsoFigure width={WIDTH} height={HEIGHT} label={props.label}>
        <defs>
          <clipPath id={clip}>
            <path d={RAMP_ART.gateClip} />
          </clipPath>
        </defs>
        {props.base}
        {props.clock}
        <path ref={thread} className="iso-line" data-tone="hi" d={REST_CLOCK.thread} />
        {props.clockPin}
        <g ref={bob} transform={REST_CLOCK.bob}>
          {props.bob}
        </g>
        {props.stand}
        {props.farPosts}
        {props.ramp}
        <g ref={studs} className="gb-studs">
          {RAMP_ART.studs.map(([x, y], index) => (
            <circle key={index} className="gb-stud" cx={x} cy={y} r={RAMP_ART.studSize} />
          ))}
        </g>
        <g>
          <g ref={ball}>{props.ball}</g>
          <g ref={gateSlot} clipPath={`url(#${clip})`}>
            <g ref={gate}>{props.gate}</g>
          </g>
          {GANTRIES.map((gantry, index) => (
            <g
              key={gantry.bell}
              ref={(node) => {
                gantries.current[index] = node;
              }}
            >
              <g
                ref={(node) => {
                  bells.current[index] = node;
                }}
                transform={BELL_PLACES[index]}
              >
                <Bell pose={BELL_AT_REST} clapper={props.clapper} />
              </g>
              {props.gantryFronts[index]}
            </g>
          ))}
          <g ref={stop}>{props.stop}</g>
        </g>
      </IsoFigure>
    </div>
  );
}
