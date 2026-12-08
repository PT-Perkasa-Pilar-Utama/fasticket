type TestResult = { status: string; duration: number };
type Suite = { specs?: { title: string; tests: { results: TestResult[] }[] }[]; suites?: Suite[] };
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
export async function writeResults() {
  const report: Report = await Bun.file(
    new URL("../../test-results/live-results.json", import.meta.url),
  ).json();
  const tests = report.suites.flatMap(collect);
  const summary = {
    command: "bun run --cwd apps/web test:e2e:live",
    backendBaseline: "8c4d0bb",
    database: "PostgreSQL 17, invocation-owned Compose project under exclusive Docker lock",
    authBoundary:
      "Real PostgreSQL cookie sessions and production auth/me, feature routes and authorization.",
    stats: report.stats,
    errors: report.errors.map((e) => e.message),
    tests,
  };
  const cards = [
    ...new Set(
      tests.flatMap((test) =>
        [...test.title.matchAll(/AC-(\d+)\./g)].map((match) => `FE-S1-${match[1]}`),
      ),
    ),
  ];
  for (const card of cards)
    await Bun.write(
      new URL(`../../../../docs/evidence/${card}-live-result.json`, import.meta.url),
      `${JSON.stringify(summary, null, 2)}\n`,
    );
}
