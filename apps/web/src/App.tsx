import { Navigate, Route, Router } from "@solidjs/router";
import { QueryClient, QueryClientProvider } from "@tanstack/solid-query";
import { For } from "solid-js";
import { Shell } from "./components/shell";
import { features } from "./lib/feature-routes";
import Login from "./routes/Login";

const queryClient = new QueryClient();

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
        <Route path="/tickets/new" component={() => <Navigate href="/tickets" />} />
        <Route path="/" component={Shell}>
          <Route
            path="/"
            component={() => (
              <section>
                <h1>Fasticket</h1>
                <p>Pilih menu untuk melanjutkan.</p>
              </section>
            )}
          />
          <For each={features}>
            {(feature) => <Route path={feature.path} component={feature.component} />}
          </For>
        </Route>
        <Route path="/login" component={Login} />
        <Route path="*" component={NotFound} />
      </Router>
    </QueryClientProvider>
  );
}
