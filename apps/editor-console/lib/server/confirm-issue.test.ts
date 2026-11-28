import { describe, expect, it, vi } from "vitest";

import { startConfirm, startConfirmAfterSubmit } from "./confirm-issue";

describe("startConfirm", () => {
  it("dispatches confirm-issue.yml on master with only the issue date", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    await startConfirm("2026-12-03", { GITHUB_DISPATCH_TOKEN: "t" }, fetchImpl);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe(
      "https://api.github.com/repos/arielz78/NLAP/actions/workflows/confirm-issue.yml/dispatches",
    );
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe("Bearer t");
    expect(JSON.parse(init.body)).toEqual({ ref: "master", inputs: { issue_date: "2026-12-03" } });
  });

  it("throws when GitHub does not answer 204", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response(null, { status: 422 }));
    await expect(startConfirm("2026-12-03", { GITHUB_DISPATCH_TOKEN: "t" }, fetchImpl)).rejects.toThrow(
      "GitHub did not start the draft (HTTP 422).",
    );
  });

  it("refuses without a token", async () => {
    await expect(startConfirm("2026-12-03", {}, vi.fn())).rejects.toThrow("GITHUB_DISPATCH_TOKEN");
  });
});

describe("startConfirmAfterSubmit", () => {
  it("reports a start", async () => {
    const start = vi.fn().mockResolvedValue(undefined);
    expect(await startConfirmAfterSubmit("2026-12-03", start)).toEqual({ started: true });
    expect(start).toHaveBeenCalledWith("2026-12-03");
  });

  it("never throws, and logs a failed start", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await startConfirmAfterSubmit(
      "2026-12-03",
      vi.fn().mockRejectedValue(new Error("offline")),
    );
    expect(result).toEqual({ started: false, error: "offline" });
    expect(errorSpy).toHaveBeenCalledTimes(1);
    errorSpy.mockRestore();
  });
});
