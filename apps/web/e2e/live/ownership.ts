const lockName = "fasticket-live-verification-lock";
export async function acquireRunLock(owner: string): Promise<string> {
  const child = Bun.spawn(
    [
      "docker",
      "create",
      "--name",
      lockName,
      "--label",
      `fasticket.live.owner=${owner}`,
      "postgres:17-alpine",
    ],
    { stdout: "pipe", stderr: "pipe" },
  );
  const [output, error, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  if (code !== 0)
    throw new Error(
      `LIVE_RUN_UNAVAILABLE: exclusive Docker lock not acquired. Another run may be active; no Compose resources were touched. ${error.trim()}`,
    );
  return output.trim();
}
export async function releaseRunLock(id: string): Promise<void> {
  const child = Bun.spawn(["docker", "rm", id], { stdout: "ignore", stderr: "inherit" });
  if ((await child.exited) !== 0)
    throw new Error("Failed to release this invocation's Docker lock");
}
