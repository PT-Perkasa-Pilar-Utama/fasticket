import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { expect, test } from "@playwright/test";

const execute = promisify(execFile);
test("a second invocation cannot acquire ownership or interrupt the active database (review F3)", async ({
  request,
}) => {
  const before = await request.get("http://127.0.0.1:3301/readyz");
  expect(before.status()).toBe(200);
  expect(await before.json()).toEqual({ status: "ready" });
  let failure: { code?: unknown; stderr?: string } | undefined;
  try {
    await execute("bun", ["e2e/live/run.ts"], { env: process.env, timeout: 15000 });
  } catch (error) {
    failure = error as { code?: unknown; stderr?: string };
  }
  expect(failure?.code).toBe(1);
  expect(failure?.stderr).toContain("LIVE_RUN_UNAVAILABLE");
  expect(failure?.stderr).toContain("already in use");
  expect(failure?.stderr).toContain("fasticket-live-verification-lock");
  const after = await request.get("http://127.0.0.1:3301/readyz");
  expect(after.status()).toBe(200);
  expect(await after.json()).toEqual({ status: "ready" });
});
