import { Route, Router } from "@solidjs/router";
import { QueryClient, QueryClientProvider } from "@tanstack/solid-query";
import { For, type Component } from "solid-js";
import { Shell } from "./components/shell";
import Login from "./routes/Login";

const queryClient = new QueryClient();
export interface FeatureRoute { path: string; component: Component }
const features = import.meta.glob<{ default: FeatureRoute }>("./features/*/route.tsx", { eager: true });

function NotFound() {
  return (
    <main class="flex min-h-screen items-center justify-center bg-slate-50">
      <p class="text-sm text-slate-600">404 — Page not found</p>
    </main>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Router>
        <Route path="/" component={Shell}>
          <Route path="/" component={() => <section><h1>Fasticket</h1><p>Pilih menu untuk melanjutkan.</p></section>} />
          <For each={Object.values(features)}>{feature => <Route path={feature.default.path} component={feature.default.component}/>}</For>
        </Route>
        <Route path="/login" component={Login} />
        <Route path="*" component={NotFound} />
      </Router>
    </QueryClientProvider>
  );
}
