import type { ComponentProps } from "react";
import { Plate } from "../iso/react/draw";
import "../iso/iso.css";
import "./figure.css";

interface FigureCardProps extends ComponentProps<typeof Plate> {
  /** The figure's own class, for its scoped tokens (for example `gb`). */
  className?: string;
}

/**
 * The framed card every crafted figure sits in: the kit's plate (figure number, title,
 * hint, live readout, legend and caption) in the app's dark theme and fonts.
 */
export function FigureCard({ className, ...plate }: FigureCardProps) {
  return (
    <div className={className ? `iso mxf ${className}` : "iso mxf"}>
      <Plate {...plate} />
    </div>
  );
}
