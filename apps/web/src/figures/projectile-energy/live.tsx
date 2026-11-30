import {
  useCallback,
  useEffect,
  useId,
  useRef,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import type { SolidPaths } from "../iso/iso-kit";
import { IsoFigure } from "../iso/react/draw";
import { follow, useInView, useLoop, useReadout } from "../iso/react/live";
import {
  GAUGE_ART,
  TRACES,
  TRACE_SIZE,
  bandPath,
  launcherPose,
  plungerShift,
  ringLift,
  springPaths,
  surfacePath,
  upperBandPath,
  type LauncherPose,
} from "./geometry";
import {
  FLASHES,
  LAUNCHES,
  bandsAt,
  behindAt,
  describe,
  flashesPassed,
  flightTime,
  launchOf,
  pushTime,
  readoutOf,
  stepMoment,
  totalEnergy,
  tourAt,
  tourAwayAt,
  tourStart,
} from "./model";
import {
  BALL_R,
  HEIGHT,
  METRE,
  PER_JOULE,
  TRAVEL,
  WIDTH,
  ballOffset,
  ballRadius,
  ballTransform,
  momentUnder,
  translate,
} from "./view";

interface LauncherBenchLiveProps {
  label: string;
  base: ReactNode;
  board: ReactNode;
  clamps: ReactNode;
  shadow: ReactNode;
  scale: ReactNode;
  launcher: ReactNode;
  pivot: ReactNode;
  tray: ReactNode;
  ball: ReactNode;
  socket: ReactNode;
  glass: ReactNode;
  rules: ReactNode;
  shine: ReactNode;
  collar: ReactNode;
  cap: ReactNode;
}

/** Seconds without input before the idle loop takes the ball back. */
const QUIET = 3600;
/** The still frame shown under reduced motion: the first launch, three tenths of the way through. */
const STILL = 0.3;
/** After Space, the waits of the idle loop are cut to this: time to re-aim, then time to see the ball. */
const EAGER = { away: 0.6, hold: 0.5 };
/** How far a ball settles into the sand. */
const DENT = 0.4;

interface State {
  touring: boolean;
  touched: boolean;
  eager: boolean;
  clock: number;
  /** The launch whose flight is shown, and the one the rig is set for. */
  launch: number;
  set: number;
  moment: number;
  target: number;
  landed: boolean;
  /** The barrel's angle in degrees and the set ring's level in joules, as drawn. */
  aim: number;
  ring: number;
  /** The radius of the ball the plunger pad is reaching for. */
  reach: number;
  retract: number;
  present: number;
  /** How much of its energy the ball still has: it drains away once it rests in the sand. */
  fill: number;
  sink: number;
  /** The flash marks: which launch they show, and how far they are faded in. */
  traced: number;
  trace: number;
  drawn: {
    pose: LauncherPose | null;
    sprung: LauncherPose | null;
    slide: string;
    flashes: number;
    motion: string;
    height: string;
    top: string;
  };
}

const first = launchOf(0);

const initial = (): State => ({
  touring: true,
  touched: false,
  eager: false,
  clock: 0,
  launch: 0,
  set: 0,
  moment: -pushTime(first),
  target: 0,
  landed: false,
  aim: first.angle,
  ring: totalEnergy(first),
  reach: ballRadius(first.mass),
  retract: TRAVEL,
  present: 1,
  fill: 1,
  sink: 0,
  traced: 0,
  trace: 1,
  drawn: { pose: null, sprung: null, slide: "", flashes: -1, motion: "", height: "", top: "" },
});

/**
 * Eases the moment toward where the reader put it, and finishes at a steady crawl so the
 * ball arrives instead of creeping up on its mark for ever.
 */
function approach(current: number, target: number, dt: number, calm: boolean) {
  const eased = follow(current, target, dt, 0.16, calm);
  const least = 0.12 * dt;
  if (Math.abs(target - current) <= least) return target;
  return Math.abs(eased - current) < least ? current + Math.sign(target - current) * least : eased;
}

const PARTS = ["arm", "cap", "body", "gland"] as const;

/** A solid whose paths are rewritten when the launcher swings: always the same eight children. */
function Turned({ paths, tone = "mid" }: { paths: SolidPaths; tone?: "mid" | "hi" }) {
  return (
    <g className="iso-solid" data-seamless={paths.seamless ? "" : undefined}>
      <path className="iso-fill" d={paths.fill} />
      {[0, 1, 2, 3].map((shade) => (
        <path key={shade} className="iso-shade" data-shade={shade} d={paths.shades[shade] ?? ""} />
      ))}
      <path className="iso-top" d={paths.top} />
      <path className="iso-line iso-crease" data-tone="faint" d={paths.crease} />
      <path className="iso-line iso-edge" data-tone={tone} d={paths.outline} />
    </g>
  );
}

function writeTurned(node: Element | null | undefined, paths: SolidPaths) {
  if (!node) return;
  const { fill, shades, top, crease, outline } = paths;
  node.toggleAttribute("data-seamless", Boolean(paths.seamless));
  [fill, shades[0], shades[1], shades[2], shades[3], top, crease, outline].forEach((d, index) =>
    node.children[index]?.setAttribute("d", d ?? ""),
  );
}

const REST = launcherPose(first.angle);
const REST_RING = translate(ringLift(totalEnergy(first) * PER_JOULE));
const REST_SHIFT = plungerShift(TRAVEL, ballRadius(first.mass));
const REST_PLUNGER = translate([REST.axis[0] * REST_SHIFT, REST.axis[1] * REST_SHIFT]);
const REST_SPRING = springPaths(REST, REST_SHIFT);
const REST_BALL = ballTransform(ballOffset(first, -pushTime(first)), ballRadius(first.mass));

export function LauncherBenchLive(props: LauncherBenchLiveProps) {
  const { anchor, say } = useReadout<HTMLDivElement>();
  const id = useId();
  const state = useRef<State | null>(null);
  const trace = useRef<SVGGElement>(null);
  const shadow = useRef<SVGGElement>(null);
  const barrel = useRef<SVGGElement>(null);
  const grip = useRef<SVGPathElement>(null);
  const band = useRef<SVGPathElement>(null);
  const gland = useRef<SVGPathElement>(null);
  const rod = useRef<SVGGElement>(null);
  const coilBack = useRef<SVGPathElement>(null);
  const coilFront = useRef<SVGPathElement>(null);
  const pad = useRef<SVGGElement>(null);
  const ball = useRef<SVGGElement>(null);
  const motion = useRef<SVGPathElement>(null);
  const height = useRef<SVGPathElement>(null);
  const ruled = useRef<SVGPathElement>(null);
  const surface = useRef<SVGPathElement>(null);
  const collar = useRef<SVGGElement>(null);
  const above = useRef<SVGPathElement>(null);
  const quiet = useRef(0);
  const dragging = useRef(false);
  const visible = useInView(anchor);

  const stateOf = () => (state.current ??= initial());

  const kick = useLoop((dt, calm) => {
    const s = stateOf();
    let flying = false;
    let away = false;
    let present = 1;

    if (calm && !s.touched) {
      s.touring = false;
      s.launch = 0;
      s.target = STILL * flightTime(first);
    }
    if (s.touring) {
      s.clock += dt;
      const frame = tourAt(s.clock);
      if (s.eager && frame.phase === "away") {
        if (frame.left > EAGER.away) s.clock += frame.left - EAGER.away;
      } else if (s.eager && frame.phase === "hold") {
        if (frame.left > EAGER.hold) s.clock += frame.left - EAGER.hold;
        s.eager = false;
      }
      s.launch = frame.launch;
      s.set = frame.aim;
      s.moment = frame.moment;
      s.target = Math.max(0, frame.moment);
      s.landed = frame.landed;
      present = frame.present ? 1 : 0;
      flying = frame.phase === "fly";
      away = frame.phase === "away";
    } else {
      s.set = s.launch;
      s.landed = false;
      s.moment = approach(s.moment, s.target, dt, calm);
    }

    const launch = launchOf(s.launch);
    const set = launchOf(s.set);
    const radius = ballRadius(launch.mass);
    const landing = flightTime(launch);
    const down = s.landed || s.moment >= landing - 1e-6;

    s.aim = follow(s.aim, set.angle, dt, 0.2, calm);
    s.ring = follow(s.ring, totalEnergy(set), dt, 0.2, calm);
    s.reach = follow(s.reach, ballRadius(set.mass), dt, 0.2, calm);
    s.present = follow(s.present, present, dt, 0.1, calm);
    s.fill = follow(s.fill, s.landed ? 0 : 1, dt, 0.16, calm);
    s.sink = follow(s.sink, down ? BALL_R - radius + DENT : 0, dt, 0.07, calm);
    const back = away ? TRAVEL : behindAt(launch, s.moment) * METRE;
    s.retract = flying ? back : follow(s.retract, back, dt, away ? 0.22 : 0.05, calm);

    /* The launcher: the barrel at its angle, the plunger out of it, the ball on the pad or in the air. */
    const pose = launcherPose(s.aim);
    if (pose !== s.drawn.pose) {
      s.drawn.pose = pose;
      PARTS.forEach((part, index) => writeTurned(barrel.current?.children[index], pose[part]));
      grip.current?.setAttribute("d", pose.grip);
      band.current?.setAttribute("d", pose.band);
      gland.current?.setAttribute("d", pose.clip);
      writeTurned(rod.current?.firstElementChild, pose.rod);
      writeTurned(pad.current?.firstElementChild, pose.pad);
    }
    const shift = plungerShift(s.retract, s.reach);
    const slide = translate([pose.axis[0] * shift, pose.axis[1] * shift]);
    if (slide !== s.drawn.slide || pose !== s.drawn.sprung) {
      s.drawn.slide = slide;
      s.drawn.sprung = pose;
      rod.current?.setAttribute("transform", slide);
      pad.current?.setAttribute("transform", slide);
      const spring = springPaths(pose, shift);
      coilBack.current?.setAttribute("d", spring.back);
      coilFront.current?.setAttribute("d", spring.front);
    }

    const [along, up] = ballOffset(launch, s.moment, s.aim);
    const place = ballTransform([along, up - s.sink], radius);
    const shown = s.present.toFixed(3);
    ball.current?.setAttribute("transform", place);
    ball.current?.setAttribute("opacity", shown);
    shadow.current?.setAttribute("transform", place);
    shadow.current?.setAttribute("opacity", shown);

    /* The flash marks belong to one launch: they fade out, move and fade back in for the next. */
    if (s.traced !== s.set) {
      s.trace = follow(s.trace, 0, dt, 0.1, calm);
      if (s.trace <= 0.02) {
        s.traced = s.set;
        s.drawn.flashes = -1;
        const points = TRACES[s.traced] ?? [];
        Array.from(trace.current?.children ?? []).forEach((mark, index) => {
          const [x, y] = points[index] ?? [0, 0];
          mark.setAttribute("cx", x.toFixed(1));
          mark.setAttribute("cy", y.toFixed(1));
        });
      }
    } else s.trace = follow(s.trace, 1, dt, 0.16, calm);
    trace.current?.setAttribute("opacity", s.trace.toFixed(3));
    const flashes = s.traced === s.launch && s.present > 0.5 ? flashesPassed(launch, s.moment) : 0;
    if (flashes !== s.drawn.flashes && trace.current) {
      Array.from(trace.current.children).forEach((mark, index) =>
        mark.toggleAttribute("data-on", index < flashes),
      );
      s.drawn.flashes = flashes;
    }

    /* The gauge: the ring at the launch total, and the two bands stacked up to it. */
    const bands = bandsAt(launch, s.moment);
    const top = s.ring * PER_JOULE;
    const lower = (bands.motion / bands.ring) * top * s.fill;
    const upper = s.moment < 0 ? lower : top * s.fill;
    const motionPath = bandPath(0, lower);
    const heightPath = upperBandPath(lower, upper);
    const topPath = lower > 0.02 ? surfacePath(lower) : "";
    if (motionPath !== s.drawn.motion) {
      s.drawn.motion = motionPath;
      motion.current?.setAttribute("d", motionPath);
    }
    if (heightPath !== s.drawn.height) {
      s.drawn.height = heightPath;
      height.current?.setAttribute("d", heightPath);
      ruled.current?.setAttribute("d", heightPath);
    }
    if (topPath !== s.drawn.top) {
      s.drawn.top = topPath;
      surface.current?.setAttribute("d", topPath);
    }
    const lift = translate(ringLift(top));
    collar.current?.setAttribute("transform", lift);
    above.current?.setAttribute("transform", lift);

    say(readoutOf(launch, s.moment, s.landed));

    return (
      s.touring ||
      s.moment !== s.target ||
      s.aim !== set.angle ||
      s.ring !== totalEnergy(set) ||
      s.reach !== ballRadius(set.mass) ||
      s.present !== present ||
      s.fill !== (s.landed ? 0 : 1) ||
      s.sink !== (down ? BALL_R - radius + DENT : 0) ||
      s.retract !== back ||
      s.traced !== s.set ||
      s.trace !== 1
    );
  }, visible);

  /** Hands the bench back to the idle loop: the ball is lifted away unless it is still on the pad. */
  const resume = useCallback(() => {
    const s = stateOf();
    if (s.touring) return;
    s.touring = true;
    s.touched = false;
    s.clock = s.moment < 0 ? tourStart(s.launch) : tourAwayAt(s.launch);
    kick();
  }, [kick]);

  const hush = useCallback(() => window.clearTimeout(quiet.current), []);
  const later = useCallback(() => {
    hush();
    quiet.current = window.setTimeout(resume, QUIET);
  }, [hush, resume]);

  useEffect(() => hush, [hush]);

  const tell = (s: State) => {
    const launch = launchOf(s.launch);
    const share = Math.round((s.target / flightTime(launch)) * 100);
    anchor.current?.setAttribute("aria-valuenow", String(share));
    anchor.current?.setAttribute("aria-valuetext", describe(launch, s.target));
  };

  /** The reader takes the ball: it eases to a moment of the flight from wherever it is now. */
  const steer = (moment: (launch: (typeof LAUNCHES)[number], from: number) => number) => {
    const s = stateOf();
    if (s.touring) {
      s.touring = false;
      s.eager = false;
      if (tourAt(s.clock).phase === "away") {
        s.launch = s.set;
        s.moment = -pushTime(launchOf(s.launch));
      }
      s.target = Math.max(0, s.moment);
    }
    s.touched = true;
    const launch = launchOf(s.launch);
    s.target = Math.max(0, Math.min(flightTime(launch), moment(launch, s.target)));
    tell(s);
    hush();
    kick();
  };

  /** Space: fire now if the ball is waiting on the pad, otherwise set up the next launch and fire it. */
  const fire = () => {
    const s = stateOf();
    hush();
    if (!s.touring) resume();
    const frame = tourAt(s.clock);
    if (frame.phase === "fly" || frame.phase === "rest") s.clock = tourAwayAt(frame.launch);
    s.eager = true;
    kick();
  };

  const under = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.querySelector("svg")?.getBoundingClientRect();
    if (!box || !box.width) return null;
    const x = ((event.clientX - box.left) / box.width) * WIDTH;
    const y = ((event.clientY - box.top) / box.height) * HEIGHT;
    return (launch: (typeof LAUNCHES)[number]) => momentUnder([x, y], launch);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const moment = under(event);
    if (!moment) return;
    dragging.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.toggleAttribute("data-held", true);
    steer(moment);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragging.current && event.pointerType !== "mouse") return;
    const moment = under(event);
    if (moment) steer(moment);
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
    let to: ((launch: (typeof LAUNCHES)[number], from: number) => number) | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      to = (launch, from) => stepMoment(launch, from, 1);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      to = (launch, from) => stepMoment(launch, from, -1);
    } else if (event.key === "Home") to = () => 0;
    else if (event.key === "End") to = (launch) => flightTime(launch);
    else if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      fire();
      return;
    } else if (event.key === "Escape") {
      event.currentTarget.blur();
      return;
    }
    if (!to) return;
    event.preventDefault();
    steer(to);
  };

  const rest = TRACES[0] ?? [];

  return (
    <div
      ref={anchor}
      className="pe"
      tabIndex={0}
      role="slider"
      aria-label="Moment of the ball's flight from the spring launcher. Drag, or use the arrow keys, to move the ball along its flight and watch the two energy bands; press Space to fire the next launch."
      aria-orientation="horizontal"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={0}
      aria-valuetext={describe(first, 0)}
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
          <clipPath id={`${id}gland`}>
            <path ref={gland} d={REST.clip} />
          </clipPath>
          <clipPath id={`${id}ruled`}>
            <path ref={ruled} d="" />
          </clipPath>
          <clipPath id={`${id}above`}>
            <path ref={above} d={GAUGE_ART.above} transform={REST_RING} />
          </clipPath>
        </defs>
        {props.base}
        {props.board}
        <g ref={trace} className="pe-trace">
          {Array.from({ length: FLASHES + 1 }, (_, index) => (
            <circle
              key={index}
              className="pe-flash"
              cx={(rest[index]?.[0] ?? 0).toFixed(1)}
              cy={(rest[index]?.[1] ?? 0).toFixed(1)}
              r={TRACE_SIZE}
            />
          ))}
        </g>
        <g ref={shadow} transform={REST_BALL}>
          {props.shadow}
        </g>
        {props.clamps}
        {props.scale}
        {props.launcher}
        <g ref={barrel}>
          {PARTS.map((part) => (
            <Turned key={part} paths={REST[part]} />
          ))}
          <path ref={grip} className="iso-line" data-tone="lo" d={REST.grip} />
          <path ref={band} className="iso-line" data-tone="lo" d={REST.band} />
        </g>
        {props.pivot}
        <path ref={coilBack} className="iso-line" data-tone="mid" d={REST_SPRING.back} />
        <g clipPath={`url(#${id}gland)`}>
          <g ref={rod} transform={REST_PLUNGER}>
            <Turned paths={REST.rod} tone="mid" />
          </g>
        </g>
        <path ref={coilFront} className="iso-line" data-tone="hi" d={REST_SPRING.front} />
        <g ref={pad} transform={REST_PLUNGER}>
          <Turned paths={REST.pad} tone="hi" />
        </g>
        {props.tray}
        <g ref={ball} transform={REST_BALL}>
          {props.ball}
        </g>
        {props.socket}
        {props.glass}
        <path ref={motion} className="pe-motion" d="" />
        <path ref={height} className="pe-height" d="" />
        <g clipPath={`url(#${id}ruled)`}>{props.rules}</g>
        <path ref={surface} className="pe-surface" d="" />
        {props.shine}
        <g ref={collar} transform={REST_RING}>
          {props.collar}
        </g>
        <g clipPath={`url(#${id}above)`}>
          {props.glass}
          {props.shine}
        </g>
        {props.cap}
      </IsoFigure>
    </div>
  );
}
