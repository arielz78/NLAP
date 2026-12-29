import { BuildWeekButton } from "@/components/build-week-button";
import { weekDay, WeekSwitcher } from "@/components/week-switcher";
import type { Week } from "@/lib/weeks";

/** A week with no slate yet: its tab, and the Build button in the middle of the page. */
export function UnbuiltWeek({
  weeks,
  issueDate,
  early,
}: {
  weeks: Week[];
  issueDate: string;
  early: boolean;
}) {
  return (
    <main className="console-shell">
      <header className="topbar">
        <div className="brand-lockup">
          <div className="brand-mark">VB</div>
          <div>
            <span className="brand-name">Vaughan Brief</span>
            <span className="brand-product">Editor console</span>
          </div>
        </div>
      </header>
      <WeekSwitcher weeks={weeks} shownIssueDate={issueDate} />
      <section className="unbuilt-week">
        <h1>The {weekDay(issueDate)} issue isn’t built yet.</h1>
        <p className="heading-copy">
          Building collects the events and picks a slate. It takes about 7 minutes.
        </p>
        {early && (
          <p className="heading-copy">
            It’s early for this one: events posted after you build won’t be in it.
          </p>
        )}
        <BuildWeekButton target={{ issueDate, built: false }} />
      </section>
    </main>
  );
}
