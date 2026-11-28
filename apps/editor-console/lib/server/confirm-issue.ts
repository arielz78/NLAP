import { dispatchWorkflow } from "@/lib/server/build-week";

/**
 * Confirm (Decision_Log §117): the editor's Submit starts the confirm-issue workflow, which writes
 * the blurbs, saves them to Neon and fills the Beehiiv draft. The job reports back by appending
 * rows to submission_receipts; the console only reads them.
 */

export const CONFIRM_WORKFLOW = "confirm-issue.yml";

export async function startConfirm(
  issueDate: string,
  env: Record<string, string | undefined> = process.env,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  await dispatchWorkflow(
    CONFIRM_WORKFLOW,
    { issue_date: issueDate },
    { what: "the draft", feature: "Drafting in Beehiiv", env, fetchImpl },
  );
}

export type ConfirmDispatch = { started: true } | { started: false; error: string };

/**
 * Starts Confirm for a submission that is already saved. Never throws: a failed start must not
 * fail the submit, so it is logged and returned for the page to offer a Retry.
 */
export async function startConfirmAfterSubmit(
  issueDate: string,
  start: (issueDate: string) => Promise<void> = (date) => startConfirm(date),
): Promise<ConfirmDispatch> {
  try {
    await start(issueDate);
    return { started: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Confirm not started for ${issueDate}: ${message}`);
    return { started: false, error: message };
  }
}
