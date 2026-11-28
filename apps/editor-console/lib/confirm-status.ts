/**
 * The Confirm job's state for one submission (Decision_Log §117). The runner appends rows to
 * submission_receipts; the console only reads the latest one. Shared by the server and the page.
 */

export type ConfirmReceiptStatus = "started" | "succeeded" | "failed";

export interface ConfirmStatus {
  status: ConfirmReceiptStatus;
  /** "blurbs_saved" | "draft_filled", as the runner writes it. */
  step: string | null;
  /** Copy-rule misses, e.g. "Families slot 3: title 8 words". */
  warnings: string[];
  error: string | null;
  beehiivPostId: string | null;
  /** When the runner wrote this receipt (ISO). Lets a Retry tell a new receipt from the old one. */
  recordedAt: string;
}

/** No receipt this long after the submit (or a Retry) means the job never started. */
export const STARTING_GRACE_MS = 10 * 60 * 1000;

const text = (value: unknown) => (typeof value === "string" && value.trim() ? value : null);

export function receiptToConfirmStatus(
  row:
    | {
        status: ConfirmReceiptStatus;
        details: Record<string, unknown> | null;
        recorded_at: string | Date;
      }
    | undefined,
): ConfirmStatus | null {
  if (!row) return null;
  const details = row.details ?? {};
  return {
    status: row.status,
    step: text(details.step),
    warnings: Array.isArray(details.warnings)
      ? details.warnings.filter((item): item is string => typeof item === "string")
      : [],
    error: text(details.error),
    beehiivPostId: text(details.beehiivPostId),
    recordedAt: new Date(row.recorded_at).toISOString(),
  };
}

export interface ConfirmView {
  tone: "running" | "ready" | "failed";
  label: string;
  warnings: string[];
  canRetry: boolean;
  /** True once the job has finished either way (or never started): nothing more to poll for. */
  settled: boolean;
}

export function confirmView(
  confirm: ConfirmStatus | null,
  context: { submittedAt: string; now: number | null; dispatchFailed?: boolean },
): ConfirmView {
  if (!confirm) {
    const late =
      context.now !== null &&
      context.now - Date.parse(context.submittedAt) > STARTING_GRACE_MS;
    return context.dispatchFailed || late
      ? { tone: "failed", label: "Draft not started", warnings: [], canRetry: true, settled: true }
      : { tone: "running", label: "Starting…", warnings: [], canRetry: false, settled: false };
  }
  const warnings = confirm.warnings;
  if (confirm.status === "succeeded")
    return { tone: "ready", label: "Draft ready in Beehiiv", warnings, canRetry: false, settled: true };
  if (confirm.status === "failed")
    return {
      tone: "failed",
      label: `Draft failed — ${confirm.error ?? "no reason given"}`,
      warnings,
      canRetry: true,
      settled: true,
    };
  return { tone: "running", label: "Writing blurbs…", warnings, canRetry: false, settled: false };
}
