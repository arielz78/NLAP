import { afterEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const call = (authorization?: string) =>
  GET(new Request("https://console.test/api/cron/build-week", { headers: authorization ? { authorization } : {} }));

describe("the timer's route has no login, so it guards itself", () => {
  it("refuses without the right secret and never contacts GitHub", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    vi.stubEnv("CRON_SECRET", "a-long-enough-secret");
    expect((await call()).status).toBe(401);
    expect((await call("Bearer wrong")).status).toBe(401);
    vi.stubEnv("CRON_SECRET", "");
    expect((await call("Bearer ")).status).toBe(401);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
