import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/newsreader";
import { FIGURES } from "./index";

/** Dev harness, served at /figures.html: every registered figure at phone and desktop card widths. */

const WIDTHS = [560, 390];
const only = new URLSearchParams(window.location.search).get("only");

const entries = Object.entries(FIGURES)
  .filter(([id]) => !only || id === only)
  .map(([id, load]) => ({ id, Figure: lazy(load) }));

function Harness() {
  return (
    <main style={{ display: "grid", gap: 56, padding: "32px 16px 96px", justifyItems: "center" }}>
      {entries.map(({ id, Figure }) =>
        WIDTHS.map((width) => (
          <section
            key={`${id}-${width}`}
            data-figure={id}
            data-width={width}
            style={{ width, maxWidth: "100%" }}
          >
            <p style={{ margin: "0 0 10px", color: "#9ba4bf", font: "12px system-ui, sans-serif" }}>
              {id} - {width} px
            </p>
            <Suspense fallback={null}>
              <Figure />
            </Suspense>
          </section>
        )),
      )}
    </main>
  );
}

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");

createRoot(root).render(
  <StrictMode>
    <Harness />
  </StrictMode>,
);
