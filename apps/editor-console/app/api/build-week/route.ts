import { NextResponse } from "next/server";

import {
  BuildWeekError,
  latestRun,
  nextIssueDate,
  runSteps,
  startBuild,
  torontoDate,
} from "@/lib/server/build-week";
import { openIssueDates } from "@/lib/weeks";

export const dynamic = "force-dynamic";

// Signed-in only: proxy.ts guards every /api route.

export async function GET() {
  try {
    const run = await latestRun();
    return NextResponse.json({
      issueDate: nextIssueDate(torontoDate(new Date())),
      run,
      steps: run ? await runSteps(run.id) : [],
    });
  } catch (error) {
    return failure(error);
  }
}

/** Body: { issueDate }, one of the weeks with a tab. A page from before the tabs sends none. */
export async function POST(request: Request) {
  try {
    const today = torontoDate(new Date());
    const body = (await request.json().catch(() => null)) as { issueDate?: unknown } | null;
    const issueDate = body?.issueDate ?? nextIssueDate(today);
    if (typeof issueDate !== "string" || !openIssueDates(today).includes(issueDate)) {
      return NextResponse.json(
        { error: "Only this week's and next week's issues can be built. Reload the page." },
        { status: 400 },
      );
    }
    const run = await latestRun();
    if (run && run.status !== "completed") {
      return NextResponse.json({ error: "A build is already running." }, { status: 409 });
    }
    await startBuild(issueDate);
    return NextResponse.json({ issueDate, started: true }, { status: 202 });
  } catch (error) {
    return failure(error);
  }
}

function failure(error: unknown) {
  const known = error instanceof BuildWeekError;
  if (!known) console.error("Build week:", error);
  return NextResponse.json(
    { error: known ? error.message : "The build could not be started." },
    { status: known ? 503 : 500 },
  );
}
