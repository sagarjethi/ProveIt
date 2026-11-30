import { createContext, useContext, useId, type ReactNode } from "react";
import { createPortal } from "react-dom";
import styles from "./controls.module.css";

export interface SliderProps {
  readonly label: string;
  readonly value: number;
  readonly min: number;
  readonly max: number;
  readonly step?: number;
  /** How the value is shown and announced, for example "45°" or "12 m/s". */
  readonly format?: (value: number) => string;
  readonly onChange: (value: number) => void;
}

/** A labelled slider with a live value. Constrain `min` and `max` so every reachable state is meaningful. */
export function Slider({ label, value, min, max, step = 1, format = String, onChange }: SliderProps) {
  const id = useId();
  return (
    <div className={styles.slider}>
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id}>{format(value)}</output>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={format(value)}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );
}

export interface ToggleProps {
  readonly label: string;
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
}

/** An on/off switch, for assumptions the viewer can turn off (for example "air drag"). */
export function Toggle({ label, checked, onChange }: ToggleProps) {
  return (
    <label className={styles.toggle}>
      <input type="checkbox" role="switch" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span className={styles.toggleTrack} aria-hidden="true" />
      <span>{label}</span>
    </label>
  );
}

export interface ActionButtonProps {
  readonly children: ReactNode;
  readonly onClick: () => void;
  readonly variant?: "primary" | "quiet";
  readonly disabled?: boolean;
}

export function ActionButton({ children, onClick, variant = "quiet", disabled = false }: ActionButtonProps) {
  return (
    <button type="button" className={styles.button} data-variant={variant} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}

export interface ChoiceProps<T extends string> {
  readonly label: string;
  readonly value: T;
  readonly options: readonly { readonly value: T; readonly label: string }[];
  readonly onChange: (value: T) => void;
}

/** A small segmented choice between a few named views or modes. */
export function Choice<T extends string>({ label, value, options, onChange }: ChoiceProps<T>) {
  return (
    <div className={styles.choice} role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** A readout of one derived quantity, such as an angle sum or a total energy. */
export function Readout({ label, value, tone }: { readonly label: string; readonly value: string; readonly tone?: "plain" | "invariant" }) {
  return (
    <div className={styles.readout} data-tone={tone ?? "plain"}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

/**
 * A host (the app shell) can offer an element for sandbox controls. When it does,
 * `Sandbox` fills the host's stage area and moves its controls into that element,
 * so visuals work both standalone and inside the dashboard without changes.
 */
export const InspectorSlot = createContext<HTMLElement | null>(null);

/** Lays out a sandbox: the stage, then its controls. Docks into the host's inspector when one is offered. */
export function Sandbox({ stage, children }: { readonly stage: ReactNode; readonly children: ReactNode }) {
  const slot = useContext(InspectorSlot);
  if (slot) {
    return (
      <>
        <div className={styles.dockedStage}>{stage}</div>
        {createPortal(<div className={styles.sandboxPanel}>{children}</div>, slot)}
      </>
    );
  }
  return (
    <div className={styles.sandbox}>
      <div className={styles.sandboxStage}>{stage}</div>
      <div className={styles.sandboxPanel}>{children}</div>
    </div>
  );
}
