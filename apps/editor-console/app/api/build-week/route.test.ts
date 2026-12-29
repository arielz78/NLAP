import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "./route";

describe("POST /api/build-week", () => {
  let dispatched: unknown[];

  beforeEach(() => {
    dispatched = [];
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-28T17:00:00Z")); // Monday
    vi.stubEnv("GITHUB_DISPATCH_TOKEN", "t");
    vi.stubGlobal("fetch", async (_url: string, init?: RequestInit) => {
      if (init?.method !== "POST") return Response.json({ workflow_runs: [] });
      dispatched.push(JSON.parse(String(init.body)).inputs.issue_date);
      return new Response(null, { status: 204 });
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  const post = (body?: unknown) =>
    POST(new Request("http://console.test/api/build-week", {
      method: "POST",
      body: body === undefined ? undefined : JSON.stringify(body),
    }));

  it("builds the week asked for", async () => {
    expect((await post({ issueDate: "2027-01-07" })).status).toBe(202);
    expect(dispatched).toEqual(["2027-01-07"]);
  });
  it("refuses any other date", async () => {
    for (const issueDate of ["2026-12-24", "2027-01-14", "2027-01-06", 7]) {
      expect((await post({ issueDate })).status).toBe(400);
    }
    expect(dispatched).toEqual([]);
  });
  it("keeps the old date rule for a page that sends no date", async () => {
    await post();
    expect(dispatched).toEqual(["2026-12-31"]);
  });
});
