import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ConfirmStatusLine } from "./confirm-status";

const render = (view: Parameters<typeof ConfirmStatusLine>[0]["view"]) =>
  renderToStaticMarkup(<ConfirmStatusLine view={view} retrying={false} onRetry={() => {}} />);

describe("ConfirmStatusLine", () => {
  it("lists every warning as plain text", () => {
    const html = render({
      tone: "ready",
      label: "Draft ready in Beehiiv",
      warnings: ["Families slot 3: title 8 words", "Couples slot 1: CTA 5 words"],
      canRetry: false,
      settled: true,
    });
    expect(html).toContain("Draft ready in Beehiiv");
    expect(html).toContain("<li>Families slot 3: title 8 words</li>");
    expect(html).toContain("<li>Couples slot 1: CTA 5 words</li>");
    expect(html).not.toContain("Retry");
  });

  it("shows no warning list when there are none", () => {
    const html = render({
      tone: "running",
      label: "Writing blurbs…",
      warnings: [],
      canRetry: false,
      settled: false,
    });
    expect(html).toContain("Writing blurbs…");
    expect(html).not.toContain("<ul");
  });

  it("offers Retry on a failure", () => {
    const html = render({
      tone: "failed",
      label: "Draft failed — Beehiiv answered 500",
      warnings: [],
      canRetry: true,
      settled: true,
    });
    expect(html).toContain("Draft failed — Beehiiv answered 500");
    expect(html).toContain(">Retry</button>");
  });
});
