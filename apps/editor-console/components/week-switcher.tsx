import type { Week } from "@/lib/weeks";

const dayFormatter = new Intl.DateTimeFormat("en-CA", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
export const weekDay = (date: string) => dayFormatter.format(new Date(`${date}T00:00:00Z`));

const weekState = (week: Week) =>
  week.submitted ? "Submitted" : week.buildId ? "To submit" : "Not built";

/**
 * One tab per week. Full page loads, not next/link: a prefetch would open a new week's draft
 * before anyone chose it, and each week must start from its own saved state.
 */
export function WeekSwitcher({
  weeks,
  shownIssueDate,
}: {
  weeks: Week[];
  shownIssueDate: string;
}) {
  if (weeks.length === 0) return null;
  return (
    <nav className="week-switcher" aria-label="Weeks">
      {weeks.map((week) => (
        <a
          key={week.issueDate}
          href={`/?week=${week.issueDate}`}
          className={week.buildId ? undefined : "not-built"}
          aria-current={week.issueDate === shownIssueDate ? "page" : undefined}
        >
          <strong>{weekDay(week.issueDate)}</strong>
          <small>{weekState(week)}</small>
        </a>
      ))}
    </nav>
  );
}
