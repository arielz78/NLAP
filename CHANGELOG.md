# Changelog

Short, public-facing summary of work per session. One entry per session,
newest at the top. The candid internal journal lives in `Execution_Log.md`
(private); this is the distilled, shareable version.

## 2026-12-28
- The editor console now has a tab for this week's and next week's issue, each built on demand with one button; published issues are locked.
- The weekly build no longer picks an event that ran in the previous issue for the same date, and labels events that ran before. Checked by replaying the last seven builds.

## 2026-12-22
- Made the weekly build skip a second event source when its site is down, instead of stopping the whole build.

## 2026-12-02
- Kept the weekly build running when one event source blocks it, and rebuilt that source's reader after its feed disappeared.
- Moved the weekly build timer to a new scheduler with a second try.

## 2026-11-28
- Shipped the last step of the editor workflow: submitting a lineup in the console now writes the event copy to the editor's own style rules and produces a ready newsletter draft, with copy warnings and retry shown in the console. Demonstrated live with the editor.
- Added a per-source health check after every weekly build that alerts when a source stops returning events; rule chosen from a backtest of six months of snapshots.

## 2026-11-18
- The editor console can now build the week's slate itself: one button (or a weekly schedule) runs event collection, filtering and ranking on a cloud runner and publishes the slate to the console, with a live step-by-step progress view.
- Hardened the cloud run after its first live attempts: full private logs on every run, retries on flaky source pages, and a line-ending fix for files that are checked by hash.
- Verified that newsletter drafts can be created and edited programmatically, and that a script can keep its own sign-in renewed without a person.

## 2026-11-16
- Planned the remaining two weeks of the hosted-pipeline work with dated go/no-go gates, after an independent review re-sized the hosting move and re-ordered the plan to settle open unknowns (editor workflow, newsletter-platform draft creation, hosting choice) before building.
- Cleaned up the release status doc so it carries only current state; earlier status moved to the release log.
- Ran the weekly event-collection workflow on a cloud runner for the first time; its per-source counts matched a back-to-back run on the local machine, which settles the hosting choice.
- Moved the pipeline's private working files to a private data repository, and verified that a fresh cloud machine set up from both repositories passes the offline test suites.

## 2026-11-11
- Built and published the next week's slate to the editor console on a freshly refreshed event pool.
- Three more bookkeeping defects in the model's output are now repaired automatically instead of stopping the weekly build; none can change a pick, and every automatic repair is printed prominently at the end of the run.

## 2026-11-04
- Built and published the week's slate to the editor console.
- Hardened the build's validation so an unresolvable citation is removed and recorded instead of stopping an unattended run; the ranking itself is untouched.
- Added a rule that keeps near-identical events out of the same newsletter section, enforced in code and recorded in each build's receipt.
- Replaced the editor console's browser sign-in popup with a login page and a long-lived signed session.

## 2026-10-28
- Upgraded the self-hosted workflow engine to the current release with a full data backup and rollback path, then ran the weekly ingestion on it.
- Built the following week's slate end to end in one command and published it to the editor console.

## 2026-10-23
- Fixed the editor console's final-check dialog so it fits the screen and scrolls when a lineup has many swaps, keeping the submit button reachable.

## 2026-10-22
- First real editor submission through the hosted console; the console now emails the operator the moment a lineup is submitted, and a layout bug that blocked typing in self-filled events was fixed.
- Built the following week's slate and published it to the console. Hardened the newsletter-history download after a flaky API response truncated it (now incremental, retried, and never allowed to shrink), and added per-stage timing to the weekly build.

## 2026-10-18
- Chose a zero-cost host for the console's future one-click weekly build, after testing every event source from a cloud runner: all but one answered as-is, and the remaining one works with a small change found during the same test.
- Settled how the console's Confirm step will run the write-back unattended (resuming safely after a failure), how editor-supplied events enter the pipeline, and which model mistakes are fixed automatically versus flagged for the editor.
- Editors can now type in an event they found themselves (title, link, date) for any slot; it flows through to the database, the generated copy and the newsletter export, reusing the existing record when the pipeline already knows the event.

## 2026-10-15
- First live walkthrough of the editor console with the newsletter's editor, on next week's real issue: the weekly build ran end to end and was published to the hosted console the way the finished, unattended version will run. The editor's requests (planning several weeks ahead, entering their own events, receiving the export directly) were added to the release plan.
- Audited every event source against its own website and fixed six that were failing without an error: one source had been returning nothing for a month, another had been capped at a small curated subset, and three were putting some events on the wrong date. The upcoming week's candidate pool grew several-fold, with ingestion still running in about two minutes.
- The weekly ranking step now repairs its own bookkeeping slips (a mistyped record id, a slightly misquoted line, a repeated section) when exactly one correction exists, after an independent review caught and fixed an offset bug in the quote matching.
- The workflow file in the repository is now an exact export of the running pipeline, and the published-issue parser's fixes run in CI.

## 2026-10-14
- Event-page enrichment: the ranking step now reads each event's own description from its page (per-site extraction, with redirects to the wrong page discarded) instead of raw page text that was mostly navigation.
- Newsletter titles now carry exactly one emoji, enforced by a strict response schema and a backstop check, verified against the live model.
- Newsletter copy is now generated one event at a time, so each blurb is tied to its event by code rather than by the model.
- CI runs the editor console's database tests against a temporary Neon branch on every push.
- Console swap warnings ignore slots the editor fills himself; the submission bridge reports which database it reads.

## 2026-10-13
- Closed the remaining gaps before a first live week that did not need the editor. The submission bridge now reads the latest submitted lineup straight from the console's database, read-only, and refuses one that was reopened and never resubmitted.
- Added an "I'm filling this myself" control to the review console, so a slot the editor fills from outside the candidate pool is recorded as such and skipped downstream, and made the swap-reason question hard to miss, including a reminder at submit.
- Ran the console's database test suite against an isolated copy of the production database for the first time, and rehearsed the one-command weekly build end to end on real data, confirming a rerun never repeats a paid model call.
- Resolved by hand the uncertain matches in the weekly published-versus-sent comparison, then checked every remaining miss against the full candidate pool. The misses now separate into events the pipeline never collected, events it held only on another date, and events it held but did not show, with the uncollected ones grouped by kind of source.
- Decided how the hosted console's test data is cleared before its first real week, and parked two follow-ups (past weeks as preference evidence, and source coverage) on their existing issues instead of opening new work.
- Put the review console online: hosted with a managed Postgres database behind a login that covers every page and API route and refuses all requests if it is ever left unconfigured. A real weekly build now loads in it, published by a new command that validates a build and never replaces one already published.
- Ran the full chain on real data for the first time, from the ranking build through the hosted console to a submitted lineup mapped back to the Airtable writer's input (dry run only). Settled how a recurring series is identified, and scored three more published issues against the slates that were sent.
- Trimmed the working session journal: sessions from the classifier release moved to that release's archive, and future session entries follow a fixed short format.
- Settled how the review console treats a swap: every replacement is checked against the lineup as it currently stands, a repeat is shown as a specific warning, and the editor can always overrule it. The venue rule now lives in both the allocator and the console, kept in step by one shared list of test cases that both suites must pass.
- Built the bridge from a console submission to the Airtable writer (fixtures only, no live write), and taught the weekly ranking build to supply a build number and a description for every displayed event.

## 2026-10-11
- Built the connectors between the weekly ranking build, the review console and Airtable: one command that runs the week's build stages and resumes after a failure without repeating a paid call, a create-only writer for confirmed selections that is dry-run by default, and a converter from a build into the console's data contract. An independent review found two silent-failure paths; both were fixed with tests before commit.
- Added a weekly check that compares each published issue with the slate that was sent. It reproduced an earlier hand-scored result exactly and reports uncertain matches for a person instead of guessing.
- Ran the first live week through the repeatable ranking producer, end to end from a fresh candidate snapshot to a reviewed, signed-off slate. The run exposed a gap between the prompt's soft target and the producer's hard minimum per section; the prompt now states the minimum, and two new data-driven repair operations (each with a test) cover response defects the first run surfaced.
- Ran a third, whole-product review round with two independent reviewers and consolidated it into the release plan: the plan now states the finished weekly workflow end to end, stages it as operator-run first and editor-run second, and adds a weekly check comparing each published issue with the lineup the editor confirmed.
- Added continuous integration: every push now runs the editor console's tests, lint and build and the pipeline's script tests on a clean machine, with database tests reported as skipped rather than counted as passed.
- Made the Airtable allocator safe to import and unable to overwrite an issue that already has selections unless explicitly asked; turned the per-week ranking build into a repeatable command driven by the issue date; fixed a console bug that showed date-only events a day early.

## 2026-10-10
- Commissioned two independent audits of the first-release plan and reconciled them on file evidence; the merged plan corrects the write-path safety mechanism, adds a missing submission-to-Airtable bridge, and orders the remaining work by dependency with acceptance tests defined up front.
- Identified that the editor's weekly picks routinely include events from outside the candidate pool, a gap the review console must handle before live use.

## 2026-10-07
- Consolidated the remaining work for a first complete release into a single execution plan, scoped against a fixed time budget, with every deferred item recorded as a deliberate cut rather than an omission.
- Established that the existing Airtable write functions already accept the ranking pipeline's output unchanged, removing a work package previously assumed necessary and shortening the path to a closed loop.

## 2026-10-04
- Restored the Eventbrite source after the site began rejecting placeholder request tokens: the ingestion workflow now obtains a fresh token from a public page on every run.
- Built and sent the fifth editor ranking demonstration (October 8 issue); aligning the model instructions with the editor's one-section-per-event request removed every cross-section duplicate from the shortlist.

## 2026-09-26
- Built the fourth editor ranking demonstration (October 1 issue) and a same-week revision incorporating the latest editor feedback; with the candidate pool held fixed, the revision removed every event type the editor had rejected and reduced single-source concentration.
- Adopted an editorial rule that an event linking only to a registration form is not publishable, and traced one such link to its source.

## 2026-09-20
- Ran a third editor-ranking demonstration for the September 24 issue, and introduced a measured evaluation for it: scoring each slate by how many of the editor’s published slots it actually supplied, derived automatically from the published newsletter rather than asked for.
- That measurement moved the priority — most of the gap turned out to be events the pipeline never collected at all, rather than events it ranked poorly — so a planned variety constraint was deliberately deferred until there is evidence it is needed.
- Diagnosed a source outage as site-side rather than a pipeline fault, and scoped sold-out detection as tiered work with an explicit stop rule for the expensive half.

## 2026-09-12
- Ran a second editor-ranking demonstration for the September 17 issue that folds the editor's feedback from the first round into the model's inputs, and documented each correction the pipeline still needed by hand as scoped future work.
- Collected the editor's first structured feedback on the comparative ranking demo and turned it into explicit, undecided hypotheses for the ranking stage — repeat similarity, activity format, audience language fit, and organizer-level variety.
- Stood up the editor console locally against its fixture data and traced how its immutable build, event log and submission tables will yield preference pairs for later evaluation.

## 2026-09-10
- Inspected the editor-console foundation across UI, domain, API and PostgreSQL boundaries, verified its existing test/build evidence, and converted production gaps into bounded follow-up work.
- Settled a versioned draft, immutable submission and recoverable reconciliation contract, while consolidating current R8 design rules into the active release scope.

## 2026-09-05
- Ran a comparative LLM ranking demonstration for the September 10 issue using fresh viability scores, publication history, contextual click evidence and retrieved event details.
- Produced a local editor preview with recommendations and ordered alternatives through the existing allocator, retaining section flexibility in a temporary adapter.
- Preserved the raw model response, source-verified corrections, allocation trace, validation results and measured API usage; production integration remains open.

## 2026-09-04
- Designed the editorial ranking stage end to end and built a read-only prototype of it: the weekly candidate pool is grouped into distinct events, joined against publication and engagement history, and turned into a complete proposed issue with ranked alternatives — every hard rule enforced in code, and a reason recorded for every event the builder passed over.
- Measured a second week of pool composition and found the redundancy rate is not stable across weeks, retiring a figure that was on its way to becoming a conversion factor.
- Settled where the ranking runs and in which language, on the grounds of the runtime boundary rather than preference, so the eventual production path has exactly one issue planner.

## 2026-09-03
- Reframed the event-ranking release around section-aware evidence and ordering, separating viability, issue assembly, and human review while retiring a legacy formula-score assumption.
- Corrected the editor-console handoff from per-slot benches to section-level alternatives and added a single-planner migration invariant.
- Adopted progressive specification and separate journals for concurrent release work, keeping future docs detailed only when evidence or an active handoff requires it.

## 2026-08-28
- Restored a blocked ingestion source by diagnosing a bot-protection layer that rejects requests during the encrypted handshake, before any request header is read — a failure that is invisible to the usual header-based fixes. Documented the diagnostic that isolates this class of failure, and recorded it as applying to every library on the same platform rather than just the one site.
- Ran the full post-ingestion health-check suite and folded the findings into the existing backlog rather than opening new items, correcting the recorded count of silently inactive sources and confirming that a monitoring script has been reporting month-old results as current.
- Opened the editor-console release and scoped it against a committed delivery date: drafted the release scope, defined the ownership boundary between product/data correctness and implementation, and wrote a cold-start handoff brief for a second developer joining the project.
- Traced two interacting failure modes in the write path — one that silently discards editorial decisions, one that blocks publication outright — and settled an architecture that removes production-write authority from the new component entirely.
- Pressure-tested the scope through three independent reviews and one context-free outside read, which surfaced a missing work package and an unvalidated assumption about the editor's real workflow — both now scheduled for validation before implementation hardens.

## 2026-08-27
- Completed the blinded live evaluation of the event viability and sectioning models, documenting where model ordering transfers and where downstream ranking and list construction remain necessary.
- Added a reproducible readout tool, tests, sealed technical report, and audited release-close checklist.

## 2026-08-14
- Measured how much of the editor's published newsletter is recoverable from the automated candidate pool, across eleven past issues, and documented the matching method together with its limits and provenance.
- Added a per-source liveness gap to the backlog after finding two ingestion sources had gone quiet for weeks with no alarm covering them.

## 2026-08-07
- Began the blinded live-editor validation and corrected its shortlist instrument when the sitting exposed a mismatch with a production uniqueness constraint. Regenerated the reproducible packets, safely replaced unruled Airtable batches, and preserved all subsequent human judgments through guarded, field-specific updates.
- Added acceptance coverage for unique-event shortlists and retained a clean separation between model-validity judgments and weekly editorial constraints.
- Consolidated three near-duplicate data-loading scripts into one reusable, parameterized tool with a dry-run default. An outside review of the destructive write path caught two defects before any live run: records were deleted before their replacements were confirmed written, and the safeguard protecting existing human-entered answers was configured to watch a field the new dataset does not use.
- Finalized and recorded the design of a two-part editor evaluation before collecting any responses, keeping the pre-registration intact. The two parts deliberately ask different questions and their results are scored separately, because combining them would credit or blame the model for effects it cannot cause.
- Declined to clean duplicate entries out of one instrument after measuring that a section could not fill its slots from its own shortlist — removing them would have measured a system that does not exist and concealed the very defect the instrument was built to surface.
- Retired a planned cost-measurement task after estimating the number offline from the existing prompt structure and real payload sizes: the measurement would have cost roughly what it was measuring, and the project's headline metric is editorial time saved, not API spend. Recorded the estimate and the reasoning, then closed the issue.
- Restructured the metrics document so its sections match their contents — separating one-time baselines from in-progress release measurements — and flagged a time-sensitive baseline that would otherwise have become unrecoverable.

## 2026-08-06
- Redesigned the current release's validation plan after identifying a blind spot in the original approach: reviewing only the system's top-ranked output cannot reveal good items the filter wrongly discarded, so a plausible-looking result would have hidden a real failure. Added a stratified audit over the full candidate pool, sampled toward the low-scoring end where that failure would live.
- Froze the interpretation contract before collecting any data — sample allocation, what result triggers investigation, and an explicit rule that the audit cannot be used to retune the model it is testing.
- Recorded the amendment as a numbered architectural decision and re-sequenced the release's closing plan to match.
- Ran the full post-ingestion health-check suite and investigated the two alarms it raised: a recurring source-level ingestion drop, now filed with a reproduction and two competing explanations, and a data-quality gap that was confirmed closed and non-growing rather than ongoing.
- Measured candidate supply depth per issue from historical snapshots, normalizing for the day of the week the check was run, and recorded it as a first-class metric — surfacing a discrepancy with a planning figure the current release's scoping arithmetic rests on.
- Adopted a convention for issue hygiene (the issue body states current truth; comments are the audit trail), documented it alongside the project's other source-of-truth rules, and enforced the reading half of it automatically.
- Activated a source-filtering rule that had been written months earlier but never deployed to the running pipeline, closing a long-standing gap between the version-controlled definition and live behaviour. Delivered as a bounded edit rather than a full redeployment, because an earlier redeployment of the same file had reported success while silently damaging the workflow — and verified by boundary tests, a live run, and a structural comparison rather than by trusting a success report.
- Froze the validation dataset for the release's upcoming audit and established, on measurement, that it needed no retroactive correction: the leak the new rule guards against had already been closed by a different mechanism, making the rule defence-in-depth rather than a repair.
- Settled how model scores are used in that audit — as a ranking signal rather than an accept/reject threshold — on the grounds that a cutoff chosen under one fitting procedure does not carry over to another. Recorded as a numbered architectural decision.

- Completed the release's live scoring path. The serve-time text recipe is now a single shared definition used by both the training and live paths, proven byte-identical across the full historical corpus before any embedding spend was authorized — a mismatch there would have produced well-formed but silently wrong results.
- Built the blinded reviewer packets for the upcoming validation sitting: two instruments drawn from one scored pool, joined to a sealed answer key by opaque row IDs so the reviewer never sees model output, and reproducible end to end from the frozen dataset's checksum alone.
- Caught and corrected a sampling flaw before the sitting. Recurring weekly programs appear many times in a single candidate window and receive effectively identical scores, so the validity sample was measuring materially fewer distinct events than its size implied. Re-cut it to sample distinct events, while deliberately leaving the repetition visible in the product-facing instrument, where it is a real finding rather than a defect.

## 2026-08-05
- Settled how the pipeline's classification stage is described across the project's reference docs, replacing three inconsistent characterizations with one accurate statement of what the stage does and does not do today.
- Produced a set of draft portfolio and repository-readiness materials — architecture and data-model diagrams, an artifact inventory, and a claim-by-claim audit of the case study against its source documents.

## 2026-08-04
- Audited the project's documentation end to end for accuracy, duplication, and drift, then applied the corrections that were verifiable by inspection — completing the script and module inventories, repairing stale cross-references, and clarifying which document owns which fact.
- Reorganized two reference documents so the fastest-to-need material comes first, and reverted two earlier edits that overstepped into unsettled project decisions rather than leaving them recorded as settled.
- Pressure-tested the reject gate's audience-narrowness blind spot against accepted cultural and youth events, preserving the result as exploratory and redirecting the next decision toward end-to-end shortlist value.
- Quantified how much of the reject filter's evaluation set a pending text-enrichment change would actually affect, establishing that its reach on current data is small.
- Identified a dependency between that enrichment and an upstream pipeline capability, so the model is not trained on inputs production cannot yet supply.
- Preserved the reject gate’s pre-adjudication evidence in a versioned, hash-verified seal before human rulings.
- Audited staged source descriptions, isolated cross-event page contamination, and established the boundary for a controlled offline enrichment test without changing the live pipeline.

## 2026-08-03
- Diagnosed the reject filter's remaining errors by grouping them by the editor's own stated reason, which turned a set of individual judgment calls into one measurable pattern.
- Found the filter performs at its normal rate on most rejection types but has a complete blind spot on one — a result that redirects the next work from tuning settings to addressing a capability gap.
- Ran the reject gate's final pre-registered evaluation and priced its operating point, holding the conservative setting because the marginal trade collapses past it — seven more good events lost to remove seven more poor ones, concentrated in the weakest segment.
- Built an evidence worksheet that traces every error at the chosen setting back to its cause — missing source text, model limitation, or a label that encodes weekly ranking rather than permanent rejection — leaving the judgments to a human rather than the model.
- Established that enriching the thinnest source's text is the next thing to test offline, before any change reaches the live pipeline.
- Closed the final label-reconciliation stage with an auditable answer key, verified external writes, explicit provenance, and a protected corrupt-input withhold.
- Repaired the breadth diagnostic by separating keeper recall from reject rejection, and added preflight and artifact-safety guards ahead of the final model fit.

## 2026-08-02
- Cleared both outstanding blockers to the model's final evaluation: one suspected data-integrity defect turned out to be a false alarm and was closed with evidence, and a measurement artifact thought lost was recovered intact and verified against three independently recorded figures.
- Completed the first round of the final editorial eligibility review and recorded it verbatim, alongside the exact instrument the reviewer was shown.
- Found performance language on both sides of the eligibility question, then kept the boundary explicitly unresolved until the evidence supported a narrower decision rather than inferring one editor judgment from a handful of comments.
- Set the V1 product direction as decision support: the current release supplies a reversible viability signal, while relative weekly ranking remains the next release's job.
- Pressure-tested that boundary against primary industry architectures and an independent review, identifying a missing label-to-section contract before final evaluation rather than redesigning the model.
- Unified the session-wrap and bounded-review handoff into one protocol so canonical session state incorporates the review result without a second correction cycle.

## 2026-08-01
- Reconciled and safely applied the positive-class audit corrections, with an idempotent write path and machine-verifiable receipt.
- Prepared the final blind eligibility review and measured whether richer Eventbrite descriptions justify additional ingestion work.
- Added reconciliation and routing-state safeguards so final gate evaluation cannot silently run against unapplied editorial corrections.
- Preserved the completed audit's raw judgments while turning its unresolved corrections into an explicit, human-owned reconciliation checklist.
- Pre-registered and implemented a guarded final evaluation contract for the reject gate, including representative-slice selection, section-level protection, and provenance-safe exports.
- Completed a blind 30-event editorial audit of the model’s highest-disagreement positive examples.

## 2026-07-31
- Tested whether the shortlist of items flagged for human review is a real finding or an artifact of one arbitrary model setting, by rebuilding it eight different ways before booking any of the client's time. The core of the list held; the result is recorded as diagnostic, not as a quality bar.
- Made the two implementations of the routing rule share a single test fixture rather than two copied lists, so the pair can no longer drift apart unnoticed.
- Built the blind review sheet for the next client sitting, then found and fixed three flaws in it before it was used — including one that would have collected rejections on a criterion the model is never asked to judge.

- Turned the editor's rejection reasons into a single, tested rule for how each reason feeds the model, replacing a mapping that had been interpreted differently in two places and had quietly produced three inconsistent figures.
- Fitted and evaluated the first version of the relevance filter, reporting its results as event counts across four separate populations rather than one headline number, and confirming the reviewer's own prediction about which audience segment is hardest to serve.
- Restructured the release plan so every remaining piece of work is a named step with its own completion test, and flagged the results as diagnostic — the quality bar is deliberately set later, after a label-review pass.

## 2026-07-30
- Ran a blind two-phase review session with the client's editor and found that one rejection category had been quietly absorbing two different kinds of decision — a temporary "lost out this week" verdict and a permanent "not for our readers" one. Caught before it reached the model.
- Traced three separate wrong figures across docs and scripts to a single outdated mapping rule, so one fix now closes all three rather than three patches drifting apart.
- Corrected several stale figures in the release plan and removed a claim the underlying data could not support.
- Closed the labelling stage, then found that only the rejected half had ever been quality-checked — the accepted half had been read as answering a question it was never asked.
- Pressure-tested a planned client review session before building it, and found its expected result would be hard to separate from the reviewer's own natural inconsistency. Deferred it in favour of letting the model first identify which items are worth a human's time; whether a smaller independent review is still needed remains open.
- Corrected a recorded figure the release plan depended on: the share of listings an automated filter can remove is roughly a third, not half, which shifts weight from filtering toward ranking.
- Completed the rejection-label deck and added a repeatable, read-only audit that snapshots and compares editor sittings without routing raw records through the model.
- Completed the first live rejection-labelling sitting and a full post-session integrity audit, preserving the editor's raw decisions while isolating inconsistencies before they could enter evaluation.
- Captured the client's language and cultural-breadth policy, and measured source-provided categories as useful supporting signal but too noisy for deterministic filtering.

## 2026-07-29
- Completed a full call-preparation audit of the rejection deck, removing misleading automated hints, adding reviewed cues, and preserving a visible boundary between machine facts, machine guesses, and human decisions.
- Converted the client-labelling plan into a verified live runbook with a gate-first workflow, exact facilitator script, per-item decision protocol, fatigue safeguards, and post-session quality checks.
- Completed the final preparation step for the client’s rejection-labelling round by recovering missing source descriptions, removing source-page navigation contamination, and publishing clean editor-ready text with a verified, idempotent backfill.
- Kept the production pipeline unchanged until the richer-text experiment demonstrates value, while recording the exact integration boundary and acceptance criteria in the existing release issue.

## 2026-07-28
- Closed the release's headline open question by inspection rather than judgement: it had been carried as an unresolved decision for four consecutive sessions, and turned out to have been settled all along by where the component gets deployed. The design it appeared to be choosing between was never available. Recorded as a standing check — before pricing a trade-off, confirm the deployment target hasn't already eliminated one side.
- Measured, for the first time, how consistently the client agrees with his own earlier judgements on the core include/exclude question: 80% across forty repeated items. That figure sets a realistic ceiling on what any automated system can be expected to reproduce, and shows that chasing the last few points of accuracy would be chasing noise rather than signal.
- Prepared the full review deck for the client: re-checked every item's location against its own source page and found fourteen from outside the service area, grouped the near-identical bulk items so they clear in a single pass instead of one at a time, and rebuilt the tool's on-screen instructions, which still described a field removed the day before. Anything the system filled in on the client's behalf is permanently and visibly marked as ours, with the evidence quoted alongside it.
- Consolidated a text-processing rule that had been duplicated across four files into a single definition, after confirming all four produced byte-identical output on eighteen hundred records. One copy had a hardcoded value that would have silently ignored an upcoming experiment. The audit also established that this step doesn't exist in the live pipeline at all yet — a consistency guarantee the project had been treating as implemented was only ever written down.
- Resolved a long-standing discrepancy between two record counts: all forty missing items now have a documented cause, and the earlier reading that nine were unexplained was withdrawn.
- Simplified the client-facing labelling tool from two fields to one after realising the two-field design forced a single answer where an item often has several things wrong with it. The change dissolved two open judgement calls outright — they had only ever been disputes because one category had to win — and removed the deepest blocker on the release's board.
- Re-measured a filtering rule that had been written from assumption rather than data: the existing list caught 29 records and missed 9 more sitting on domains nobody had thought to write down. Replaced an enumerated blocklist with a rule expressed as a fact, and found one entry on the list was actually a legitimate local event being discarded.
- Traced a monitoring gap to its root: the component that records why items are silently discarded had been destroyed by last week's deployment, because it had only ever existed on the live system and was never committed to version control. The audit performed immediately after that deployment could not structurally have detected it — a finding about verification method, not just this one defect.
- Consolidated the release's working documents from four files to two, cut one planned step entirely after proving it duplicated a later measurement, and reduced another step's remaining scope to a single item.

## 2026-07-27
- Deployed the ingestion fix to the live automation platform, then verified it against the running system rather than trusting the deployment report — and found the deployment had silently removed the pipeline's entry point, leaving it unable to run at all despite every component being present and correctly configured. Repaired, re-verified component by component, and executed a clean end-to-end run with the full post-run health-check suite.
- Established a complete audit trail proving the running pipeline now differs from its last known-good state by exactly the intended change and nothing else — twelve added lines, zero removed, across three components.
- Retracted an earlier judgement about a small set of mislabelled records after the client's own reasoning proved better than ours: the records are valid training examples, because the flaw that disqualifies them is handled by a different pipeline stage entirely. Generalised into a written rule for which stage may learn from which records.
- Built and ran the data-preparation half of the release's next evaluation step, deliberately stopping short of the modelling decisions. The script refuses to produce a number until the scoring rules are committed in writing first — this step *sets* the release's quality bar rather than testing against one, and a rule chosen after seeing the result is the rule that flatters it.
- Re-measured the population estimate the release's reframe rests on, this time against a sample nearly four times larger. The two agree to within a point, so the estimate is now confirmed independently rather than quoted from a single reading.
- Two corrections that feed decisions already open: a written filtering rule turned out to be scoped too broadly and would have discarded a fifth of one source's usable listings, and a text-length limit the release has treated as a modelling choice barely constrains the typical record today — it only starts to bind once a separate data-recovery change lands.
- Closed a live data-quality defect in the ingestion pipeline: the largest source's city filter was accepting events from three same-named towns in two countries, because the town name was genuinely correct in every case. Measured against the live feed at roughly 13% of that source's intake — five times what the sampled dataset had suggested, because the earlier detection method could only see events that happened to mention their location in prose.
- Fixed it on a structured address field the API already returns, and deliberately wrote the rule to reject only on positive evidence rather than on a missing field — so a future format change upstream costs a few stray rows instead of silently deleting a source that supplies about 40% of the pipeline. Verified by executing the patched pipeline code against live data: every intended row dropped, none of the legitimate ones.
- Established that the four standing rejection rules are not interchangeable: three describe checkable facts about a listing and can be automated safely, while three require judgment about content and cannot — a keyword approach hits 78% precision on those, and the failures are all the same kind, a rule word appearing as subject matter rather than as the event's nature. Automated deletion is now reserved for the first group; the rest becomes model input.
- Audited the release's own documentation for numbers that were never measured, and tagged three that had been quoted as targets. Adopted a standing convention: every figure carries how and when it was measured, and any number that sizes a decision is checked against whether it describes the world or merely our own collection method.
- Resolved the blocking design decision on the client labelling round: the rejection taxonomy now splits four ways so each category feeds exactly one downstream stage, and the first completed batch is reframed as a pilot rather than rework. Changing the instrument at twelve rows costs two rows of comparability; changing it at a hundred and fifty would cost the batch.
- Documented a selection criterion the business has applied for fifteen months but never written down — events must appeal across communities rather than single one out. Measured it before deciding where it belongs: a keyword approach separates the two cases at only 1.7×, and would have deleted ten events the client actually published. It becomes evidence a model weighs, never a rule that deletes.
- Replaced a self-reported checkbox with observed behaviour, after the client pointed out that someone habituated to a workflow cannot reliably report their own counterfactual. Measured three standing assumptions against cached data and overturned two, including one that would have led to discarding a fifth of the candidate pool at random.
- Found that the largest data source publishes full event descriptions on its web pages that the API integration never requested — meaning a constraint this release has been designing around may be a collection gap rather than a data limitation, and fixable upstream at a fraction of the cost of working around it.
- Confirmed that gap by measurement rather than inference: every live event sampled carries a full description on its own page while the API returns none at all, and expired listings are recoverable too via a route found by reading the site's own client code. Roughly 42% of the labelled dataset has no usable descriptive text, and four fifths of that shortfall belongs to this single source — so the fix is upstream collection, not model compensation.
- Corrected an assumption made earlier the same day rather than letting it stand: the editor's decisions were made with full information available, so the missing text degrades what the model can see, not the quality of the labels. The distinction changes which problem the fix actually solves.
- Documented the failure modes found while probing — listings that silently redirect to a different event, a metadata field that always returns text but never real content, and URL-encoding errors on non-ASCII titles — so the upstream change ships correctly the first time instead of appearing to work.
- Ran the recovery across the full dataset and closed the gap: four fifths of the affected records now carry real descriptive text, cutting the share of records with nothing usable from roughly two in five to one in seven. Staged separately rather than merged in — whether it becomes a model input is a decision, not a side effect of measuring it.
- Found a live data-quality fault while doing so: one source's location filter cannot distinguish two same-named towns in different countries, so a small number of foreign events have been entering the pipeline as local ones — including a few the editor had approved. Filed with a concrete fix, since no tightening of the existing filter can catch it.
- Measured whether a keyword pass could pre-label rejections against the written rules and concluded it should sort the queue, not decide it: roughly one flag in five is wrong, always in the same way — a rule word appearing as subject matter rather than as the event's nature. Recorded as a reviewer aid, not an automation.
- Brought the release's status document back in line with what has actually been measured, marking one long-quoted quality target as unmeasured rather than settled, and turning the work that would set it into an explicit step.

## 2026-07-26
- Designed and shipped a structured labelling round to the client editor — the input that decides which direction the current release takes. Built it as additive columns on the existing dataset rather than a parallel table, with the prior labels frozen and a pre-round snapshot captured, so an in-progress collection can never overwrite work already banked.
- Deliberately framed the ask to avoid biasing the answer: the editor is asked for his own rejection criteria before being shown ours, and picks the wording for the key distinction himself. A field was added to record when a listing's own text was insufficient to judge — which measures the ceiling on what any text-based model can achieve, rather than leaving it as an assumption.
- Audited the client's first completed batch against the specification and found the classification scheme itself was the problem, not the client's understanding: their rejections fall into four kinds, one of which had nowhere to go and was leaking into two other categories at once — corrupting the training data for two different downstream stages simultaneously. Their own earlier free-text notes confirmed the missing category pre-dated our design, and surfaced a selection criterion the business applies but has never written down.
- Reviewed the text-preprocessing step end-to-end and cleared it, but measured that roughly 40% of the rows carry no real descriptive text at all — a ceiling no modeling work can lift. Also found that one field's exclusion rule is silently defeated for the largest data source, so an evaluation arm was not measuring what it claimed.
- Drafted a labelling plan covering workflow, when a reviewer should and shouldn't consult the source page, a risk table with safeguards, and a lightweight quality-control checklist. Deliberately changed nothing in the live collection while the client is mid-task — altering an instrument in flight would split the batch into two non-comparable halves.
- Audited the request before sending and caught two load-bearing figures that had entered planning documents without measurement behind them. One conflated two different rates and materially understated how much of the candidate pool is genuinely usable; correcting it changes which pipeline stage the release's success actually depends on. Amended the decision record and the metrics log accordingly, and deferred the resulting scope questions rather than settling them off a fresh finding.

## 2026-07-25
- Ran the third independent engineering review and reconciled all reads into a single decision: the release pivots from building a section classifier to building an up-front relevance gate, with the existing classifier kept in a suggest-only role behind it. The gate's relevance score also serves as the ranking signal, which is why the two adjacent releases now feed one another.
- Rewrote the release's scope document as a one-week, step-by-step execution plan (cleanup, a fast client-labeling experiment, a zero-training ranking baseline, the deterministic pre-filter, the gate, and a one-week end-to-end dry run), with clear done-when criteria and a new success bar centered on relevance recall and editor effort rather than raw classification accuracy.
- Benchmarked a newer third-party embedding model against the one in use before adopting it, re-running both existing evaluations with the representation as the only changed variable. The result was performance-neutral, so the switch was made on availability grounds and recorded as such — explicitly not as a quality or cost improvement.
- Made the embedding layer provider-agnostic, so either vendor is a one-flag change rather than a rewrite, and kept the benchmark in the repository as a reproducible record behind the decision.

## 2026-07-24
- Commissioned an independent, deliberately un-anchored engineering review to pressure-test whether the release was still solving the right problem — briefed from raw facts and data only, walled off from the team's own diagnosis so it couldn't inherit it. It independently reached the same conclusion the team had been forming: the work is a top-of-list selection problem needing a relevance gate and a ranker, not a harder classifier.
- Validated the direction with a concrete experiment on existing labels: a lightweight keep-vs-drop model cleanly separates relevant from irrelevant events, and demonstrably outperforms tuning the current model's confidence threshold for the same job — retiring a path the team had been parked on.
- Held the scope decision open pending a second independent review, rather than committing off a single opinion.
- Ran a live classifier demo with the client: 30 real scraped events, sectioned by the editor cold, then compared against the model's calls. Decomposing the disagreements by cause showed most failures belong to two pipeline stages that don't exist yet — an up-front relevance filter and a downstream ranker — rather than to the classifier itself.
- Turned that read into a ranked, whole-release problem inventory separating root causes (training data drawn from a different population than production serves) from measurement issues and genuine model gaps, to be reconciled into the release plan next session before any further tuning.
- Added a reusable demo tool that samples raw candidates, classifies them, and prints a blind-then-reveal scorecard for structured client review.
- Restructured the release's design document from a sprawling append-only working log into a lean, current-state reference — relocating accumulated build history (probe results, evaluation records, superseded design notes) into a dedicated build log so the live plan reads in a single pass.
- Promoted the release's pre-registered pass/fail acceptance criteria into the formal decision record, closing a gap where the release gates lived only inside a working document.
- Verified the restructure with an independent review pass, confirming no decision or measured result was lost and no figures drifted in the move.

## 2026-07-23
- Built the offline transfer-test harness for the section classifier: joins editor labels to raw candidate text, constructs the production serve-time text recipe, caches embeddings for two feature variants, and locks in pre-registered evaluation gates before any result is seen.
- Designed the classifier's abstention rule — when to decline to place an event rather than guess — from a two-signal read of prediction confidence and margin.
- Diagnostic analysis found that model confidence separates in-scope from out-of-scope events only on a representative sample (not on the deliberately hard one), showing the abstention threshold must be calibrated on a different dataset than first planned.
- Refined the studio's public case-study page: rewrote the build write-up for factual accuracy, added a metrics summary band, realigned the service offer, and verified the mobile layout before deploying.

## 2026-07-22
- Renamed the section-classifier scripts to name their underlying representation (word-frequency vs. semantic-embedding), keeping the module organized by the problem it solves, and rewrote its README as a producer/consumer data-flow map so the pipeline can be navigated at a glance.
- Built an interactive 2D visualization of the embedding space, colored by editor section, as a sanity check on class separability ahead of formal evaluation.
- Ran cross-validated evaluation across two embedding representations; selected the stronger on per-class recall and retired the weaker.
- Audited the text-processing pipeline to confirm training and serve-time inputs match ahead of the transfer evaluation.
- Captured a baseline measurement of the human-review queue before an upcoming pipeline change closes that measurement window permanently, and found the queue is dominated by events that an automated filter should have removed rather than genuinely ambiguous ones — redirecting effort from classifier tuning toward a missing filtering stage.
- Triaged an external technical review of the classifier against the project's own pre-registered decisions, establishing that its headline recommendation rested on a mismodelled version of the system, then commissioned an independent expert review — prompted according to the model vendor's official guidance rather than intuition — to pressure-test the plan from a second angle.
- Consolidated the surviving proposals into a ranked improvement backlog anchored to the three measured constraints that actually limit accuracy, scheduled against the upcoming transfer evaluation, and added a reusable internal command for briefing specialist review agents.

## 2026-07-21
- Audited the completed 400-event editor labeling deck and measured editor self-consistency on unannounced repeat pairs — isolating include/exclude as the unstable boundary rather than section placement.
- Pre-registered the classifier's evaluation gates (minimum per-class recall, abstention coverage, and an ablation switch rule) before any model results existed, locking the evaluation against post-hoc threshold tuning.
- Caught and closed a train/serve text mismatch: the evaluation now scores the exact text recipe production will feed the model, with source-category inclusion settled by a pre-registered ablation rather than assumption.
- Built and cached semantic-embedding representations of the full labelled training corpus using two model sizes, with per-model caching keyed to a content hash so re-runs are free and reproducibility is verifiable without storing the large binary matrices in the repository.
- Checked the project's chosen approach against the published research rather than relying on internal assumption, and reversed an earlier claim in the process: the literature supports training a classifier on the collected labels over prompting a general-purpose model, and the corpus is well past the point where that advantage takes hold.
- Audited the frozen roadmap and metrics documents against the active release plan for the first time since the release opened — surfacing a decision rule written months ago that nobody was applying, a measurement baseline that had quietly gone uncaptured, a missing regression benchmark, and a tracked task scheduled to occur after its own deadline (now corrected).
- Rewrote the release plan around an eight-step closing sequence with an explicit scope boundary, replaced the evaluation instrument that the previous approach's retirement had invalidated, and added an automated check so time-limited measurement windows are surfaced at session start instead of being missed.

## 2026-07-20
- Reorganized the project's Python tooling around the problem each part solves rather than the release that produced it, consolidating two overlapping folders into one home with a single shared environment. Every affected script was re-run afterwards and reproduced its prior results exactly, confirming the move changed no behaviour.
- Two latent defects surfaced during the work: an undeclared dependency that had been silently blocking an analysis script mid-run on every execution, and an ignore-rule pattern that would have quietly stopped tracking committed data files. Both fixed, with the second documented as a trap for future folder additions.
- Hardened the internal working protocol so its guidance can no longer name a technique the project has already abandoned, and converted three deferred follow-ups into tracked issues rather than carrying them as prose a third session.
- Finished and ran the vocabulary-transfer probe for the section classifier, including a diagnostic that catches when a metric is computed on an unrepresentative subset of a model rather than the whole thing — the initial reading looked marginal, but the full-model measurement showed the model's raw-text vocabulary coverage falls below the pre-set viability threshold.
- Decided to drop the current text-vectorization approach and pursue a semantic-embedding representation instead, targeting the specific failure mode the probe identified rather than a general accuracy tuning pass.
- Verified the final labeling batch and ran a before/after comparison across the two halves of the label set to confirm they can't be statistically pooled, given a large shift in editor rejection rate between them — both halves are now scored separately rather than combined.
- Completed a structured recall/review pass on this session's methodology, extending the ongoing personal knowledge base with the new concepts (a vocabulary-transfer weighting technique, a pre/post-intervention comparison method, and a survey of text-representation options and their tradeoffs).

## 2026-07-19
- Locked the release's revised scope: a two-stage design (an include/reject filter ahead of the section classifier), with the evaluation gate redefined so each stage is scored on its own question — resolving the label-conflation issue surfaced by the morning's criteria session.
- Shipped the final 200-event labelling batch after a full integrity audit (repeat-pair placement, contamination checks against the criteria session, formatting), and recorded in advance how the pre- and post-session halves of the labels will be scored separately.
- Built the first blocks of the vocabulary-transfer probe with pre-registered pass/kill thresholds; its event-blindness gate passed decisively, confirming the trained model can read essentially all production candidates.
- Ran a structured criteria-elicitation session with the editor using fresh proxy events he had never seen, rather than replaying his own past decisions — which would have invited him to defend or reverse them rather than rule on the merits. His rejection rate replicated almost exactly, establishing the pattern as a real editorial criterion rather than labelling noise, and surfacing the rule behind a contradiction that reading the published history alone could not resolve.
- Captured the editor's actual selection funnel for the first time: the bulk of the work is a high-volume rejection pass that no pipeline component currently implements, with ranking and placement downstream of it. This reframes which stage carries the automation value, and the volumes are now recorded against the project's baseline metrics.
- Established that the rejection label conflates two different decisions — failing the criteria versus being outranked in a given week — meaning the current evaluation target is not purely a function of its input. Logged as an open question against the release's accuracy gate rather than quietly worked around.
- Checked two client assertions against the data during the session rather than accepting them: one was incorrect, and one was accurate but carried no action once tested against how the ingestion window actually works.

## 2026-07-18
- Built and shipped the editor's 400-event hand-labelling deck, delivered as a filtered Airtable workspace with batched views so the work can be done in sittings. Re-scoped the exercise mid-build: with the model measurably short of its own release gate, the sample was re-weighted from pure evaluation toward training value — while retaining a smaller representative slice, since a deliberately-hard sample can measure neither real accuracy nor the confident-but-wrong failures that confidence thresholds structurally cannot catch.
- Designed the sampling around three failure modes found by inspecting the data: hardest-to-classify events are often the ones a human can least judge (so label quality would be worst exactly where it matters most), single-activity venues flood an uncertainty-weighted draw with near-identical low-signal listings, and repeated quality-control items placed too close together would tip off the reviewer and silently void the entire consistency measurement.
- Derived the content filters from measured editorial behaviour rather than assumption — including a language policy read off 1,500 published events, scoped by venue locality rather than by language itself, so local multilingual community programming survives while genuinely foreign listings are removed.
- Audited the upstream workflow and found no content-based rejection stage exists: the intended business filter is computed but never applied, and a geography field records the search location rather than the venue's, making it unusable for filtering. Both logged as defects.

## 2026-07-17
- Wrote and validated the first end-to-end section classifier: raw published history → cleaned training set → TF-IDF features → fitted model → inspected what it learned. Cross-validated accuracy held flat across every hyperparameter tried — evidence the current ceiling is the task's, not the model's, which sharpens the case for the planned representation comparison.
- Inspected the model's learned vocabulary per section and confirmed it keys on genuinely meaningful words rather than incidental artifacts, with two adjacent categories separating more cleanly than the design had assumed — a finding to be checked against the confusion matrix.

## 2026-07-16
- Locked the classifier validation's decision thresholds **before** running any measurement (pre-registration): pass/kill lines for vocabulary coverage, a workload-blindness ceiling derived from the automation budget, and the margin an alternative representation must clear to justify switching — each gate tied to the decision it resolves, so a marginal result can't be rationalized after the fact.
- Caught a probe-invalidating mismatch before it ran: the baseline model trains on titles *plus* descriptions, but the transfer check was staged against titles only. Inspected the production fields' real content and re-staged the test corpus as full serve-time text (title + description + category tags per event).
- Restructured the release scope doc current-truth-first — settled design, open decisions, live plan, parked leads, frozen history — resolving the accumulated "supersedes" layers and stale cross-references in one pass.
- Client session: booked the editor's hand-labelling of 400 raw events across two sittings, plus a scaled forced-choice round. Sized the ask on statistical power rather than convenience — the originally-scoped sample's confidence interval straddled its own pass/fail line, making the test unable to answer its own question.
- Collected per-source editorial rulings: none maps deterministically to one section, which retires two planned rule-based shortcuts and simplifies the model's training set. The signal he did give is rate-shaped ("rarely this section") — expressible as a learned feature, not a hardcoded rule.
- Resolved a recurring venue's ambiguous placement from the published history rather than by asking: identical listings appear under two sections in a regular rotation, confirming the "flag it, don't guess" design handles it with no special-casing. Traced the rotation to an expired sponsorship — a reminder that 15 months of history encodes past commercial arrangements, not just editorial judgment.

## 2026-07-15
- Scoped the classifier's pre-build validation down to a single decisive measurement after a method-fit review — per-source diagnostics were deferred as a fallback, since they wouldn't change the go/no-go decision and most sources lack the sample size to support a read.
- Ran the post-ingestion health-check suite against a refreshed candidate pool (~2,700 events): data integrity, per-issue depth, and duplicate detection all clean. Found that the pipeline's stored source field is display-only and blank on ~19% of records — source must be derived from the event URL, or a fifth of the pool (concentrated in one major source) would be silently dropped from downstream features.
- Retracted an unfounded assumption that the classifier's measured accuracy was near the task's natural ceiling — the supporting evidence came from a deliberately hardest-case sample and couldn't carry the claim. Restructured the release plan around cheap measurements resolving each open decision in turn, rather than a front-loaded design reviewed up front.

## 2026-07-14
- Completed the foundational ML primer underpinning the R7 section-classifier work — cross-validation, confusion-matrix diagnostics, and the overfitting/bias-variance tradeoff — establishing the evaluation methodology for the classifier build.

## 2026-07-13
- Locked the section-classifier's v1 feature set after measuring real data-availability across the live candidate pool: event descriptions are missing on ~47% of the freshest events, but the picture is source-specific — the largest source supplies structured category tags instead, so the true "no usable signal" rate is only ~15%, concentrated in a few small single-venue sources.
- Turned that measurement into a design decision: events from fixed-audience venues (always the same section) will be routed by a simple rule rather than the model, keeping the classifier focused on genuinely ambiguous events — with the list of such sources sent to the editor for confirmation at the next meeting.
- Built a reusable tutoring skill for working through technical concepts hands-on, and used it to work through the classifier's core mechanics (feature representation, linear models, and honest train/validation/test evaluation).

## 2026-07-12
- Corrected a documentation error caught during a review of past decisions: the published-issue history had been mischaracterised as a mechanical date-ordering, when it actually reflects editorial selection and arrangement — a distinction that materially increases how useful that history is for later ranking work. Also recovered a small, genuine editor keep-vs-reject signal from a single curation session (usable as a directional sanity check for the future scoring release) and logged a data-hygiene fix for a mislabelled field.
- Opened the section-classifier scope review and caught a flawed data plan before building on it: the intended way to rebuild a realistic training set (matching published events back to raw scraped listings) rests on the two being the same events, which they aren't yet — so it was retired in favour of a cleaner three-stage validation sequence that measures the real question directly (does a model trained on polished titles transfer to raw production titles).
- Settled the classifier's category set on a structural basis rather than a tuning one (one audience section arrives through a separate intake the classifier never sees, so it's correctly out of scope), and staged the clean input corpora for the first, cheapest feasibility check.
- Editor validation of the hardest section-boundary cases returned ~80% self-consistency, establishing the label-noise ceiling that bounds classifier accuracy on that pair; captured as a design input.
- Refined the classifier's pre-build validation plan (per-source vocabulary diagnostics) and specified an abstention/"flex" handling path for genuinely ambiguous events.

## 2026-07-10
- Overhauled the project's root README and added a top-level repository map, then wired it into the end-of-session routine so the layout doc stays current on its own rather than needing a periodic manual rewrite.
- Closed out the summer planning cycle: two-week sprint redrawn against the R7-before-R6 reordering; the release-writeup obligation now rides each release's close (timeboxed) instead of batching at project end; retired the temporary planning-handoff doc.
- Built a personal operations layer around the project: a gitignored `summer/` workspace (plan, learning positions, daily journal) plus two session tools — a morning brief that renders the day from current state, and an evening checkout that records non-project work — with the project-vs-personal logging boundary documented for future sessions.
- Filed #89 (debt, milestoned R7): rename the release-named Python tooling package (`r6_eval/`) to a durable, function-named home at W6 start, with the folder-move safety checklist attached to the issue.

## 2026-07-09
- Found the event-ranking phase depends on a reliable automatic event-categorization step (sorting events into audience sections) that wasn't dependable enough to build on; reordered the plan to build that classifier first rather than layer ranking on a shaky base, and recorded the sequencing decision.
- De-risked the classifier before committing: ran a feasibility measurement on 15 months of historical categorizations (approach viable) plus an independent blind AI design review that converged with the existing plan while surfacing improvements; design captured in `docs/r7/`.
- Isolated the evaluation tooling in a pinned per-project Python environment for reproducibility.
- Built an offline evaluation harness and forced-choice pair-collection tool for the event-ranking scorer: it generates matched candidate pairs for an editor to judge, then grades competing scoring methods — a heuristic baseline, a language-model comparator, and a learned ranker — head-to-head on held-out judgments with bootstrap confidence intervals.
- Audited the editorial record to pin down the scorer's training signal, confirming the target must be the editor's directly-elicited preferences (collected via the new tool) rather than inferred from historical output, and set a data-first plan to choose the scoring method by measured agreement.
- Independently reproduced the section-classifier feasibility result to confirm it wasn't a one-off, recovering an undocumented detail about how the original measurement was scoped and clarifying which accuracy number reflects the genuinely hard categorization task.
- Built a reusable, documented tool that surfaces the hardest-to-categorize historical events (the ones the model is most torn between two adjacent audience sections) so the editor can re-judge them — measuring how consistent the human's own categorization is, which sets a realistic ceiling on any automated classifier.
- Captured the editor's categorization rules from the client meeting (hard placement rules, what makes an event unsuitable, and the tie-breakers for genuinely ambiguous events) to feed the classifier design.

## 2026-07-08
- Stress-tested the R6 event-scoring design (imitate the editor's selections vs. optimize for clicks) and confirmed the imitation approach; measured the newsletter's slot-position effect on engagement to ground the decision in data rather than assumption.
- Ran an independent, blind AI critique of the R6 scope as a pre-build quality gate, then set a data-first plan to resolve its findings before finalizing.

## 2026-07-07
- Reviewed the newly built event-ranking evaluation dataset end-to-end and hardened it for reuse: added human-readable event names, consistent terminology, and auto-generated spreadsheet + summary outputs alongside the raw data, plus a full legend/FAQ so the dataset is self-explanatory to a non-technical reader.
- Stress-tested the data's integrity — traced an apparent click-count anomaly to a spreadsheet sorting artifact (the underlying data was sound) and confirmed the label design is correctly normalized for the real, varying section sizes in the historical record.
- Refreshed the evaluation dataset against the latest click history and *measured* — rather than assumed — how long reader clicks take to settle, finding they plateau within about a week; used that to set a principled data-cutoff, then froze and version-controlled the dataset as the canonical "answer key" for the ranking phase.
- Mapped the full candidate-signal inventory for the ranking phase from live pipeline data — separating the few reliably-populated fields worth using from the sparse ones — and framed the phase's scope: automate the editor's choices first, with a separate, later effort to *improve on* them parked as tracked future work.
- Drafted and committed the scoring-phase design document: resolved the last open data checks (venue names proved consistent enough to use as-is; several legacy fields ruled out with measured evidence) and decided the scoring architecture — a transparent weighted score combining source and venue track records with a language-model read of event content, grounded in the editor's actual past selections.
- Quantified what the newsletter's audience size can and cannot statistically prove about pick quality, and set validation accordingly: offline backtests against editor history plus a live editor-agreement measure as the release gate, with click impact monitored rather than promised.
- Documented the restraint list — the heavier machine-learning methods deliberately *not* used (learned rankers, fine-tuning, recommender-system machinery) and why each is mis-sized for a one-editor, single-audience newsletter.

## 2026-07-06
- Built the evaluation dataset for the upcoming event-ranking phase: joined 15 months of newsletter click data to the published-issue history, labeling each past event by how well it performed against the others in its section. Grounded the design in standard information-retrieval practice (relevance judgments from implicit click feedback) and measured a clear reader position-bias effect, deliberately preserving it as a signal to account for later rather than scrubbing it prematurely.
- Pressure-tested the plan before building: caught and fixed a record-matching flaw that would have silently mis-linked recurring events, and right-sized the claim so the offline check informs — but doesn't replace — live validation.

## 2026-07-04
- Closed out the two remaining release-closure tasks from the source-expansion phase (workflow archival, adapter/integrity disposition).
- Audited configuration portability ahead of a future second-city launch — found and corrected a stale planning snapshot, and scoped the remaining config-centralization work into the next phase rather than building it prematurely.
- Found that invalid-record rejection during ingestion wasn't being logged anywhere retrievable, closing a real observability gap — built a durable, automatically-surfaced record of what gets dropped and why, which immediately caught one source silently failing to provide links for its events.
- Scoped the remaining source-expansion-phase closure work into two tracked items (a comprehension sign-off and a release writeup/repo-polish pass), and worked out the drafting plan for the upcoming event-ranking phase's design document — including a pressure-test that trimmed the plan down to what the phase's real open question actually needs.
- Event-ranking phase planning: validated the current pipeline's data against an earlier design audit — event source diversity and venue/location fields, previously unusable, are now populated across the board following the source-expansion work, reopening the scoring-method design space.

## 2026-07-03
- Held a client review meeting confirming the source-expansion phase is complete, then acted on client input to extend the cooking-school source to also include its multi-week programs and camps (previously limited to single-evening classes). Inspected the live feed to confirm each program arrives as a single event — no duplication — and fixed a title-cleaning step that would otherwise have stripped a camp's name down to just its week label. Verified live with the full health-check suite green.
- Began scoping the event-ranking phase: rather than encoding the editor's stated preferences (which are intuitive and hard to specify), the plan is to ground a baseline in 15 months of the editor's actual past selections and let a backtest decide whether a scoring formula or a language-model picker is the right tool — avoiding sophistication the problem doesn't warrant. Built a set of real head-to-head event comparisons to serve as the evaluation set.
- Completed a full data-field audit across every event source, confirming exactly what information each one provides beyond what's currently used — surfacing several free signals (ticket pricing, availability, category tags) worth capturing ahead of the ranking work. Designed the rollout plan and opened it as tracked work for a future session.
- Shipped that rollout: added ticket-price and category signals across five event sources, and made sold-out/full events drop out of the pool automatically instead of being shown to the editor. Deliberately built a smaller, higher-value version of the original plan after re-checking which of the proposed fields actually had a use — verified live with the full health-check suite green.

## 2026-06-30
- Added The Chef Upstairs (a local cooking school and newsletter partner) as a new source, completing the planned set of venue-specific sources. The obvious data endpoint — the store's public product list — turned out to omit the one field the pipeline can't reconstruct: the class date. After probing every surface, integrated via the booking widget's own schedule feed, which is the only place the dated class occurrences live. Verified live: 100% of its events are exclusive to this source (net-new date-night/couples coverage), full health-check suite green.
- Enriched each class with its full menu/experience description by joining a second store feed on a shared key — feeding the content signal that upcoming scoring and classification work depends on, while failing gracefully (events still flow if that lookup is unavailable).
- Documented the endpoint-discovery methodology end to end: how to read a page's own source to find the data feed it calls (no browser automation required), when that's faster than scrolling network requests by hand, and why a clean-looking JSON endpoint is not automatically the right one — the field set decides.

## 2026-06-26
- Added Pinot's Palette (a local paint-and-sip studio, and a newsletter partner venue) as a new source. After probing every access method — including a structured data endpoint surfaced via browser dev tools — the studio's own landing page proved the best surface: it lists every upcoming class on a single page with date and title inline, so one fetch captures the full calendar with no follow-up requests. The dev-tools endpoint turned out to be analytics tracking that omits event dates, and the dedicated calendar view only showed the current month; documented both so the choice is evidence-backed.
- Verified live: every class correctly dated and located, 100% of its events exclusive to this source (net-new coverage for date-night and older-adult segments), full health-check suite green.
- Hardened three source integrations against transient network drops by enabling automatic retry on their per-event fetches, while deliberately leaving single-request sources to fail loudly — so a real outage still surfaces instead of being silently masked.
- Added the City of Richmond Hill's official municipal events calendar as a new source. After probing every access method, integrated via the calendar's structured feed rather than scraping the visual month grid — the grid silently hides events on busy days behind a "view more" link, so the feed captures ~20% more. Filtered out government/committee meetings at ingestion while keeping community and cultural events.
- Confirmed the new source adds genuinely distinct coverage: ~90% of its events are exclusive to it (City-run galleries, seniors' programming, observatory tours), with zero overlap against the other Richmond Hill source added the day before.
- Validated parsing in isolation before any live write, then verified live — every event correctly tagged and located, full health-check suite green.
- Investigated a small source that appeared to stop adding events: confirmed via its live data that the integration is healthy and the quiet period is genuine, not a broken feed. Turned the finding into a concrete design for lightweight per-source health monitoring once the pipeline runs unattended.
- Scoped how the project's database platform should be used at client handoff — which features genuinely improve the workflow vs. add complexity, with a clear boundary keeping core pipeline logic in code. Documented the plan against the handoff release, including a client access model that prevents accidental breakage of the automated pipeline.

## 2026-06-25
- Added a new community/municipal event source (OnRichmondHill). Its RSS feed was capped at ~10 items, so after probing every available access method, integrated via a paginated page-by-page scrape that captures the full forward calendar — ~4.6× more events. Validated the parsing in isolation before any live write, then verified live; ~70% of its events are exclusive to this source, directly broadening coverage of local civic events.
- Refactored the source-overlap monitoring to trust provenance the pipeline already records, so newly added sources show up automatically with no per-source code edits — removing a recurring maintenance step.
- Audited the classification pipeline to baseline a future cost-savings metric: measured that ~86% of event classifications currently route to an LLM (with a free rules-based pre-filter handling the rest), establishing the "before" picture for a planned trained-classifier upgrade. Captured the measurement method and savings framing so the comparison stays honest and reproducible.
- Closed a geographic-accuracy gap in the ticketing-platform feed: added a strict allowed-city filter so events from neighbouring towns (Newmarket, Aurora, Toronto, and others) no longer slip into a newsletter scoped to three specific municipalities. Before changing anything, simulated the filter on real feed data to prove every removed event was genuinely out-of-area — and caught a case where a naive rule would have wrongly dropped events at a beloved local heritage venue.
- Verified the fix on a live run (every kept event now in-area), cleaned 50 pre-existing out-of-area records from the pool, and confirmed the full health-check suite still passes.
- Implemented the client's "include online events" decision as a source-aware rule rather than a blanket filter change: kept genuinely-local library virtual programs (yoga for older adults, retirement planning, virtual tutoring) while dropping global/foreign webinars that a broad ticketing platform was mislabeling as local — and purged 72 already-contaminated records.
- Audited every ingestion branch to locate where online events were being kept, dropped, or mislabeled before changing anything; verified the fix end-to-end on a live run and confirmed the full health-check suite passes.

## 2026-06-24
- Held a client review that closed the source-expansion sign-off: confirmed the full source list, secured the client's commitment to the weekly manual-intake step, and resolved four outstanding editorial decisions (online events, big-event handling, trusted-venue list, feed cleanup).
- Settled a "which venues to add" question with data rather than guesswork — counted how often each candidate venue had actually been featured across 72 past issues, which collapsed five possible builds down to the two the editor genuinely relies on.
- Built the Vaughan Public Libraries integration into the live ingestion pipeline — a two-step calendar-grid + per-program-detail scraper covering all 14 branches — and verified it end-to-end, adding ~200 civic/library events to the candidate pool. Restructured the pipeline's merge stage to stay within tooling limits as sources scale.
- Vaughan Public Libraries source: completed a deep integration re-probe and revised the ingestion method to a calendar-grid scrape (all 14 branches, dated occurrences) plus a per-program description fetch — improving coverage and data completeness over the original single-page approach. Documented the full surface evaluation in the source register.
- Completed a full source-reconciliation audit: catalogued every event source the client uses against what the pipeline already ingests, then evaluated each candidate by the supply it *uniquely* adds rather than its raw size — dropping redundant aggregators and identifying two civic/library sources worth adding.
- Probed the shortlisted new sources hands-on (rather than by assumption), confirming clean integration paths and measuring real overlap with existing feeds, so the build-vs-skip call for each rests on evidence.
- Added a publish-time safeguard that blocks any featured event with a missing link from going out with a dead link, and built a monitoring check that flags when the manual Facebook intake has gone quiet — surfacing a missed submission to the operator before it can thin out an issue.
- Closed out a backlog of older tracked items by verifying each against the live system: several were already resolved by recent design changes, one was reclassified to a later release, and a parser fix was carried into the production workflow so it no longer diverged from the tested version.

## 2026-06-23
- Hardened the event-deduplication logic so the richest record (real description + primary link) wins when multiple sources list the same event, replacing an order-dependent rule that could keep the weaker copy.
- Restructured AllEvents ingestion to store organizer, popularity score, and categories as discrete, queryable fields instead of one concatenated text blob — cleaning the data that feeds downstream event scoring; backfilled 487 existing records.

## 2026-06-22
- Validated the Facebook intake's AI extraction step with a purpose-built test harness that grades model output two ways: structural correctness (does it parse) and content accuracy (does it match a hand-labeled answer key) — separating well-formed output from actually-correct output.
- Hardened the intake parser to absorb run-to-run formatting nondeterminism from the AI step deterministically, and tightened the extraction prompt to never guess a location it can't read — converting a silent wrong-value failure into an honest blank for the editor to resolve.
- Proved the Facebook intake works end-to-end on a real submission, and in doing so found and fixed a bug that was silently discarding every manually-sourced event before it reached the candidate pool.
- Resolved how the pipeline should reconcile the same event arriving from multiple sources: keep the richest record rather than the last one in, so source attribution stays honest and the data feeding future event-scoring stays clean.

## 2026-06-21
- Built a manual Facebook-events intake path: the editor screenshots the local Facebook events feed, an AI prompt converts it to a clean structured table, and a simple form feeds those events into the same pipeline as every automated source — capturing high-engagement events that have no public API.
- Wired Facebook in as a tenth source branch in the live ingestion workflow, with a tailored rule that lets these manually-sourced events through and defers link collection to the point an event is actually selected for publication.
- Established release sign-off governance: every unit of work is a tracked issue assigned to a release milestone, and a release closes only when its milestone is fully reconciled (each issue completed or explicitly deferred with a reason) — a lightweight, audit-clean process that prevents work from silently slipping between releases.

## 2026-06-20
- Added a seventh event source — the Unionville (Main Street BIA) community calendar — to the live ingestion pipeline, contributing curated neighbourhood, gallery, and festival events; closes the additive-source phase of the current release.
- Improved the cross-source duplicate audit to identify each event by its true originating feed rather than its outbound link — fixing mis-attribution for curated "link-out" sources that point to third-party hosts.
- Completed a full reconciliation of the client's source list against the live pipeline — every requested source now has a recorded disposition (live, deferred, or out-of-scope) and nothing is silently missing.
- Tightened the project's own process hygiene: open work now lives in the issue tracker rather than session notes, with an end-of-session gate that prevents to-do items from quietly falling through across work sessions.

## 2026-06-18
- Internal: reviewed the visitvaughan.ca integration's request format to confirm the minimal set of parameters needed — no functional change.

## 2026-06-17
- Added a sixth event source — the Visit Vaughan (Tourism Vaughan) calendar — to the live ingestion pipeline, contributing curated civic, festival, and major-venue events the other automated feeds don't surface.
- Hardened the cross-source duplicate audit: a per-source overlap tally (how much each source re-lists vs. contributes net-new) and a venue+date pass that flags same-event duplicates titled differently across sources; also purged legacy duplicate rows from the candidate table.

## 2026-06-16
- Added a pipeline observability layer: automated post-run health checks for data integrity (catches silent regression of editor-approved records), candidate-pool depth vs. per-issue floor, and cross-source duplicate health — bundled into a single runner with persisted, documented tracking outputs.
- Re-exported the live R1 ingestion workflow to `workflows/NLAP R1.json` — now reflects the AllEvents 3-city branches (Vaughan/Richmond Hill/Markham) and the batched Airtable upsert rebuild. Brings the repo back in sync with the live n8n pipeline.
- Rebuilt the source-evaluation reference doc from a 600-line chronological log into a structured, maintainable reference: a single source register (status/method/verdict per source), per-source build specs, the probe methodology, and an append-only probe log — so each fact has one maintained home instead of being restated across the file.
- Reorganized the documentation system by durability: durable references (source register, scrape methodology) moved to a stable top-level home, superseded planning archived, and added a `docs/README.md` index mapping every document to its type and update rule — eliminating the cross-document drift that comes from the same fact living in two places.
