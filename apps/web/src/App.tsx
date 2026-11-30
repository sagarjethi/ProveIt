import { Gallery } from "./pages/Gallery";
import { ProblemPage } from "./pages/ProblemPage";
import { getProblem } from "./problems/catalog";
import { AppShell } from "./shell/AppShell";
import { useRoute } from "./shell/router";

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
    <AppShell>
      <Gallery />
    </AppShell>
  );
}
