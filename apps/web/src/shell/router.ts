import { useSyncExternalStore } from "react";
import { isProblemId, type ProblemId } from "../problems/catalog";

export const MODES = ["explain", "explore", "break-it", "play", "solve"] as const;
export type Mode = (typeof MODES)[number];

export type Route =
  | { readonly page: "gallery" }
  | { readonly page: "how" }
  | { readonly page: "resources" }
  | { readonly page: "challenges" }
  | { readonly page: "problem"; readonly id: ProblemId; readonly mode: Mode };

/** Routes live in the hash so the app works from any static file server. */
export function parseRoute(hash: string): Route {
  const [path = ""] = hash.replace(/^#/, "").split("?");
  const [, kind, id, mode] = path.split("/");
  if (kind === "p" && id && isProblemId(id)) {
    const known = (MODES as readonly string[]).includes(mode ?? "") ? (mode as Mode) : "explain";
    return { page: "problem", id, mode: known };
  }
  if (kind === "how") return { page: "how" };
  if (kind === "resources") return { page: "resources" };
  if (kind === "challenges") return { page: "challenges" };
  return { page: "gallery" };
}

export function hrefFor(route: Route): string {
  if (route.page === "problem") return `#/p/${route.id}/${route.mode}`;
  return route.page === "gallery" ? "#/" : `#/${route.page}`;
}

const subscribe = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash, () => "");
  return parseRoute(hash);
}

/** Optional start time in seconds from a link such as `#/p/<id>/explain?t=25`, so a moment can be shared. */
export function startTimeFromHash(hash: string): number | undefined {
  const value = new URLSearchParams(hash.split("?")[1] ?? "").get("t");
  const seconds = value === null ? Number.NaN : Number(value);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds : undefined;
}
