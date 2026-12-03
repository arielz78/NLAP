import { NextResponse } from "next/server";

import { BuildWeekError, isCronRequest, startScheduledBuild } from "@/lib/server/build-week";

export const dynamic = "force-dynamic";

// Called by Vercel's timer (vercel.json), which has no login: proxy.ts lets this one path through and
// the CRON_SECRET check below is what guards it. Two calls each Wednesday; the second does nothing
// when the first one worked.

export async function GET(request: Request) {
  if (!isCronRequest(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "Not allowed." }, { status: 401 });
  }
  try {
    return NextResponse.json(await startScheduledBuild(new Date()));
  } catch (error) {
    console.error("Scheduled build:", error);
    const message = error instanceof BuildWeekError ? error.message : "The build could not be started.";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
