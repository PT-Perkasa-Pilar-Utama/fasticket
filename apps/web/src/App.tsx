import { Route, Router } from "@solidjs/router";
import { QueryClient, QueryClientProvider } from "@tanstack/solid-query";
import Dashboard from "./routes/Dashboard";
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
        <Route path="/" component={Dashboard} />
        <Route path="/login" component={Login} />
        <Route path="*" component={NotFound} />
      </Router>
    </QueryClientProvider>
  );
}
