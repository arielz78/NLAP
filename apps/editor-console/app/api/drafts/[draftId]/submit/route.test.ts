import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const submitPostgresDraft = vi.fn();

vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: vi.fn(),
}));
vi.mock("@/lib/server/notify-submission", () => ({ notifySubmission: vi.fn() }));
vi.mock("@/lib/server/workspace-store", () => ({
  submitPostgresDraft,
  StaleDraftError: class StaleDraftError extends Error {},
  WorkspaceUnavailableError: class WorkspaceUnavailableError extends Error {},
}));

const { POST } = await import("./route");

const draftId = "20000000-0000-4000-8000-000000000001";
const result = {
  draft: { id: draftId, status: "submitted" },
  event: { type: "submit" },
  submission: { submissionId: "30000000-0000-4000-8000-000000000001", issueDate: "2026-12-03" },
};

function submit() {
  return POST(
    new Request(`http://console.test/api/drafts/${draftId}/submit`, {
      method: "POST",
      body: JSON.stringify({
        expectedRevision: 4,
        clientEventId: "40000000-0000-4000-8000-000000000001",
        occurredAt: "2026-11-28T15:00:00.000Z",
      }),
    }),
    { params: Promise.resolve({ draftId }) },
  );
}

describe("POST /api/drafts/:id/submit", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubEnv("GITHUB_DISPATCH_TOKEN", "t");
    vi.stubGlobal("fetch", fetchMock);
    submitPostgresDraft.mockReset();
    fetchMock.mockReset();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("starts the confirm workflow for the submitted issue date", async () => {
    submitPostgresDraft.mockResolvedValue(result);
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    const response = await submit();

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(
      "https://api.github.com/repos/arielz78/NLAP/actions/workflows/confirm-issue.yml/dispatches",
    );
    expect(JSON.parse(init.body)).toEqual({ ref: "master", inputs: { issue_date: "2026-12-03" } });
    expect(await response.json()).toMatchObject({ ...result, confirmDispatch: { started: true } });
  });

  it("keeps the submit successful when the dispatch fails", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    submitPostgresDraft.mockResolvedValue(result);
    fetchMock.mockResolvedValue(new Response(null, { status: 500 }));

    const response = await submit();

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.submission).toEqual(result.submission);
    expect(body.confirmDispatch).toEqual({
      started: false,
      error: "GitHub did not start the draft (HTTP 500).",
    });
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it("keeps the submit successful when the dispatch throws", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    submitPostgresDraft.mockResolvedValue(result);
    fetchMock.mockRejectedValue(new Error("offline"));

    const response = await submit();

    expect(response.status).toBe(200);
    expect((await response.json()).confirmDispatch).toEqual({ started: false, error: "offline" });
    errorSpy.mockRestore();
  });

  it("does not start a second job when the submit is a replay", async () => {
    submitPostgresDraft.mockResolvedValue({ ...result, replayed: true });

    const response = await submit();

    expect(response.status).toBe(200);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not dispatch when the submit itself fails", async () => {
    submitPostgresDraft.mockRejectedValue(new Error("This revision has already been submitted."));

    const response = await submit();

    expect(response.status).toBe(500);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
