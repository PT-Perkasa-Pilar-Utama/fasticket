import { A } from "@solidjs/router";

export default function Login() {
  return (
    <main class="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <section class="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 class="text-xl font-semibold text-slate-900">Sign in to FasTicket</h1>
        <p class="mt-1 text-sm text-slate-500">Ticketing Support System — internal</p>
        <form class="mt-6 space-y-4" onSubmit={(event) => event.preventDefault()}>
          <label class="block text-sm">
            <span class="mb-1 block font-medium text-slate-700">Username</span>
            <input
              class="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-slate-500"
              name="username"
              autocomplete="username"
              required
            />
          </label>
          <label class="block text-sm">
            <span class="mb-1 block font-medium text-slate-700">Password</span>
            <input
              class="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-slate-500"
              name="password"
              type="password"
              autocomplete="current-password"
              required
            />
          </label>
          <button
            class="w-full rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700"
            type="submit"
          >
            Login
          </button>
        </form>
        <p class="mt-4 text-sm text-slate-500">
          <A class="text-slate-900 underline" href="/">
            Back to dashboard
          </A>
        </p>
      </section>
    </main>
  );
}
