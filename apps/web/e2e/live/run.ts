import { fileURLToPath } from "node:url";
import { writeResult } from "./result";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const web = fileURLToPath(new URL("../../", import.meta.url));
const compose = ["docker", "compose", "-f", "apps/web/e2e/live/compose.yaml"];
const env = {
  ...process.env,
  APP_ENV: "test",
  DATABASE_URL: "postgres://fasticket:local-fe01-test@127.0.0.1:55432/fasticket_fe01_e2e",
  CORS_ORIGINS: "http://127.0.0.1:6174",
};
let active: ReturnType<typeof Bun.spawn> | undefined;
async function run(command: string[], cwd = root) {
  active = Bun.spawn(command, { cwd, env, stdout: "inherit", stderr: "inherit" });
  const code = await active.exited;
  active = undefined;
  if (code !== 0) throw new Error(`Live verification failed: ${command[0]} exited ${code}`);
}
process.on("SIGINT", () => active?.kill());
process.on("SIGTERM", () => active?.kill());
try {
  await run([...compose, "down", "--remove-orphans"]);
  await run([...compose, "up", "-d", "--wait", "db"]);
  await run(["bun", "run", "--cwd", "apps/api", "db:migrate"]);
  await run(["bun", "apps/api/src/shared/db/seed.ts"]);
  await run(["bun", "apps/web/e2e/live/repository.ts", "setup"]);
  await run(
    [
      "bun",
      "node_modules/@playwright/test/cli.js",
      "test",
      "--config",
      "playwright.live.config.ts",
    ],
    web,
  );
  await writeResult("FE-S1-04");
} finally {
  await run([...compose, "down", "--remove-orphans"]);
}
