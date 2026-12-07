import { describe, expect, it } from "bun:test";
import { app } from "../src/app";

describe("health endpoints", () => {
  it("returns ok from /healthz", async () => {
    const response = await app.handle(new Request("http://localhost/healthz"));
    expect(response.status).toBe(200);
    const body = (await response.json()) as { status: string };
    expect(body.status).toBe("ok");
  });

  it("returns 404 for an unknown route", async () => {
    const response = await app.handle(new Request("http://localhost/nope"));
    expect(response.status).toBe(404);
  });
});
