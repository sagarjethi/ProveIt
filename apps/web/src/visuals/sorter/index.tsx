import { useMemo, useState } from "react";
import {
  ActionButton,
  BreakItHud,
  GameHud,
  closenessScore,
  useRounds,
  CameraRig,
  Choice,
  FreeCamera,
  Label,
  PlayerRedraw,
  Readout,
  Redraw,
  Sandbox,
  Slider,
  Stage,
  beatProgress,
  ease,
  findBeat,
  lerp,
  stagger,
  useCaseCounter,
  usePlayerTime,
  type BreakItProps,
  type CameraShot,
  type ExplainProps,
  type PaletteName,
  type Vec3,
  type VisualModule,
} from "../kit";
import {
  BINS,
  BIN_NAMES,
  REAL_ASSIGNMENT,
  counts,
  evenAssignment,
  guaranteedMax,
  levels,
  randomAssignment,
  type Assignment,
} from "./code";
import { Bins, Items, slotPosition, type Item } from "./scene";
import styles from "./sorter.module.css";

const ITEMS = 64;
const BOXES = 21;
const CAP = 3;
const BIN_LABELS = BINS.map((b) => BIN_NAMES[b] ?? b);
const ALIEN = randomAssignment(7);
/** The "why" beat: deal 63 codons round-robin under the lids; codon 63 is the one left over. */
const LIDDED = evenAssignment(ITEMS - 1, BOXES);

function cubePosition(i: number): Vec3 {
  const a = Math.floor(i / 16);
  const b = Math.floor(i / 4) % 4;
  const c = i % 4;
  return [(c - 1.5) * 0.55, 3.2 + (1.5 - a) * 0.55, (b - 1.5) * 0.55];
}

/** Moves from `from` to `to` along an arc that lifts `height` at the midpoint. */
function arc(from: Vec3, to: Vec3, k: number, height = 1.6): Vec3 {
  return [lerp(from[0], to[0], k), lerp(from[1], to[1], k) + Math.sin(Math.PI * k) * height, lerp(from[2], to[2], k)];
}

function slots(assignment: Assignment): Vec3[] {
  const lv = levels(assignment);
  return assignment.map((box, i) => slotPosition(box, lv[i] ?? 0, BOXES));
}

const REAL_SLOTS = slots(REAL_ASSIGNMENT);
const ALIEN_SLOTS = slots(ALIEN);
const ALIEN_LEVELS = levels(ALIEN);
const REAL_LEVELS = levels(REAL_ASSIGNMENT);
const LIDDED_SLOTS = slots(LIDDED);
const LEFTOVER_HOVER: Vec3 = [0, 3.6, 0];
const LEFTOVER_SLOT = slotPosition(0, CAP, BOXES);

function fullest(assignment: Assignment, boxes: number, atLeast: number): Set<number> {
  const c = counts(assignment, boxes);
  return new Set(c.flatMap((n, i) => (n >= atLeast ? [i] : [])));
}

function ExplainScene({ player, reducedMotion }: ExplainProps) {
  const t = usePlayerTime(player);
  const timeline = player.getState().timeline;
  const p = {
    words: beatProgress(timeline, t, "words"),
    meanings: beatProgress(timeline, t, "meanings"),
    fill: beatProgress(timeline, t, "fill"),
    alien: beatProgress(timeline, t, "alien"),
    why: beatProgress(timeline, t, "why"),
  };

  const shots = useMemo<CameraShot[]>(() => {
    const at = (id: string, k = 0) => {
      const beat = findBeat(timeline, id);
      return beat.start + beat.duration * k;
    };
    return [
      { at: 0, position: [5.5, 6, 8], target: [0, 3, 0] },
      { at: at("words", 0.85), position: [5.5, 6, 8], target: [0, 3, 0] },
      { at: at("meanings", 0.6), position: [0, 10.5, 10], target: [0, 0.6, 0] },
      { at: at("alien", 0.2), position: [-3, 9.5, 10.5], target: [0, 0.6, 0] },
      { at: at("why", 0.3), position: [0, 7.5, 11], target: [0, 1, 0] },
      { at: timeline.duration, position: [2, 8, 11], target: [0, 1, 0] },
    ];
  }, [timeline]);

  const items = useMemo<Item[]>(
    () =>
      Array.from({ length: ITEMS }, (_, i) => {
        const appear = ease.out(stagger(p.words, i, ITEMS, 10));
        let position = cubePosition(i);
        let color: PaletteName = "skyBlue";
        if (p.fill > 0) {
          position = arc(position, REAL_SLOTS[i] as Vec3, ease.inOut(stagger(p.fill, i, ITEMS, 12)));
          if (p.fill >= 1 && (REAL_LEVELS[i] ?? 0) >= CAP) color = "orange";
        }
        if (p.alien > 0) {
          const k = ease.inOut(stagger(p.alien, i, ITEMS, 12));
          position = arc(REAL_SLOTS[i] as Vec3, ALIEN_SLOTS[i] as Vec3, k, 2.2);
          color = k >= 1 && (ALIEN_LEVELS[i] ?? 0) >= CAP ? "vermilion" : "skyBlue";
        }
        if (p.why > 0) {
          if (i < ITEMS - 1) {
            const k = ease.inOut(stagger(p.why * 1.6, i, ITEMS - 1, 12));
            position = arc(ALIEN_SLOTS[i] as Vec3, LIDDED_SLOTS[i] as Vec3, k, 1.2);
            color = "skyBlue";
          } else {
            const hover = ease.inOut(Math.min(1, p.why * 1.6));
            const drop = ease.in(Math.max(0, (p.why - 0.82) / 0.18));
            position = drop > 0 ? arc(LEFTOVER_HOVER, LEFTOVER_SLOT, drop, 0.3) : arc(ALIEN_SLOTS[i] as Vec3, LEFTOVER_HOVER, hover, 0.8);
            color = "vermilion";
          }
        }
        // Before a cube arrives, a faint dot marks its place, so the first frame previews the 4 x 4 x 4 cube.
        if (appear < 0.22) return { position, color: "slate" as PaletteName, scale: 0.22 };
        return { position, color, scale: appear };
      }),
    [p.words, p.fill, p.alien, p.why],
  );

  const highlight = useMemo(() => {
    if (p.why >= 0.95) return new Set([0]);
    if (p.alien >= 1 && p.why === 0) return fullest(ALIEN, BOXES, CAP + 1);
    return undefined;
  }, [p.alien, p.why]);

  const lidReveal = ease.inOut(Math.min(1, p.why * 3));
  return (
    <>
      <PlayerRedraw player={player} />
      <CameraRig player={player} shots={shots} cut={reducedMotion} />
      <Items items={items} />
      <Bins
        boxes={BOXES}
        labels={BIN_LABELS}
        reveal={ease.out(p.meanings)}
        {...(p.why > 0 ? { lid: CAP, lidOpacity: 0.4 * lidReveal } : {})}
        {...(highlight ? { highlight } : {})}
      />
      <Label position={[0, 5.1, 0]} size={0.5} opacity={p.words > 0.6 && p.fill < 0.2 ? 1 : 0}>
        4 × 4 × 4 = 64 codons
      </Label>
      <Label position={[0, 4.6, 0]} size={0.42} color="yellow" opacity={p.why > 0.45 && p.why < 0.82 ? 1 : 0}>
        21 bins × 3 = 63 places
      </Label>
      <Label position={[0, 4.4, 0]} size={0.42} color="vermilion" opacity={p.why >= 0.82 ? 1 : 0}>
        the 64th must make a 4
      </Label>
    </>
  );
}

function Explore() {
  const [items, setItems] = useState(ITEMS);
  const [boxes, setBoxes] = useState(BOXES);
  const [mode, setMode] = useState<"even" | "random">("even");
  const [seed, setSeed] = useState(1);

  const assignment = useMemo(
    () => (mode === "even" ? evenAssignment(items, boxes) : randomAssignment(seed, items, boxes)),
    [mode, items, boxes, seed],
  );
  const lv = useMemo(() => levels(assignment), [assignment]);
  const most = Math.max(0, ...counts(assignment, boxes));
  const forced = guaranteedMax(items, boxes);
  const lid = forced - 1;
  const cubes = useMemo<Item[]>(
    () =>
      assignment.map((box, i) => ({
        position: slotPosition(box, lv[i] ?? 0, boxes),
        color: (lv[i] ?? 0) >= lid ? "vermilion" : "skyBlue",
        scale: 1,
      })),
    [assignment, lv, boxes, lid],
  );

  return (
    <Sandbox
      stage={
        <Stage label={`${items} items dealt into ${boxes} boxes; the fullest box holds ${most}.`} camera={{ position: [0, 10, 11] }}>
          <Redraw deps={[cubes]} />
          <FreeCamera target={[0, 0.8, 0]} />
          <Items items={cubes} />
          <Bins boxes={boxes} {...(lid > 0 ? { lid } : {})} highlight={fullest(assignment, boxes, forced)} />
        </Stage>
      }
    >
      <Slider label="Items" value={items} min={1} max={120} onChange={setItems} />
      <Slider label="Boxes" value={boxes} min={1} max={30} onChange={setBoxes} />
      <Choice
        label="How to deal them"
        value={mode}
        options={[
          { value: "even", label: "Most even" },
          { value: "random", label: "Random" },
        ]}
        onChange={setMode}
      />
      {mode === "random" ? <ActionButton onClick={() => setSeed((s) => s + 1)}>Deal again</ActionButton> : null}
      <Readout label="Fullest box" value={String(most)} />
      <Readout label="Always at least" value={`⌈${items} ÷ ${boxes}⌉ = ${forced}`} tone="invariant" />
      <p className={styles.why}>
        Lids at height {lid} would let {boxes} boxes hold only {boxes} × {lid} = {boxes * lid} items, fewer than {items}. So some
        box must reach {forced}, whichever way you deal.
      </p>
    </Sandbox>
  );
}

function BreakIt({ challenge, honesty }: BreakItProps) {
  const counter = useCaseCounter();
  const [placed, setPlaced] = useState<number[]>([]);
  const binCounts = useMemo(() => counts(placed, BOXES), [placed]);
  const lv = useMemo(() => levels(placed), [placed]);
  const most = Math.max(0, ...binCounts);
  const done = placed.length === ITEMS;

  const finish = (next: number[]) => {
    setPlaced(next);
    if (next.length === ITEMS) counter.record(Math.max(...counts(next, BOXES)) <= CAP);
  };
  const place = (box: number) => {
    if (done) return;
    finish([...placed, box]);
  };
  /** The strongest adversary: always put the next codon into the emptiest bin. */
  const greedy = () => {
    const next = [...placed];
    const c = counts(next, BOXES);
    while (next.length < ITEMS) {
      const box = c.indexOf(Math.min(...c));
      next.push(box);
      c[box] = (c[box] ?? 0) + 1;
    }
    finish(next);
  };
  const randomRest = () => {
    const rest = randomAssignment(Date.now() % 100000, ITEMS - placed.length, BOXES);
    finish([...placed, ...rest]);
  };

  const cubes = useMemo<Item[]>(
    () =>
      placed.map((box, i) => ({
        position: slotPosition(box, lv[i] ?? 0, BOXES),
        color: (lv[i] ?? 0) >= CAP ? "vermilion" : "skyBlue",
        scale: 1,
      })),
    [placed, lv],
  );

  return (
    <Sandbox
      stage={
        <Stage
          label={`${placed.length} of 64 codons placed; the fullest bin holds ${most}.`}
          camera={{ position: [0, 10, 11] }}
          overlay={<BreakItHud counter={counter} honesty={honesty} />}
        >
          <Redraw deps={[cubes]} />
          <FreeCamera target={[0, 0.8, 0]} />
          <Items items={cubes} />
          <Bins boxes={BOXES} labels={BIN_LABELS} lid={CAP} highlight={fullest(placed, BOXES, CAP + 1)} onPick={place} />
        </Stage>
      }
    >
      {challenge.map((line) => (
        <p key={line} className={styles.challenge}>
          {line}
        </p>
      ))}
      <Readout label="Codons placed" value={`${placed.length} / ${ITEMS}`} />
      <Readout label="Fullest bin" value={String(most)} tone={most > CAP ? "invariant" : "plain"} />
      <div className={styles.binGrid} role="group" aria-label="Drop the next codon into a bin">
        {BIN_LABELS.map((name, i) => (
          <button key={name} type="button" disabled={done} data-over={(binCounts[i] ?? 0) > CAP} onClick={() => place(i)}>
            {name}
            <span>{binCounts[i] ?? 0}</span>
          </button>
        ))}
      </div>
      <div className={styles.actions}>
        <ActionButton variant="primary" onClick={greedy} disabled={done}>
          Spread the rest as evenly as possible
        </ActionButton>
        <ActionButton onClick={randomRest} disabled={done}>
          Deal the rest at random
        </ActionButton>
        <ActionButton onClick={() => setPlaced([])}>Start over</ActionButton>
      </div>
    </Sandbox>
  );
}

/** Each round: how low can the fullest box possibly be? The answer is always the ceiling of items / boxes. */
const ROUNDS = [
  { items: 64, boxes: 21, story: "64 codons, 21 meanings" },
  { items: 50, boxes: 7, story: "50 lab samples, 7 freezers" },
  { items: 23, boxes: 6, story: "23 mice, 6 cages" },
  { items: 100, boxes: 30, story: "100 photons, 30 detectors" },
  { items: 81, boxes: 9, story: "81 seeds, 9 pots" },
] as const;

function Game() {
  const rounds = useRounds("codon-pigeonhole", ROUNDS.length);
  const setup = ROUNDS[rounds.round - 1] ?? ROUNDS[0];
  const answer = guaranteedMax(setup.items, setup.boxes);
  const [guess, setGuess] = useState(1);
  const revealed = rounds.lastAward !== undefined;

  const assignment = useMemo(() => evenAssignment(setup.items, setup.boxes), [setup]);
  const lv = useMemo(() => levels(assignment), [assignment]);
  const cubes = useMemo<Item[]>(
    () =>
      revealed
        ? assignment.map((box, i) => ({
            position: slotPosition(box, lv[i] ?? 0, setup.boxes),
            color: (lv[i] ?? 0) + 1 === answer ? "vermilion" : "skyBlue",
            scale: 1,
          }))
        : [],
    [revealed, assignment, lv, setup.boxes, answer],
  );

  const submit = () => rounds.award(closenessScore(guess, answer, 3));
  const next = () => {
    rounds.next();
    setGuess(1);
  };

  return (
    <Sandbox
      stage={
        <Stage
          label={revealed ? `Dealt as evenly as possible, the fullest box holds ${answer}.` : `${setup.items} items and ${setup.boxes} empty boxes.`}
          camera={{ position: [0, 10, 11] }}
          overlay={<GameHud rounds={rounds} />}
        >
          <Redraw deps={[cubes, setup]} />
          <FreeCamera target={[0, 0.8, 0]} />
          <Items items={cubes} />
          <Bins boxes={setup.boxes} {...(revealed && answer > 1 ? { lid: answer - 1 } : {})} />
        </Stage>
      }
    >
      <p className={styles.challenge}>
        <strong>{setup.story}.</strong> Deal them out however you like. What is the smallest the fullest box can be?
      </p>
      <Slider label="Your answer" value={guess} min={1} max={Math.min(setup.items, 20)} onChange={setGuess} />
      {!revealed ? (
        <ActionButton variant="primary" onClick={submit}>
          Lock in {guess}
        </ActionButton>
      ) : (
        <>
          <Readout label="Smallest possible fullest box" value={`⌈${setup.items} ÷ ${setup.boxes}⌉ = ${answer}`} tone="invariant" />
          <p className={styles.why}>
            {setup.boxes} boxes of {answer - 1} hold only {setup.boxes * (answer - 1)}, fewer than {setup.items}, so some box must
            reach {answer}. Dealing evenly shows {answer} is enough.
          </p>
          {rounds.finished ? (
            <ActionButton variant="primary" onClick={rounds.restart}>
              Play again
            </ActionButton>
          ) : (
            <ActionButton variant="primary" onClick={next}>
              {rounds.round === rounds.total ? "See final score" : "Next round"}
            </ActionButton>
          )}
        </>
      )}
    </Sandbox>
  );
}

const visual: VisualModule = { Explain: ExplainScene, Explore, BreakIt, Game };
export default visual;
