import { A } from "@solidjs/router";

const cards = [
  { label: "Total Tickets", value: "—" },
  { label: "Open", value: "—" },
  { label: "In Progress", value: "—" },
  { label: "Done", value: "—" },
];

export default function Dashboard() {
  return (
    <main class="min-h-screen bg-slate-50 p-8">
      <header class="flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-semibold text-slate-900">Dashboard</h1>
          <p class="text-sm text-slate-500">Foundation scaffold — feature cards land here.</p>
        </div>
        <A class="rounded-lg border border-slate-300 px-4 py-2 text-sm" href="/login">
          Login
        </A>
      </header>
      <section class="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <article class="rounded-xl border border-slate-200 bg-white p-5">
            <p class="text-sm text-slate-500">{card.label}</p>
            <p class="mt-2 text-2xl font-semibold text-slate-900">{card.value}</p>
          </article>
        ))}
      </section>
    </main>
  );
}
