import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import Lenis from "lenis";

/**
 * The kit's motion.js reads GSAP, its plugins and Lenis from window and wires every
 * data-animate attribute on the page, so it runs once, after React has rendered.
 */
export async function initMotion(): Promise<void> {
  Object.assign(window, { gsap, ScrollTrigger, SplitText, Lenis });
  await import("./motion.js");
}
