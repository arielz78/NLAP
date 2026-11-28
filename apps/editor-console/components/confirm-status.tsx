"use client";

import { useEffect, useState } from "react";

import { type ConfirmStatus, type ConfirmView, confirmView } from "@/lib/confirm-status";

const POLL_MS = 15000;
const mark = { running: null, ready: "✓", failed: "✗" } as const;

/** One status line for the Confirm job, with Retry on a failure and its copy warnings under it. */
export function ConfirmStatusLine({
  view,
  retrying,
  retryError,
  onRetry,
}: {
  view: ConfirmView;
  retrying: boolean;
  retryError?: string | null;
  onRetry: () => void;
}) {
  return (
    <div className="confirm-status" role="status">
      <div className="confirm-status-line">
        <span className={`build-week-pill ${view.tone}`}>
          {view.tone === "running" ? (
            <span className="build-week-dot" aria-hidden="true" />
          ) : (
            <span aria-hidden="true">{mark[view.tone]}</span>
          )}
          {view.label}
        </span>
        {view.canRetry && (
          <button type="button" className="build-week-button" disabled={retrying} onClick={onRetry}>
            {retrying ? "Retrying…" : "Retry"}
          </button>
        )}
        {retryError && <span className="build-week-status failed">{retryError}</span>}
      </div>
      {view.warnings.length > 0 && (
        <ul className="confirm-warnings" aria-label="Copy warnings">
          {view.warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Follows the Confirm job for a submitted issue: polls its latest receipt until it finishes,
 * and re-starts the job on Retry. `dispatchFailed` is set when the submit could not start it.
 */
export function ConfirmStatusPanel({
  submissionId,
  submittedAt,
  initialConfirm,
  dispatchFailed,
}: {
  submissionId: string;
  submittedAt: string;
  initialConfirm: ConfirmStatus | null;
  dispatchFailed: boolean;
}) {
  const [confirm, setConfirm] = useState(initialConfirm);
  const [now, setNow] = useState<number | null>(null);
  const [notStarted, setNotStarted] = useState(dispatchFailed);
  // Server time of the last Retry: receipts older than it belong to the run that failed.
  const [retriedAt, setRetriedAt] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);

  const current =
    confirm && retriedAt && Date.parse(confirm.recordedAt) < Date.parse(retriedAt) ? null : confirm;
  const view = confirmView(current, {
    submittedAt: retriedAt ?? submittedAt,
    now,
    dispatchFailed: notStarted,
  });
  const polling = !view.settled;

  useEffect(() => {
    if (!polling) return;
    let alive = true;
    const load = async () => {
      try {
        const response = await fetch(`/api/submissions/${submissionId}/confirm`, { cache: "no-store" });
        const body = (await response.json()) as { confirm?: ConfirmStatus | null };
        if (!alive) return;
        if (response.ok && body.confirm !== undefined) setConfirm(body.confirm);
      } catch {
        // Keep the last known state; the next poll tries again.
      }
      if (alive) setNow(Date.now());
    };
    void load();
    const timer = window.setInterval(() => void load(), POLL_MS);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [polling, submissionId]);

  async function retry() {
    setRetrying(true);
    setRetryError(null);
    try {
      const response = await fetch(`/api/submissions/${submissionId}/confirm`, { method: "POST" });
      const body = (await response.json()) as { error?: string; retriedAt?: string };
      if (!response.ok || !body.retriedAt) throw new Error(body.error ?? "The draft could not be started.");
      setRetriedAt(body.retriedAt);
      setNotStarted(false);
    } catch (caught) {
      setRetryError(caught instanceof Error ? caught.message : "The draft could not be started.");
    } finally {
      setRetrying(false);
    }
  }

  return (
    <ConfirmStatusLine view={view} retrying={retrying} retryError={retryError} onRetry={() => void retry()} />
  );
}
