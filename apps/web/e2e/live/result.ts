type TestResult = { status: string; duration: number };
type Suite = {
  specs?: { title: string; tests: { results: TestResult[] }[] }[];
  suites?: Suite[];
};
type Report = {
  suites: Suite[];
  stats: Record<string, string | number>;
  errors: { message: string }[];
};
function collect(suite: Suite): { title: string; status?: string; durationMs?: number }[] {
  const specs = (suite.specs ?? []).flatMap((spec) =>
    spec.tests.map((test) => ({
      title: spec.title,
      status: test.results.at(-1)?.status,
      durationMs: test.results.at(-1)?.duration,
    })),
  );
  return [...specs, ...(suite.suites ?? []).flatMap(collect)];
}
export async function writeResult() {
  const report: Report = await Bun.file(
    new URL("../../test-results/live-results.json", import.meta.url),
  ).json();
  const summary = {
    command: "bun run --cwd apps/web test:e2e:live",
    backendBaseline: "1442e9e",
    database: "PostgreSQL 17 in an isolated disposable container",
    authBoundary:
      "Seeded real hashed sessions; test-only auth/me transport. Users, roles and divisions delegate to the production app.",
    stats: report.stats,
    errors: report.errors.map((error) => error.message),
    tests: report.suites.flatMap(collect),
  };
  await Bun.write(
    new URL("../../../../docs/evidence/FE-S1-01-live-result.json", import.meta.url),
    JSON.stringify(summary, null, 2) + "\n",
  );
}
