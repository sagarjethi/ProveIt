import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/newsreader";
import "@fontsource-variable/jetbrains-mono";
import "./kit/kit.css";
import "./styles.css";
import { App } from "./App";
import { initMotion } from "./kit/motion-init";

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Motion reads the rendered markup, so it starts on the next frame. A failure leaves the static page.
requestAnimationFrame(() => {
  initMotion().catch(() => document.documentElement.classList.remove("is-loading"));
});
