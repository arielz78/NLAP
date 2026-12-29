import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createInitialDraft } from "@/lib/draft-domain";
import { mockIssueBuild } from "@/lib/mock-issue";
import { PastIssueError } from "@/lib/weeks";

import { PostgresWorkspaceStore } from "./workspace-store";

const submissionId = "30000000-0000-4000-8000-000000000001";
const eventId = "40000000-0000-4000-8000-000000000001";
const at = "2026-12-28T12:00:00.000Z";

/** A database holding one build and its draft. Records every statement that writes. */
function store(issueDate: string, status: "draft" | "submitted") {
  const build = { ...mockIssueBuild, issueDate };
  const draft = createInitialDraft(build, { editorIdentity: "editor" });
  const writes: string[] = [];
  const sql = async (strings: TemplateStringsArray) => {
    const text = strings.join("?");
    if (/INSERT INTO|UPDATE drafts/.test(text)) {
      writes.push(text);
      return [];
    }
    if (/FROM drafts d/.test(text)) {
      return [{
        id: draft.id, issue_build_id: build.id, issue_revision: 1, editor_id: "editor",
        reopened_from_submission_id: null, revision: 0, status, state: { ...draft, status },
        updated_at: at, is_current: true, bundle: build,
      }];
    }
    if (/FROM submissions/.test(text) && status === "submitted") {
      return [{
        submission_id: submissionId, submit_client_event_id: eventId, draft_id: draft.id,
        issue_build_id: build.id, issue_key: build.issueKey, build_version: 1, issue_revision: 1,
        editor_id: "editor", draft_revision: 0, submitted_at: at, snapshot: {},
      }];
    }
    return [];
  };
  return {
    writes,
    draft,
    store: new PostgresWorkspaceStore(
      sql as unknown as ConstructorParameters<typeof PostgresWorkspaceStore>[0],
      "editor",
    ),
  };
}

const actions = {
  change: ["draft", (s: ReturnType<typeof store>) =>
    s.store.applyCommand(s.draft.id, 0, {
      type: "replace", sectionId: "families", slotIndex: 0, alternativeCandidateId: "fam-06",
      clientEventId: eventId, occurredAt: at,
    })],
  submit: ["draft", (s: ReturnType<typeof store>) => s.store.submitDraft(s.draft.id, 0, eventId, at)],
  reopen: ["submitted", (s: ReturnType<typeof store>) =>
    s.store.reopenSubmission(submissionId, 0, crypto.randomUUID(), at)],
} as const;

describe("past weeks are locked on the server", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-28T17:00:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each(Object.keys(actions) as Array<keyof typeof actions>)("%s", async (name) => {
    const [status, act] = actions[name];
    const past = store("2026-12-24", status);
    await expect(act(past)).rejects.toBeInstanceOf(PastIssueError);
    expect(past.writes).toEqual([]);

    // The same action on a live week gets as far as writing.
    const live = store("2026-12-31", status);
    await act(live).catch(() => undefined);
    expect(live.writes).toHaveLength(1);
  });
});
