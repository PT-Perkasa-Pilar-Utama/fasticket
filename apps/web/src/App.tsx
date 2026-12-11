import { Navigate, Route, Router } from "@solidjs/router";
import { QueryClientProvider } from "@tanstack/solid-query";
import { For } from "solid-js";
import { Shell } from "./components/shell";
import { features } from "./lib/feature-routes";
import { queryClient } from "./lib/query-client";
import Dashboard from "./routes/Dashboard";
import ForgotPassword from "./routes/ForgotPassword";
import Login from "./routes/Login";
import Register from "./routes/Register";
import ResetPassword from "./routes/ResetPassword";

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
        <Route
          path="/tickets/new"
          component={() => (
            <Navigate
              href={features.some((feature) => feature.path === "/tickets") ? "/tickets" : "/"}
            />
          )}
        />
        <Route path="/" component={Shell}>
          <Route path="/" component={Dashboard} />
          <For each={features}>
            {(feature) => <Route path={feature.path} component={feature.component} />}
          </For>
        </Route>
        <Route path="/login" component={Login} />
        <Route path="/register" component={Register} />
        <Route path="/forgot-password" component={ForgotPassword} />
        <Route path="/reset-password" component={ResetPassword} />
        <Route path="*" component={NotFound} />
      </Router>
    </QueryClientProvider>
  );
}
