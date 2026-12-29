/**
 * The console's week tabs: this week's issue and the next one, each built on its own.
 * Dates are YYYY-MM-DD; `today` is Toronto's date. Pure, so page and API share it.
 *
 * Why one week ahead and not more: a build freezes its events. Of the 60 final picks in the issues of
 * 2026-12-10 to 12-31, all were collected 7 days before the issue date, 50 at 14 days and 29 at 21; and an
 * early build cannot avoid repeating events from issues that are not published yet.
 */

/** One published build of an issue, with the state of its current draft. */
export interface BuildRow {
  issueDate: string;
  buildId: string;
  buildVersion: number;
  draftStatus: "draft" | "submitted" | null;
}

export interface Week {
  issueDate: string;
  /** The issue's newest build, or null when it has not been built. */
  buildId: string | null;
  submitted: boolean;
}

const WEEKS_AHEAD = 1;
/** The usual build is 8 days before the issue; past this many, warn that events are still being posted. */
const USUAL_BUILD_DAYS = 10;

export class PastIssueError extends Error {
  constructor() {
    super("This issue's publish day has passed, so it can't be changed.");
  }
}

export function addDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

/** An issue stays editable through its own publish day (Thursday). */
export function isPastIssue(issueDate: string, today: string): boolean {
  return issueDate < today;
}

/** The issues with a tab, which are also the ones that can be built: the coming Thursday (today counts) onward. */
export function openIssueDates(today: string): string[] {
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const coming = addDays(today, (4 - weekday + 7) % 7);
  return Array.from({ length: WEEKS_AHEAD + 1 }, (_, index) => addDays(coming, index * 7));
}

export function isEarlyBuild(issueDate: string, today: string): boolean {
  return issueDate > addDays(today, USUAL_BUILD_DAYS);
}

export function listWeeks(rows: BuildRow[], today: string): Week[] {
  return openIssueDates(today).map((issueDate) => {
    const newest = rows
      .filter((row) => row.issueDate === issueDate)
      .sort((a, b) => b.buildVersion - a.buildVersion)[0];
    return {
      issueDate,
      buildId: newest?.buildId ?? null,
      submitted: newest?.draftStatus === "submitted",
    };
  });
}

/** The week to open: the one asked for, else the earliest still to submit, else the last one. */
export function chooseWeek(weeks: Week[], requested?: string): Week {
  return (
    weeks.find((week) => week.issueDate === requested) ??
    weeks.find((week) => !week.submitted) ??
    weeks[weeks.length - 1]
  );
}
