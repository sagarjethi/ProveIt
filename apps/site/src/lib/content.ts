import galileo from "../../../../problems/galileo-odd-sum/pack.json";
import codon from "../../../../problems/codon-pigeonhole/pack.json";
import molecule from "../../../../problems/molecule-handshake/pack.json";
import parallax from "../../../../problems/parallax-triangle/pack.json";
import projectile from "../../../../problems/projectile-energy/pack.json";

/** Where the app lives. Set VITE_APP_URL at build time to point at another deployment. */
export const APP_URL: string =
  (import.meta.env["VITE_APP_URL"] as string | undefined) ?? "https://mathsui.vercel.app";

export const SOURCE_URL = "https://github.com/sagarjethi/ProveIt";

export function appLink(problemId?: string): string {
  return problemId ? `${APP_URL}/#/p/${problemId}/explain` : `${APP_URL}/`;
}

interface PackFields {
  readonly id: string;
  readonly title: string;
  readonly scienceHook: string;
  readonly claimPlain: string;
}

export interface Problem extends PackFields {
  readonly science: string;
  /** A token name from styles.css, so each problem keeps one colour across the page. */
  readonly tone: "orange" | "sky" | "green" | "purple" | "vermilion";
}

function fromPack(pack: PackFields, science: string, tone: Problem["tone"]): Problem {
  const { id, title, scienceHook, claimPlain } = pack;
  return { id, title, scienceHook, claimPlain, science, tone };
}

/** The five starter problems, read from the same pack files the app uses. */
export const PROBLEMS: readonly Problem[] = [
  fromPack(galileo, "Physics", "orange"),
  fromPack(codon, "Biology", "green"),
  fromPack(molecule, "Chemistry", "purple"),
  fromPack(parallax, "Astronomy", "sky"),
  fromPack(projectile, "Physics", "vermilion"),
];

const PALETTE_TONE: Record<string, Problem["tone"]> = {
  orange: "orange",
  skyBlue: "sky",
  bluishGreen: "green",
  reddishPurple: "purple",
  vermilion: "vermilion",
};

/** Galileo's claim phrase by phrase, each with the Lean term it became, from the pack's term links. */
export const GALILEO_LINKS = galileo.termLinks.map((link) => ({
  phrase: link.phrase,
  leanTerm: link.leanTerm,
  tone: PALETTE_TONE[link.palette] ?? "orange",
}));

export const GALILEO_ASSUMPTIONS: readonly string[] = galileo.hypothesesPlain;
