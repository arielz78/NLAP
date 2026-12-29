import { NextResponse } from "next/server";

import { BuildWeekError, torontoDate } from "@/lib/server/build-week";
import { startConfirm } from "@/lib/server/confirm-issue";
import {
  loadPostgresConfirmStatus,
  loadPostgresSubmissionIssueDate,
  WorkspaceUnavailableError,
} from "@/lib/server/workspace-store";
import { submissionIdSchema } from "@/lib/validation";
import { isPastIssue, PastIssueError } from "@/lib/weeks";

export const dynamic = "force-dynamic";

// Signed-in only: proxy.ts guards every /api route.

type Params = { params: Promise<{ submissionId: string }> };

/** The Confirm job's latest receipt for this submission, for the page to poll. */
export async function GET(_request: Request, { params }: Params) {
  const submissionId = submissionIdSchema.safeParse((await params).submissionId);
  if (!submissionId.success) {
    return NextResponse.json({ error: "Invalid submission identifier" }, { status: 400 });
  }
  try {
    return NextResponse.json({ confirm: await loadPostgresConfirmStatus(submissionId.data) });
  } catch (error) {
    return failure(error, "The draft status could not be read.");
  }
}

/** Retry: starts the Confirm job again for this submission's issue. */
export async function POST(_request: Request, { params }: Params) {
  const submissionId = submissionIdSchema.safeParse((await params).submissionId);
  if (!submissionId.success) {
    return NextResponse.json({ error: "Invalid submission identifier" }, { status: 400 });
  }
  try {
    const issueDate = await loadPostgresSubmissionIssueDate(submissionId.data);
    if (!issueDate) {
      return NextResponse.json({ error: "Submission not found." }, { status: 404 });
    }
    if (isPastIssue(issueDate, torontoDate(new Date()))) {
      return NextResponse.json({ error: new PastIssueError().message }, { status: 409 });
    }
    const confirm = await loadPostgresConfirmStatus(submissionId.data);
    if (confirm?.status === "started") {
      return NextResponse.json({ error: "The draft is already being written." }, { status: 409 });
    }
    if (confirm?.status === "succeeded") {
      return NextResponse.json({ error: "The draft is already in Beehiiv." }, { status: 409 });
    }
    await startConfirm(issueDate);
    // Server time, so the page can tell the new job's receipts from the failed run's.
    return NextResponse.json(
      { issueDate, started: true, retriedAt: new Date().toISOString() },
      { status: 202 },
    );
  } catch (error) {
    return failure(error, "The draft could not be started.");
  }
}

function failure(error: unknown, fallback: string) {
  if (error instanceof BuildWeekError) {
    console.error("Confirm:", error.message);
    return NextResponse.json({ error: error.message }, { status: 503 });
  }
  if (error instanceof WorkspaceUnavailableError) {
    return NextResponse.json({ error: "The production workspace is unavailable." }, { status: 503 });
  }
  console.error("Confirm:", error);
  return NextResponse.json({ error: fallback }, { status: 500 });
}
