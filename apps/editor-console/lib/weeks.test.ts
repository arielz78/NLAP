import { describe, expect, it } from "vitest";

import { type BuildRow, chooseWeek, isEarlyBuild, isPastIssue, listWeeks, openIssueDates } from "./weeks";

const row = (
  issueDate: string,
  draftStatus: BuildRow["draftStatus"] = "submitted",
  buildVersion = 1,
): BuildRow => ({ issueDate, buildId: `${issueDate}-v${buildVersion}`, buildVersion, draftStatus });
const monday = "2026-12-28";

describe("openIssueDates", () => {
  it.each([
    ["2026-12-28", ["2026-12-31", "2027-01-07"]], // Monday
    ["2026-12-31", ["2026-12-31", "2027-01-07"]], // publish day still counts
    ["2027-01-01", ["2027-01-07", "2027-01-14"]], // Friday
  ])("on %s", (today, expected) => {
    expect(openIssueDates(today)).toEqual(expected);
  });
});

it("keeps an issue live through its publish day", () => {
  expect(isPastIssue("2026-12-31", "2026-12-31")).toBe(false);
  expect(isPastIssue("2026-12-31", "2027-01-01")).toBe(true);
});

it("calls a build early only past the usual lead", () => {
  expect(isEarlyBuild("2027-01-07", monday)).toBe(false);
  expect(isEarlyBuild("2027-01-14", monday)).toBe(true);
});

describe("listWeeks", () => {
  it("always gives two tabs, blank where nothing is built, and no past weeks", () => {
    expect(listWeeks([row("2026-12-24"), row("2026-12-31")], monday)).toEqual([
      { issueDate: "2026-12-31", buildId: "2026-12-31-v1", submitted: true },
      { issueDate: "2027-01-07", buildId: null, submitted: false },
    ]);
  });
  it("shows an issue's newest build", () => {
    const [week] = listWeeks([row("2026-12-31", "submitted", 1), row("2026-12-31", null, 2)], monday);
    expect(week).toMatchObject({ buildId: "2026-12-31-v2", submitted: false });
  });
});

describe("chooseWeek", () => {
  const open = (rows: BuildRow[], requested?: string) => chooseWeek(listWeeks(rows, monday), requested).issueDate;

  it("opens the week asked for, built or not", () => {
    expect(open([row("2026-12-31", "draft")], "2027-01-07")).toBe("2027-01-07");
  });
  it("keeps opening this week until it is submitted, even with next week built", () => {
    expect(open([row("2026-12-31", "draft"), row("2027-01-07", null)])).toBe("2026-12-31");
  });
  it("then moves on to next week, built or not", () => {
    expect(open([row("2026-12-31")])).toBe("2027-01-07");
  });
  it("ignores a week that has no tab", () => {
    expect(open([row("2026-12-24"), row("2026-12-31")], "2026-12-24")).toBe("2027-01-07");
  });
});
