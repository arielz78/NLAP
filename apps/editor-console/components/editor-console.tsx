"use client";

import { useEffect, useMemo, useState } from "react";

import type {
  Candidate,
  DraftCommand,
  EditorWorkspace,
  FeedbackValue,
  InteractionEvent,
  ReplacementAssessment,
  SectionId,
  SelfFilledEvent,
  SubmissionSnapshot,
} from "@/lib/contracts";
import { isSelfFilled, slotKey } from "@/lib/contracts";
import {
  applyDraftCommand,
  createReopenedDraft,
  createSubmission,
  selfFilledEventComplete,
} from "@/lib/draft-domain";
import { assessReplacement } from "@/lib/replacement-rules";
import { formatSchedule } from "@/lib/format-schedule";
import { BuildWeekButton } from "@/components/build-week-button";
import { weekDay, WeekSwitcher } from "@/components/week-switcher";
import type { Week } from "@/lib/weeks";
import { ConfirmStatusPanel } from "@/components/confirm-status";

const issueDateFormatter = new Intl.DateTimeFormat("en-CA", {
  month: "long",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

type SaveState = "saved" | "saving" | "error";

interface ActiveSlot {
  sectionId: SectionId;
  slotIndex: number;
}

function commandBase() {
  return {
    clientEventId: crypto.randomUUID(),
    occurredAt: new Date().toISOString(),
  };
}

function Icon({ name }: { name: "arrow" | "check" | "clock" | "link" | "undo" }) {
  if (name === "check") {
    return (
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path d="m4 10.3 3.6 3.6L16 5.8" />
      </svg>
    );
  }
  if (name === "clock") {
    return (
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <circle cx="10" cy="10" r="7" />
        <path d="M10 6v4l2.7 1.7" />
      </svg>
    );
  }
  if (name === "link") {
    return (
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path d="M8.2 11.8 11.8 8M6.5 13.5l-1 1a3 3 0 0 1-4.2-4.2l3-3a3 3 0 0 1 4.2 0M13.5 6.5l1-1a3 3 0 0 0-4.2-4.2l-3 3a3 3 0 0 0 0 4.2" />
      </svg>
    );
  }
  if (name === "undo") {
    return (
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path d="M7 5 3 9l4 4M4 9h7a5 5 0 0 1 5 5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M4 10h12M12 6l4 4-4 4" />
    </svg>
  );
}

function SourceLink({
  candidate,
  context,
  onOpen,
}: {
  candidate: Candidate;
  context: "selected" | "alternative";
  onOpen: (candidate: Candidate, context: "selected" | "alternative") => void;
}) {
  return (
    <a
      className="source-link"
      href={candidate.sourceUrl}
      target="_blank"
      rel="noreferrer"
      onClick={() => onOpen(candidate, context)}
    >
      <Icon name="link" />
      {candidate.sourceLabel}
    </a>
  );
}

function FeedbackPrompt({
  value,
  disabled,
  onChoose,
  question = "Why did you replace the original event?",
}: {
  value?: FeedbackValue;
  disabled: boolean;
  onChoose: (value: FeedbackValue) => void;
  question?: string;
}) {
  return (
    <div className={`feedback-prompt ${value ? "" : "unanswered"}`}>
      <span>{question}</span>
      <div className="feedback-actions" aria-label="Replacement feedback">
        {(
          [
            ["preferred", "I prefer this event"],
            ["broken", "Original listing is broken"],
            ["skipped", "Skip"],
          ] as const
        ).map(([option, label]) => (
          <button
            type="button"
            key={option}
            className={value === option ? "selected" : ""}
            disabled={disabled}
            onClick={() => onChoose(option)}
          >
            {value === option && <Icon name="check" />}
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

const emptyOwnEvent: SelfFilledEvent = { title: "", url: "", date: "", description: "" };

// The event he fills a slot with himself (Decision_Log §113). Title, link and date are
// required before submit; the description is optional.
function SelfFillForm({
  saved,
  disabled,
  onSave,
}: {
  saved?: SelfFilledEvent;
  disabled: boolean;
  onSave: (event: SelfFilledEvent) => void;
}) {
  const [value, setValue] = useState<SelfFilledEvent>(saved ?? emptyOwnEvent);
  const savedValue = saved ?? emptyOwnEvent;
  const unsaved = (["title", "url", "date", "description"] as const).some(
    (key) => (value[key] ?? "") !== (savedValue[key] ?? ""),
  );
  const complete = selfFilledEventComplete(saved);

  function field(key: keyof SelfFilledEvent) {
    return {
      value: value[key] ?? "",
      disabled,
      onChange: (event: { target: { value: string } }) =>
        setValue((current) => ({ ...current, [key]: event.target.value })),
    };
  }

  return (
    <form
      className="self-fill-form"
      onSubmit={(event) => {
        event.preventDefault();
        const trimmed = {
          title: value.title.trim(),
          url: value.url.trim(),
          date: value.date.trim(),
          ...(value.description?.trim() ? { description: value.description.trim() } : {}),
        };
        onSave(trimmed);
      }}
    >
      <p className="self-fill-form-note">
        {complete && !unsaved
          ? "Saved. This event goes into the export in this slot."
          : "Your event for this slot. Title, link and date are needed to submit."}
      </p>
      <label>
        Title
        <input type="text" maxLength={200} required {...field("title")} />
      </label>
      <label>
        Link
        <input type="url" placeholder="https://" required {...field("url")} />
      </label>
      <label>
        Date
        <input type="date" required {...field("date")} />
      </label>
      <label>
        One-line description (optional)
        <input type="text" maxLength={500} {...field("description")} />
      </label>
      <button type="submit" disabled={disabled || !unsaved}>
        Save event
      </button>
    </form>
  );
}

/** Marks an event that already ran: the same date again, or a new date of something repeated. */
function PreviousRunChip({ candidate }: { candidate: Candidate }) {
  const run = candidate.previousRun;
  if (!run) return null;
  return (
    <span className="previous-run-chip">
      {run.sameDate ? `In the ${weekDay(run.issueDate)} issue` : `Last ran ${weekDay(run.issueDate)}`}
    </span>
  );
}

function SelectedCard({
  candidate,
  position,
  active,
  changed,
  selfFilled,
  ownEvent,
  feedback,
  disabled,
  onSelect,
  onFeedback,
  onSelfFill,
  onSaveOwnEvent,
  onSourceOpen,
}: {
  candidate: Candidate;
  position: number;
  active: boolean;
  changed: boolean;
  selfFilled: boolean;
  ownEvent?: SelfFilledEvent;
  feedback?: FeedbackValue;
  disabled: boolean;
  onSelect: () => void;
  onFeedback: (value: FeedbackValue) => void;
  onSelfFill: (selfFilled: boolean) => void;
  onSaveOwnEvent: (event: SelfFilledEvent) => void;
  onSourceOpen: (
    candidate: Candidate,
    context: "selected" | "alternative",
  ) => void;
}) {
  return (
    <article
      className={`selected-card ${active ? "active" : ""} ${disabled ? "disabled" : ""} ${selfFilled ? "self-filled" : ""}`}
    >
      <button
        type="button"
        className="card-select-target"
        onClick={onSelect}
        disabled={disabled}
        aria-label={`Choose a replacement for ${candidate.title}`}
      />
      <div className="position-number">{String(position).padStart(2, "0")}</div>
      <div className="selected-card-body">
        <div className="card-kicker">
          <span>{formatSchedule(candidate.startsAt)}</span>
          <PreviousRunChip candidate={candidate} />
          {changed && !selfFilled && <span className="changed-chip">Changed</span>}
          {selfFilled && <span className="self-filled-chip">Filling this myself</span>}
        </div>
        <h3>{candidate.title}</h3>
        <p className="venue-line">
          {candidate.venue} <span>·</span> {candidate.city}
        </p>
        <p className="description">{candidate.description}</p>
        <div className="selected-card-actions">
          <SourceLink
            candidate={candidate}
            context="selected"
            onOpen={onSourceOpen}
          />
          <button
            type="button"
            className="self-fill-button"
            disabled={disabled}
            aria-pressed={selfFilled}
            onClick={() => onSelfFill(!selfFilled)}
          >
            {selfFilled ? "Use this pick after all" : "I’m filling this myself"}
          </button>
        </div>
        {selfFilled && (
          <SelfFillForm saved={ownEvent} disabled={disabled} onSave={onSaveOwnEvent} />
        )}
        {changed && !selfFilled && (
          <FeedbackPrompt
            value={feedback}
            disabled={disabled}
            onChoose={onFeedback}
          />
        )}
      </div>
      {!selfFilled && (
        <span className="replace-cue" aria-hidden="true">
          Replace <Icon name="arrow" />
        </span>
      )}
    </article>
  );
}

function AssessmentBadge({ assessment }: { assessment: ReplacementAssessment }) {
  const label =
    assessment.status === "clean"
      ? "Clean swap"
      : assessment.status === "override"
        ? "Needs override"
        : "Unavailable";
  return <span className={`assessment ${assessment.status}`}>{label}</span>;
}

function AlternativeCard({
  candidate,
  assessment,
  disabled,
  onReplace,
  onSourceOpen,
}: {
  candidate: Candidate;
  assessment: ReplacementAssessment;
  disabled: boolean;
  onReplace: () => void;
  onSourceOpen: (
    candidate: Candidate,
    context: "selected" | "alternative",
  ) => void;
}) {
  const unavailable = assessment.status === "unavailable";
  return (
    <article className={`alternative-card ${unavailable ? "unavailable" : ""}`}>
      <div className="alternative-heading">
        <AssessmentBadge assessment={assessment} />
        <PreviousRunChip candidate={candidate} />
        <span>{formatSchedule(candidate.startsAt)}</span>
      </div>
      <h3>{candidate.title}</h3>
      <p className="venue-line">
        {candidate.venue} <span>·</span> {candidate.city}
      </p>
      <p className="description">{candidate.description}</p>
      <p className="assessment-reason">{assessment.reason}</p>
      <div className="alternative-actions">
        <SourceLink
          candidate={candidate}
          context="alternative"
          onOpen={onSourceOpen}
        />
        <button
          type="button"
          className="replace-button"
          disabled={disabled || unavailable}
          onClick={onReplace}
        >
          {assessment.status === "override" ? "Replace anyway" : "Replace"}
        </button>
      </div>
    </article>
  );
}

export function EditorConsole({
  initialWorkspace,
  weeks,
}: {
  initialWorkspace: EditorWorkspace;
  weeks: Week[];
}) {
  const [workspace, setWorkspace] = useState(initialWorkspace);
  const [activeSection, setActiveSection] = useState<SectionId>("families");
  const [activeSlot, setActiveSlot] = useState<ActiveSlot>({
    sectionId: "families",
    slotIndex: 0,
  });
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [error, setError] = useState<string | null>(null);
  // Set when an /api call answers 401. There is deliberately no automatic jump to the login page:
  // a half-typed event of his own exists only in this page, so he leaves when he chooses to.
  const [signedOut, setSignedOut] = useState(false);
  const [confirmingSubmit, setConfirmingSubmit] = useState(false);
  // The submission whose Confirm job the submit could not start (shown as "Draft not started").
  const [confirmNotStartedFor, setConfirmNotStartedFor] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const storageKey = `r8-editor:v2:${workspace.build.id}`;
  const currentSectionBundle = workspace.build.sections.find(
    (section) => section.id === activeSection,
  )!;
  const currentSelections = workspace.draft.selections[activeSection];
  const currentAlternatives = workspace.draft.alternatives[activeSection];
  const selectedForReplacement =
    activeSlot.sectionId === activeSection
      ? currentSelections[activeSlot.slotIndex]
      : currentSelections[0];
  const submitted = workspace.draft.status === "submitted";
  const isDemo = workspace.persistence === "browser-demo";

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      if (initialWorkspace.persistence === "browser-demo") {
        const saved = window.localStorage.getItem(
          `r8-editor:v2:${initialWorkspace.build.id}`,
        );
        if (saved) {
          try {
            const parsed = JSON.parse(saved) as EditorWorkspace;
            if (
              parsed.build.id === initialWorkspace.build.id &&
              parsed.build.buildVersion === initialWorkspace.build.buildVersion
            ) {
              setWorkspace({
                ...parsed,
                notice: initialWorkspace.notice,
                persistence: "browser-demo",
              });
            }
          } catch {
            window.localStorage.removeItem(
              `r8-editor:v2:${initialWorkspace.build.id}`,
            );
          }
        }
      }
      setHydrated(true);
    });

    return () => window.cancelAnimationFrame(frame);
  }, [initialWorkspace]);

  useEffect(() => {
    if (hydrated && workspace.persistence === "browser-demo") {
      window.localStorage.setItem(storageKey, JSON.stringify(workspace));
    }
  }, [hydrated, storageKey, workspace]);

  const selfFilledSlots = workspace.draft.selfFilledSlots;
  const selfFilledCount = selfFilledSlots?.length ?? 0;
  const activeSlotIndex =
    activeSlot.sectionId === activeSection ? activeSlot.slotIndex : 0;
  const activeSlotSelfFilled = isSelfFilled(
    selfFilledSlots,
    activeSection,
    activeSlotIndex,
  );

  // Every slot whose pick differs from the build's, leaving out the ones he fills himself.
  const changedSlots = useMemo(
    () =>
      workspace.build.sections.flatMap((section) =>
        workspace.draft.selections[section.id].flatMap((candidate, slotIndex) =>
          candidate.id !== section.selected[slotIndex]?.id &&
          !isSelfFilled(selfFilledSlots, section.id, slotIndex)
            ? [
                {
                  sectionId: section.id,
                  sectionLabel: section.label,
                  slotIndex,
                  title: candidate.title,
                },
              ]
            : [],
        ),
      ),
    [workspace.build.sections, workspace.draft.selections, selfFilledSlots],
  );
  const changedCount = changedSlots.length;
  // A swap with no answer is saved as a replacement with no reason and teaches nothing.
  const unansweredSwaps = changedSlots.filter(
    (slot) =>
      workspace.draft.feedbackBySlot[slotKey(slot.sectionId, slot.slotIndex)] ===
      undefined,
  );
  // A marked slot whose own event is not complete yet; submit refuses while any exist.
  const incompleteSelfFills = (selfFilledSlots ?? [])
    .filter((slot) => !selfFilledEventComplete(slot.event))
    .map((slot) => ({
      ...slot,
      sectionLabel:
        workspace.build.sections.find((section) => section.id === slot.sectionId)?.label ??
        slot.sectionId,
    }));
  const activeSwapUnanswered = unansweredSwaps.some(
    (slot) => slot.sectionId === activeSection && slot.slotIndex === activeSlotIndex,
  );

  function sendFeedback(sectionId: SectionId, slotIndex: number, value: FeedbackValue) {
    void dispatchCommand({
      ...commandBase(),
      type: "feedback",
      sectionId,
      slotIndex,
      value,
    });
  }

  async function dispatchCommand(command: DraftCommand) {
    setError(null);
    setSaveState("saving");

    try {
      if (workspace.persistence === "browser-demo") {
        const result = applyDraftCommand(workspace.build, workspace.draft, command);
        setWorkspace((current) => ({
          ...current,
          draft: result.draft,
          events: [...current.events, result.event],
        }));
      } else {
        const response = await fetch(
          `/api/drafts/${workspace.draft.id}/commands`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              expectedRevision: workspace.draft.revision,
              command,
            }),
          },
        );
        setSignedOut(response.status === 401);
        const body = (await response.json()) as
          | { draft: EditorWorkspace["draft"]; event: InteractionEvent }
          | { error: string };
        if (!response.ok || !("draft" in body)) {
          throw new Error("error" in body ? body.error : "The draft could not be saved.");
        }
        setWorkspace((current) => ({
          ...current,
          draft: body.draft,
          events: current.events.some(
            (event) => event.clientEventId === body.event.clientEventId,
          )
            ? current.events
            : [...current.events, body.event],
        }));
      }
      setSaveState("saved");
    } catch (caught) {
      setSaveState("error");
      setError(caught instanceof Error ? caught.message : "The change could not be saved.");
    }
  }

  function selectSection(sectionId: SectionId) {
    setActiveSection(sectionId);
    setActiveSlot({ sectionId, slotIndex: 0 });
  }

  function openSource(
    candidate: Candidate,
    context: "selected" | "alternative",
  ) {
    void dispatchCommand({
      ...commandBase(),
      type: "source_open",
      candidateId: candidate.id,
      sourceUrl: candidate.sourceUrl,
      context,
    });
  }

  async function submitDraft() {
    setConfirmingSubmit(false);
    setError(null);
    setSaveState("saving");
    const occurredAt = new Date().toISOString();
    const clientEventId = crypto.randomUUID();

    try {
      if (workspace.persistence === "browser-demo") {
        const submission = createSubmission(workspace, {
          submitClientEventId: clientEventId,
          editorIdentity: workspace.draft.editorIdentity,
          submittedAt: occurredAt,
        });
        const draft = {
          ...workspace.draft,
          revision: workspace.draft.revision + 1,
          status: "submitted" as const,
          updatedAt: occurredAt,
        };
        const event: InteractionEvent = {
          clientEventId,
          type: "submit",
          draftRevision: draft.revision,
          occurredAt,
          incomplete: false,
          payload: {
            submissionId: submission.submissionId,
            trainingPairCount: submission.trainingPairs.length,
          },
        };
        setWorkspace((current) => ({
          ...current,
          draft,
          events: [...current.events, event],
          submission,
          submissionHistory: [...current.submissionHistory, submission],
        }));
      } else {
        const response = await fetch(
          `/api/drafts/${workspace.draft.id}/submit`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              expectedRevision: workspace.draft.revision,
              clientEventId,
              occurredAt,
            }),
          },
        );
        setSignedOut(response.status === 401);
        const body = (await response.json()) as
          | {
              draft: EditorWorkspace["draft"];
              event: InteractionEvent;
              submission: SubmissionSnapshot;
              confirmDispatch?: { started: boolean; error?: string };
            }
          | { error: string };
        if (!response.ok || !("draft" in body)) {
          throw new Error("error" in body ? body.error : "The issue could not be submitted.");
        }
        // The submission is saved either way; a job that did not start gets a Retry.
        setConfirmNotStartedFor(
          body.confirmDispatch?.started === false ? body.submission.submissionId : null,
        );
        setWorkspace((current) => ({
          ...current,
          draft: body.draft,
          events: [...current.events, body.event],
          submission: body.submission,
          confirm: null,
          submissionHistory: current.submissionHistory.some(
            (submission) => submission.submissionId === body.submission.submissionId,
          )
            ? current.submissionHistory
            : [...current.submissionHistory, body.submission],
        }));
      }
      setSaveState("saved");
    } catch (caught) {
      setSaveState("error");
      setError(caught instanceof Error ? caught.message : "The issue could not be submitted.");
    }
  }

  async function reopenSubmission() {
    if (!workspace.submission) return;

    setError(null);
    setSaveState("saving");
    const occurredAt = new Date().toISOString();
    const clientEventId = crypto.randomUUID();

    try {
      if (workspace.persistence === "browser-demo") {
        const baseSubmission = workspace.submission;
        const draft = createReopenedDraft(workspace, {
          editorIdentity: workspace.draft.editorIdentity,
          reopenedAt: occurredAt,
        });
        const event: InteractionEvent = {
          clientEventId,
          type: "reopen",
          draftRevision: 0,
          occurredAt,
          incomplete: false,
          payload: {
            previousSubmissionId: baseSubmission.submissionId,
            issueBuildId: workspace.build.id,
            issueRevision: draft.issueRevision,
            editorIdentity: draft.editorIdentity,
          },
        };
        setWorkspace((current) => ({
          ...current,
          draft,
          events: [event],
          submission: undefined,
          baseSubmission,
        }));
      } else {
        const response = await fetch(
          `/api/submissions/${workspace.submission.submissionId}/reopen`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              expectedRevision: workspace.draft.revision,
              clientEventId,
              occurredAt,
            }),
          },
        );
        setSignedOut(response.status === 401);
        const body = (await response.json()) as EditorWorkspace | { error: string };
        if (!response.ok || !("draft" in body)) {
          throw new Error("error" in body ? body.error : "The issue could not be reopened.");
        }
        setWorkspace(body);
      }
      setSaveState("saved");
    } catch (caught) {
      setSaveState("error");
      setError(caught instanceof Error ? caught.message : "The issue could not be reopened.");
    }
  }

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
        <div className="issue-context">
          <span>Issue of</span>
          <strong>
            {issueDateFormatter.format(new Date(`${workspace.build.issueDate}T00:00:00Z`))}
          </strong>
          <span className="version-pill">Build {workspace.build.buildVersion}</span>
          <span className="version-pill">Revision {workspace.draft.issueRevision}</span>
          {isDemo && <span className="demo-pill">Demo · browser only</span>}
        </div>
        <div className="topbar-actions">
          {!isDemo && (
            <BuildWeekButton target={{ issueDate: workspace.build.issueDate, built: true }} />
          )}
          <div className={`save-state ${saveState}`} role="status">
            {saveState === "saving" ? <Icon name="clock" /> : <Icon name="check" />}
            {saveState === "saving"
              ? "Saving…"
              : saveState === "error"
                ? "Not saved"
                : isDemo
                  ? "Saved in this browser"
                  : "All changes saved"}
          </div>
          <button
            type="button"
            className="submit-button"
            disabled={submitted || saveState === "saving"}
            onClick={() => setConfirmingSubmit(true)}
          >
            {submitted
              ? isDemo
                ? "Demo completed"
                : "Issue submitted"
              : isDemo
                ? "Simulate submit"
                : "Submit issue"}
            {!submitted && <Icon name="arrow" />}
          </button>
        </div>
      </header>

      <WeekSwitcher
        weeks={weeks.map((week) =>
          week.issueDate === workspace.build.issueDate ? { ...week, submitted } : week,
        )}
        shownIssueDate={workspace.build.issueDate}
      />
      {isDemo ? (
        <div className="demo-mode-banner" role="status">
          <span className="demo-mode-label">Demo mode</span>
          <div>
            <strong>Browser-only practice workspace</strong>
            <span>
              Nothing on this screen is saved to PostgreSQL, submitted for
              reconciliation, or sent to Airtable.
            </span>
            {workspace.notice && <small>{workspace.notice}</small>}
          </div>
        </div>
      ) : (
        workspace.notice && <div className="fixture-notice">{workspace.notice}</div>
      )}
      {error && (
        <div className="error-banner" role="alert">
          <span>{error}</span>
          {/* Signed out, a reload lands on the login page, then back here with the saved draft. */}
          <button type="button" onClick={() => window.location.reload()}>
            {signedOut ? "Sign in again" : "Reload draft"}
          </button>
        </div>
      )}
      {submitted && workspace.submission && (
        <div
          className={`submitted-banner ${isDemo ? "demo-submitted" : ""}`}
          role="status"
        >
          <Icon name="check" />
          <div>
            <strong>
              {isDemo ? "Demo submission saved in this browser." : "Lineup submitted."}
            </strong>
            {isDemo ? (
              <span>
                No real submission or receipt was created. Refreshing will preserve
                this simulated state on this device.
              </span>
            ) : (
              <span>
                Revision {workspace.submission.revision} · Receipt{" "}
                {workspace.submission.submissionId.slice(0, 8)} · {changedCount}{" "}
                {changedCount === 1 ? "change" : "changes"} in the final lineup
              </span>
            )}
            {!isDemo && (
              <ConfirmStatusPanel
                key={workspace.submission.submissionId}
                submissionId={workspace.submission.submissionId}
                submittedAt={workspace.submission.submittedAt}
                initialConfirm={workspace.confirm ?? null}
                dispatchFailed={confirmNotStartedFor === workspace.submission.submissionId}
              />
            )}
          </div>
          <button
            type="button"
            className="reopen-button"
            disabled={saveState === "saving"}
            onClick={() => void reopenSubmission()}
          >
            {isDemo ? "Reopen demo" : "Reopen for editing"}
          </button>
        </div>
      )}

      <section className="workspace-heading">
        <div>
          <p className="overline">Weekly lineup</p>
          <h1>Shape this week’s issue.</h1>
          <p className="heading-copy">
            Five picks per section. Choose a card, compare its alternatives, and
            replace only what needs a human eye.
          </p>
        </div>
        <div className="progress-summary" aria-label="Issue progress">
          <strong>{15 - selfFilledCount}</strong>
          <span>events selected</span>
          <i />
          <strong>{changedCount}</strong>
          <span>changed</span>
          {selfFilledCount > 0 && (
            <>
              <i />
              <strong>{selfFilledCount}</strong>
              <span>filling myself</span>
            </>
          )}
        </div>
      </section>

      <nav className="section-tabs" aria-label="Issue sections">
        {workspace.build.sections.map((section) => {
          const changes = workspace.draft.selections[section.id].filter(
            (candidate, index) => candidate.id !== section.selected[index]?.id,
          ).length;
          return (
            <button
              type="button"
              key={section.id}
              className={activeSection === section.id ? "active" : ""}
              onClick={() => selectSection(section.id)}
            >
              <span>{section.label}</span>
              <small>{changes ? `${changes} changed` : "5 picks"}</small>
            </button>
          );
        })}
      </nav>

      <div className="editor-grid">
        <section className="lineup-column" aria-labelledby="lineup-title">
          <div className="column-heading">
            <div>
              <h2 id="lineup-title">{currentSectionBundle.label} lineup</h2>
            </div>
            {workspace.draft.history.length > 0 && !submitted && (
              <button
                type="button"
                className="undo-button"
                disabled={saveState === "saving"}
                onClick={() => void dispatchCommand({ ...commandBase(), type: "undo" })}
              >
                <Icon name="undo" />
                Undo last replacement
              </button>
            )}
          </div>
          <div className="selected-list">
            {currentSelections.map((candidate, index) => {
              const original = currentSectionBundle.selected[index];
              return (
                <SelectedCard
                  key={`${index}-${candidate.id}`}
                  candidate={candidate}
                  position={index + 1}
                  active={
                    activeSlot.sectionId === activeSection &&
                    activeSlot.slotIndex === index
                  }
                  changed={candidate.id !== original?.id}
                  selfFilled={isSelfFilled(selfFilledSlots, activeSection, index)}
                  ownEvent={
                    selfFilledSlots?.find(
                      (slot) => slot.sectionId === activeSection && slot.slotIndex === index,
                    )?.event
                  }
                  feedback={
                    workspace.draft.feedbackBySlot[slotKey(activeSection, index)]
                  }
                  disabled={submitted || saveState === "saving"}
                  onSelect={() =>
                    setActiveSlot({ sectionId: activeSection, slotIndex: index })
                  }
                  onFeedback={(value) => sendFeedback(activeSection, index, value)}
                  onSelfFill={(selfFilled) =>
                    void dispatchCommand({
                      ...commandBase(),
                      type: "self_fill",
                      sectionId: activeSection,
                      slotIndex: index,
                      selfFilled,
                    })
                  }
                  onSaveOwnEvent={(event) =>
                    void dispatchCommand({
                      ...commandBase(),
                      type: "self_fill",
                      sectionId: activeSection,
                      slotIndex: index,
                      selfFilled: true,
                      event,
                    })
                  }
                  onSourceOpen={openSource}
                />
              );
            })}
          </div>
        </section>

        <aside className="alternatives-column" aria-labelledby="alternatives-title">
          <div className="alternatives-sticky">
            <div className="column-heading alternatives-title-row">
              <div>
                <p className="overline">Replacement bench</p>
                <h2 id="alternatives-title">Alternatives</h2>
              </div>
              <span className="target-pill">Pick {activeSlot.slotIndex + 1}</span>
            </div>
            {activeSlotSelfFilled ? (
              <p className="alternative-intro">
                You are filling pick {activeSlotIndex + 1} yourself. Choose{" "}
                <strong>Use this pick after all</strong> on the card to replace it
                from this list.
              </p>
            ) : (
              <p className="alternative-intro">
                Replacing <strong>{selectedForReplacement.title}</strong>. These are
                already ordered upstream for this section.
              </p>
            )}
            {activeSwapUnanswered && !submitted && (
              <FeedbackPrompt
                question={`You replaced pick ${activeSlotIndex + 1}. Why?`}
                disabled={saveState === "saving"}
                onChoose={(value) =>
                  sendFeedback(activeSection, activeSlotIndex, value)
                }
              />
            )}
            <div className="alternative-list">
              {currentAlternatives.map(({ candidate }) => {
                const assessment = assessReplacement(
                  workspace.build,
                  workspace.draft.selections,
                  activeSection,
                  activeSlotIndex,
                  candidate,
                  selfFilledSlots,
                );
                return (
                  <AlternativeCard
                    key={candidate.id}
                    candidate={candidate}
                    assessment={assessment}
                    disabled={
                      submitted || saveState === "saving" || activeSlotSelfFilled
                    }
                    onSourceOpen={openSource}
                    onReplace={() =>
                      void dispatchCommand({
                        ...commandBase(),
                        type: "replace",
                        sectionId: activeSection,
                        slotIndex: activeSlot.slotIndex,
                        alternativeCandidateId: candidate.id,
                      })
                    }
                  />
                );
              })}
            </div>
            <p className="provenance-note">
              Order supplied by {workspace.build.ordering.adapterVersion}. Scores are
              intentionally not shown or recomputed here.
            </p>
          </div>
        </aside>
      </div>

      <footer className="console-footer">
        <span>
          Draft revision {workspace.draft.revision} · {workspace.events.length}{" "}
          interactions captured
        </span>
        <span>
          {isDemo
            ? "Demo mode — browser storage only; no real submission exists."
            : "Console only — no Airtable records are changed here."}
        </span>
      </footer>

      {confirmingSubmit && (
        <div className="modal-backdrop" role="presentation">
          <section
            className="submit-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="submit-title"
          >
            <span className="dialog-icon">
              <Icon name="check" />
            </span>
            <p className="overline">{isDemo ? "Demo checkpoint" : "Final check"}</p>
            <h2 id="submit-title">
              {isDemo ? "Simulate this submission?" : "Submit this lineup?"}
            </h2>
            <p>
              {isDemo
                ? "This only records a simulated submitted state in this browser. It does not create a PostgreSQL submission or contact Airtable."
                : `This creates immutable submission revision ${workspace.draft.issueRevision}, then writes the blurbs and fills the Beehiiv draft. It does not write to Airtable.`}
            </p>
            <div className="dialog-summary">
              <span>{15 - selfFilledCount} selected events</span>
              <span>{changedCount} changed picks</span>
              {selfFilledCount > 0 && (
                <span>
                  {selfFilledCount} {selfFilledCount === 1 ? "slot" : "slots"} you
                  are filling yourself
                </span>
              )}
              <span>{workspace.events.length} captured interactions</span>
            </div>
            {unansweredSwaps.length > 0 && (
              <div className="dialog-unanswered">
                <strong>
                  {unansweredSwaps.length === 1
                    ? "One swap has no reason yet."
                    : `${unansweredSwaps.length} swaps have no reason yet.`}
                </strong>
                {unansweredSwaps.map((slot) => (
                  <FeedbackPrompt
                    key={slotKey(slot.sectionId, slot.slotIndex)}
                    question={`${slot.sectionLabel}, pick ${slot.slotIndex + 1}: ${slot.title}`}
                    disabled={saveState === "saving"}
                    onChoose={(value) =>
                      sendFeedback(slot.sectionId, slot.slotIndex, value)
                    }
                  />
                ))}
              </div>
            )}
            {incompleteSelfFills.length > 0 && (
              <div className="dialog-unanswered">
                <strong>Add a title, link and date for your own event, or use the pick after all:</strong>
                {incompleteSelfFills.map((slot) => (
                  <span key={slotKey(slot.sectionId, slot.slotIndex)}>
                    {slot.sectionLabel}, pick {slot.slotIndex + 1}
                  </span>
                ))}
              </div>
            )}
            <div className="dialog-actions">
              <button type="button" onClick={() => setConfirmingSubmit(false)}>
                Keep editing
              </button>
              <button
                type="button"
                className="confirm-submit"
                disabled={incompleteSelfFills.length > 0}
                onClick={submitDraft}
              >
                {isDemo ? "Simulate submit" : "Submit lineup"}
                <Icon name="arrow" />
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
