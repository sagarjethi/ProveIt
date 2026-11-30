import { useMemo, useRef, useState } from "react";
import {
  ActionButton,
  BreakItHud,
  GameHud,
  useRounds,
  type Rounds,
  CameraRig,
  Choice,
  FreeCamera,
  Label,
  PlayerRedraw,
  Readout,
  Redraw,
  Sandbox,
  Stage,
  beatProgress,
  ease,
  findBeat,
  useCaseCounter,
  usePlayerTime,
  type BreakItProps,
  type CameraShot,
  type ExplainProps,
  type Vec3,
  type VisualModule,
} from "../kit";
import {
  METHANOL,
  addAtom,
  centred,
  cycleBond,
  oddAtoms,
  pairs,
  randomMolecule,
  removeAtom,
  totalEnds,
  type Element,
  type Molecule,
} from "./molecule";
import { MoleculeView } from "./scene";
import styles from "./molecule.module.css";

const ELEMENTS: Element[] = ["H", "C", "N", "O", "Cl", "X"];
const MANY = Array.from({ length: 20 }, (_, i) => centred(randomMolecule(101 + i)));
const METHANOL_ODD = oddAtoms(METHANOL);
const METHANOL_PAIRS = pairs(METHANOL_ODD);

function gridSlot(i: number): Vec3 {
  const col = i % 5;
  const row = Math.floor(i / 5);
  return [(col - 2) * 3.4, (1.5 - row) * 3, 0];
}

function ExplainScene({ player, reducedMotion }: ExplainProps) {
  const t = usePlayerTime(player);
  const timeline = player.getState().timeline;
  const p = {
    build: beatProgress(timeline, t, "build"),
    count: beatProgress(timeline, t, "count"),
    snip: beatProgress(timeline, t, "snip"),
    pair: beatProgress(timeline, t, "pair"),
    many: beatProgress(timeline, t, "many"),
  };

  const shots = useMemo<CameraShot[]>(() => {
    const timeline = player.getState().timeline;
    const at = (id: string, k = 0) => {
      const beat = findBeat(timeline, id);
      return beat.start + beat.duration * k;
    };
    return [
      { at: 0, position: [0, 1.5, 7], target: [0, 0, 0] },
      { at: at("build", 1), position: [3.5, 2, 5.5], target: [0, 0, 0] },
      { at: at("snip", 0.5), position: [-1.5, 2.5, 6], target: [0, 0, 0] },
      { at: at("pair", 1), position: [0, 3.2, 6.2], target: [0, 0.3, 0] },
      { at: at("many", 0.45), position: [0, 0.5, 22], target: [0, 0, 0] },
      { at: timeline.duration, position: [0, 0.5, 21], target: [0, 0, 0] },
    ];
  }, [player]);

  const fadeOut = 1 - ease.inOut(Math.min(1, p.many * 3));
  const snip = ease.inOut(p.snip) * (1 - ease.inOut(p.pair));
  const ends = totalEnds(METHANOL);

  return (
    <>
      <PlayerRedraw player={player} />
      <CameraRig player={player} shots={shots} cut={reducedMotion} />
      {fadeOut > 0 ? (
        <MoleculeView
          molecule={METHANOL}
          build={ease.out(p.build)}
          count={ease.out(p.count)}
          snip={snip}
          pair={ease.inOut(p.pair)}
          pairs={METHANOL_PAIRS}
          size={fadeOut}
        />
      ) : null}
      <Label position={[0, 2.2, 0]} size={0.32} color="orange" opacity={p.snip > 0.3 && p.pair < 0.3 ? 1 : 0}>
        {`${METHANOL.bonds.length} bonds × 2 ends = ${ends} ends`}
      </Label>
      <Label position={[0, 2.2, 0]} size={0.32} color="yellow" opacity={p.pair > 0.5 && p.many < 0.2 ? 1 : 0}>
        {`${METHANOL_ODD.length} odd atoms: ${METHANOL_PAIRS.length} pairs`}
      </Label>
      {p.many > 0
        ? MANY.map((m, i) => {
            const k = ease.out(Math.max(0, Math.min(1, p.many * 2.4 - i * 0.06)));
            const odd = oddAtoms(m).length;
            const slot = gridSlot(i);
            return k > 0 ? (
              <group key={i}>
                <MoleculeView molecule={m} offset={slot} count={1} size={0.55 * k} />
                <Label position={[slot[0], slot[1] - 1.3, 0]} size={0.3} color="yellow" opacity={k}>
                  {`odd: ${odd}`}
                </Label>
              </group>
            ) : null;
          })
        : null}
    </>
  );
}

interface BuilderState {
  readonly molecule: Molecule;
  readonly selected: number | undefined;
}

/** Molecule editing state. `onChange` runs in the event handler whenever the molecule itself changes. */
function useBuilder(start: Molecule, onChange?: (before: Molecule, after: Molecule) => void) {
  const [state, setState] = useState<BuilderState>({ molecule: start, selected: undefined });
  const seed = useRef(1);
  const commit = (next: BuilderState) => {
    if (next.molecule !== state.molecule) onChange?.(state.molecule, next.molecule);
    setState(next);
  };
  const clickAtom = (id: number) =>
    commit(
      state.selected === undefined || state.selected === id
        ? { ...state, selected: state.selected === id ? undefined : id }
        : { molecule: cycleBond(state.molecule, state.selected, id), selected: undefined },
    );
  const add = (element: Element) => {
    const molecule = addAtom(state.molecule, element, state.selected ?? state.molecule.atoms.at(-1)?.id, seed.current++);
    commit({ molecule, selected: molecule.atoms.at(-1)?.id });
  };
  const remove = () => {
    if (state.selected !== undefined) commit({ molecule: removeAtom(state.molecule, state.selected), selected: undefined });
  };
  const reset = (molecule: Molecule) => setState({ molecule, selected: undefined });
  return { ...state, clickAtom, add, remove, reset, nextSeed: () => seed.current++ };
}

function BuilderControls({ builder }: { builder: ReturnType<typeof useBuilder> }) {
  const [element, setElement] = useState<Element>("H");
  return (
    <>
      <p className={styles.hint}>
        Click an atom, then another, to add a bond. Click the same pair again to make it double, triple, then remove it.
      </p>
      <Choice label="Element" value={element} options={ELEMENTS.map((e) => ({ value: e, label: e }))} onChange={setElement} />
      <div className={styles.actions}>
        <ActionButton variant="primary" onClick={() => builder.add(element)}>
          {builder.selected === undefined ? `Add ${element}` : `Add ${element} to the selected atom`}
        </ActionButton>
        <ActionButton onClick={builder.remove} disabled={builder.selected === undefined}>
          Remove selected atom
        </ActionButton>
      </div>
    </>
  );
}

function Explore() {
  const builder = useBuilder(METHANOL);
  const odd = oddAtoms(builder.molecule);
  const [view, setView] = useState<"counts" | "pairs">("counts");
  return (
    <Sandbox
      stage={
        <Stage label={`A molecule with ${builder.molecule.atoms.length} atoms; ${odd.length} have an odd number of bond ends.`} camera={{ position: [0, 2, 7] }}>
          <Redraw deps={[builder.molecule, builder.selected, view]} />
          <FreeCamera minDistance={3} maxDistance={20} maxPolarAngle={Math.PI} />
          <MoleculeView
            molecule={builder.molecule}
            count={1}
            pair={view === "pairs" ? 1 : 0}
            pairs={pairs(odd)}
            selected={builder.selected}
            onAtomClick={builder.clickAtom}
          />
        </Stage>
      }
    >
      <BuilderControls builder={builder} />
      <Choice
        label="Show"
        value={view}
        options={[
          { value: "counts", label: "Bond-end counts" },
          { value: "pairs", label: "Pair the odd atoms" },
        ]}
        onChange={setView}
      />
      <Readout label="Bond ends (2 per bond)" value={String(totalEnds(builder.molecule))} />
      <Readout label="Odd atoms" value={String(odd.length)} tone="invariant" />
      <div className={styles.actions}>
        <ActionButton onClick={() => builder.reset(centred(randomMolecule(builder.nextSeed() * 31)))}>Random molecule</ActionButton>
        <ActionButton onClick={() => builder.reset(METHANOL)}>Back to methanol</ActionButton>
      </div>
    </Sandbox>
  );
}

function BreakIt({ challenge, honesty }: BreakItProps) {
  const counter = useCaseCounter();
  const [jump, setJump] = useState<string | undefined>(undefined);
  // Every new molecule the viewer makes is one case; exactly one odd atom would be a counterexample.
  const builder = useBuilder(METHANOL, (before, after) => {
    const was = oddAtoms(before).length;
    const now = oddAtoms(after).length;
    counter.record(now === 1);
    if (Math.abs(now - was) === 2) {
      setJump(
        now > was
          ? "That change gave two atoms an extra end at once, so two atoms turned odd together."
          : "That change gave two odd atoms one more end each, so both turned even together.",
      );
    }
  });
  const odd = oddAtoms(builder.molecule).length;

  return (
    <Sandbox
      stage={
        <Stage
          label={`Your molecule has ${odd} odd atoms.`}
          camera={{ position: [0, 2, 7] }}
          overlay={<BreakItHud counter={counter} honesty={honesty} />}
        >
          <Redraw deps={[builder.molecule, builder.selected]} />
          <FreeCamera minDistance={3} maxDistance={20} maxPolarAngle={Math.PI} />
          <MoleculeView molecule={builder.molecule} count={1} selected={builder.selected} onAtomClick={builder.clickAtom} />
        </Stage>
      }
    >
      {challenge.map((line) => (
        <p key={line} className={styles.hint}>
          {line}
        </p>
      ))}
      <Readout label="Odd atoms (goal: exactly 1)" value={String(odd)} tone="invariant" />
      {jump ? <p className={styles.jump}>{jump}</p> : null}
      <BuilderControls builder={builder} />
      <ActionButton onClick={() => builder.reset(METHANOL)}>Start over</ActionButton>
    </Sandbox>
  );
}

/** Each round: reach a target number of odd atoms, or spot that the target can never be reached. */
const GAME_ROUNDS = [
  { seed: 201, delta: 2 },
  { seed: 202, delta: 1 },
  { seed: 203, delta: -2 },
  { seed: 204, delta: 3 },
  { seed: 205, delta: 4 },
] as const;

function GameRound({ rounds, seed, delta }: { rounds: Rounds; seed: number; delta: number }) {
  const start = useMemo(() => centred(randomMolecule(seed, 6)), [seed]);
  const startOdd = oddAtoms(start).length;
  const target = startOdd + delta < 0 ? startOdd + 2 : startOdd + delta;
  const reachable = target % 2 === 0;
  const fewest = Math.abs(target - startOdd) / 2;
  const [moves, setMoves] = useState(0);
  const builder = useBuilder(start, (_before, after) => {
    if (rounds.lastAward !== undefined) return;
    const used = moves + 1;
    setMoves(used);
    if (oddAtoms(after).length === target) rounds.award(100 - 25 * Math.max(0, used - fewest));
  });
  const odd = oddAtoms(builder.molecule).length;
  const done = rounds.lastAward !== undefined;

  return (
    <Sandbox
      stage={
        <Stage label={`A molecule with ${odd} odd atoms; the target is ${target}.`} camera={{ position: [0, 2, 7] }} overlay={<GameHud rounds={rounds} />}>
          <Redraw deps={[builder.molecule, builder.selected]} />
          <FreeCamera minDistance={3} maxDistance={20} maxPolarAngle={Math.PI} />
          <MoleculeView molecule={builder.molecule} count={1} selected={builder.selected} onAtomClick={done ? () => {} : builder.clickAtom} />
        </Stage>
      }
    >
      <p className={styles.hint}>
        Change bonds until exactly <strong>{target}</strong> atoms have an odd number of bond ends, in as few changes as you can.
        If you think it can never happen, say so.
      </p>
      <Readout label="Odd atoms now" value={`${odd} → target ${target}`} tone="invariant" />
      <Readout label="Changes used" value={String(moves)} />
      {!done ? (
        <>
          <BuilderControls builder={builder} />
          <ActionButton onClick={() => rounds.award(reachable ? 0 : 100)}>It is impossible</ActionButton>
        </>
      ) : (
        <>
          <p className={styles.jump}>
            {reachable
              ? `Target ${target} is even, so it can be reached; the fewest changes is ${fewest}, because each change moves the odd count by 0 or 2.`
              : `Target ${target} is odd, and the number of odd atoms is always even: every bond has two ends. No molecule can do it.`}
          </p>
          {rounds.finished ? (
            <ActionButton variant="primary" onClick={rounds.restart}>
              Play again
            </ActionButton>
          ) : (
            <ActionButton variant="primary" onClick={rounds.next}>
              {rounds.round === rounds.total ? "See final score" : "Next round"}
            </ActionButton>
          )}
        </>
      )}
    </Sandbox>
  );
}

function Game() {
  const rounds = useRounds("molecule-handshake", GAME_ROUNDS.length);
  const setup = GAME_ROUNDS[rounds.round - 1] ?? GAME_ROUNDS[0];
  // A new round remounts the board, so each round starts from its own molecule.
  return <GameRound key={rounds.round} rounds={rounds} seed={setup.seed} delta={setup.delta} />;
}

const visual: VisualModule = { Explain: ExplainScene, Explore, BreakIt, Game };
export default visual;
