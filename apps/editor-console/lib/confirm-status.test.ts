import { describe, expect, it } from "vitest";

import { confirmView, receiptToConfirmStatus, STARTING_GRACE_MS } from "./confirm-status";

const submittedAt = "2026-11-28T15:00:00.000Z";
const soon = Date.parse(submittedAt) + 60_000;

describe("receiptToConfirmStatus", () => {
  it("reads step, warnings, error and Beehiiv post id from details", () => {
    expect(
      receiptToConfirmStatus({
        status: "failed",
        details: {
          step: "blurbs_saved",
          warnings: ["Families slot 3: title 8 words", 7, null],
          error: "Beehiiv answered 500",
          beehiivPostId: "post_1",
        },
        recorded_at: "2026-11-28T15:02:00Z",
      }),
    ).toEqual({
      status: "failed",
      step: "blurbs_saved",
      warnings: ["Families slot 3: title 8 words"],
      error: "Beehiiv answered 500",
      beehiivPostId: "post_1",
      recordedAt: "2026-11-28T15:02:00.000Z",
    });
  });

  it("fills blanks when details are empty", () => {
    expect(
      receiptToConfirmStatus({ status: "started", details: {}, recorded_at: new Date(soon) }),
    ).toEqual({
      status: "started",
      step: null,
      warnings: [],
      error: null,
      beehiivPostId: null,
      recordedAt: new Date(soon).toISOString(),
    });
  });

  it("returns null for no receipt", () => {
    expect(receiptToConfirmStatus(undefined)).toBeNull();
  });
});

describe("confirmView", () => {
  const base = {
    step: null,
    warnings: [],
    error: null,
    beehiivPostId: null,
    recordedAt: "2026-11-28T15:02:00.000Z",
  };

  it("no receipt yet after a submit is Starting…", () => {
    expect(confirmView(null, { submittedAt, now: soon })).toMatchObject({
      tone: "running",
      label: "Starting…",
      canRetry: false,
      settled: false,
    });
  });

  it("a failed dispatch is Draft not started, with Retry", () => {
    expect(confirmView(null, { submittedAt, now: soon, dispatchFailed: true })).toMatchObject({
      tone: "failed",
      label: "Draft not started",
      canRetry: true,
    });
  });

  it("no receipt long after the submit is also Draft not started", () => {
    expect(
      confirmView(null, { submittedAt, now: Date.parse(submittedAt) + STARTING_GRACE_MS + 1 }),
    ).toMatchObject({ tone: "failed", label: "Draft not started", canRetry: true });
  });

  it("started is Writing blurbs…", () => {
    expect(confirmView({ ...base, status: "started" }, { submittedAt, now: soon })).toMatchObject({
      tone: "running",
      label: "Writing blurbs…",
      canRetry: false,
      settled: false,
    });
  });

  it("succeeded is Draft ready in Beehiiv", () => {
    expect(
      confirmView({ ...base, status: "succeeded" }, { submittedAt, now: soon }),
    ).toMatchObject({ tone: "ready", label: "Draft ready in Beehiiv", canRetry: false, settled: true });
  });

  it("failed names the error and offers Retry", () => {
    expect(
      confirmView({ ...base, status: "failed", error: "Beehiiv answered 500" }, { submittedAt, now: soon }),
    ).toMatchObject({
      tone: "failed",
      label: "Draft failed — Beehiiv answered 500",
      canRetry: true,
      settled: true,
    });
  });

  it("passes the warnings through", () => {
    const warnings = ["Families slot 3: title 8 words"];
    expect(
      confirmView({ ...base, status: "succeeded", warnings }, { submittedAt, now: soon }).warnings,
    ).toEqual(warnings);
  });
});
