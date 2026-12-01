import { lazy, Suspense } from "react";
import { Gallery } from "./pages/Gallery";
import { HowItWorks } from "./pages/HowItWorks";
import { Resources } from "./pages/Resources";
import { ProblemPage } from "./pages/ProblemPage";
import { getProblem } from "./problems/catalog";
import { AppShell } from "./shell/AppShell";
import { useRoute } from "./shell/router";

/** The challenges catalog is its own chunk, so its data never weighs on the home page. */
const ChallengesPage = lazy(() => import("./challenges"));

export function App() {
  const route = useRoute();
  if (route.page === "problem") {
    const problem = getProblem(route.id);
    return (
      <AppShell problem={problem} mode={route.mode}>
        <ProblemPage key={route.id} problem={problem} mode={route.mode} />
      </AppShell>
    );
  }
  return (
    <AppShell page={route.page}>
      {route.page === "challenges" ? (
        <Suspense fallback={null}>
          <ChallengesPage />
        </Suspense>
      ) : route.page === "how" ? (
        <HowItWorks />
      ) : route.page === "resources" ? (
        <Resources />
      ) : (
        <Gallery />
      )}
    </AppShell>
  );
}
