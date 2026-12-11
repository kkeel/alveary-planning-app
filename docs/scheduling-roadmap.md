# Scheduling roadmap — 2027–28

> **December 11, 2026 — owner-approved revision:** One mutable canonical catalog per school year, with a stable release ID. Refreshes update its rows transactionally and retain small audit reports, not full duplicate revisions. See [canonical-year-refresh.md](canonical-year-refresh.md). Earlier references to immutable per-refresh snapshots or release adoption are superseded; publication routes and year isolation remain in force.

Owner decisions confirmed December 11, 2026. See curriculum-publishing-contract.md and curriculum-refresh-roadmap.md. Existing 2026–27 app remains untouched.

## Approved experience
- One connected family schedule per school year; individual student, family and teacher projections of the same sessions. No independent copies per view.
- Default Monday–Friday; any nonempty subset of seven weekdays. Changing active days must not delete placements.
- Year-round default with optional term-specific schedules. Proposed implementation: copy default or another term on explicit customization; preserve earlier terms. Editing scope must be explicit. PDF snapshots before changes; no alternative editable schedule library in initial scope.
- Use actual Airtable Scheduling Method (Use all, Choose one, From topics), never infer. Preserve recommendation IDs, grade bands, WK+, MIN+, period, attention and notes.
- Reuse course-definitions.mjs, topic-assignment.mjs and arrangement-inheritance.mjs. Unset arrangement operates as Separate without writing back; explicit Combined supports compatible participants. General arrangement edits from Scheduling reflect in My Plan; occurrence-only participant edits do not silently alter general preferences.
- Grade 7 only for initial sample testing. Staff-owned sample remains read-only, printable, release-gated; copying creates independent member placements. Incomplete draft placements are developer-only and never silently assigned days/positions.
- Fixed weekly lessons, loops, time blocks, optional start times, morning/afternoon, independent work, shared teaching. Lunch/breaks/routines are schedule-only activities, not curriculum courses.
- Preserve legacy quick-add/remove, drag-and-drop, weekly target counts, student/day panels, grade filters and afternoon controls. Separate recommended, intended and placed values.
- Dedicated print rendering, not browser-board CSS alone: compact weekly grids, checklists, daily plans, term agendas, loops, printable tiles and year/month calendars. Page-fit and legibility are acceptance requirements.
- Calendar has school days, terms, breaks and events; dated exceptions do not rewrite weekly patterns.

## Implementation checklist
- [x] Initial read-only audit of Airtable, development Supabase, legacy js/schedule.js and print CSS, and new planning adapters.
- [x] On-demand year-bound catalog validation and transactional canonical refresh; no member plan changes. Owner verified an Airtable edit appeared in the app after refresh alone (December 11, PRs 261–266).
- [x] Explicit scheduling method import and draft sample storage in canonical database.
- [ ] Validate Grade 7 sample completeness and implement read-only preview/import gating; never publish draft placements.
- [ ] Activity resolver and tests for inherited/excluded/topic-only assignments, shared contexts, custom courses, separate defaults, Use all/Choose one/From topics and missing data.
- [ ] Family scheduling persistence with term arrangements, session participants, active weekdays, optional time and loop support; workspace authorization tests.
- [ ] Scheduling desk, Grade 7 sample preview/print/import, print studio and calendar.
- [ ] Flexible views, term agendas, loops and time blocks; realistic family and print QA.

## Audit baseline (December 10)
107 reusable Airtable recommendations; 12 draft samples; 162 placement records (86 Grade 7). Supabase staged 298 recommendation connections, expected 299 against then-current staged editions: 296 matches, 3 missing, 2 stale. High school World/U.S./Ancient History affected. Refresh rather than hand-patching; recount live. Grade 7 is the only initial test sample, not certified complete. Missing method in catalog_editions must be addressed explicitly.

## Release safeguards
Official titles/guidance may refresh with validated stable IDs. Preserve member durations, placements, participant choices and custom titles. Removed/replaced activities require review, never silent deletion. Existing plans pin release IDs; reconciliation must verify dependent references when source identities retire or change; no per-refresh adoption is required. Do not automatically publish or modify existing release routes.


## December 11 handoff — begin here next session

Core curriculum migration accepted by owner: PR 264 runtime curriculum integration, PR 265 optimistic library removal/custom book deletion (browser verified), PR 266 retirement of application snapshots (deployment successful). Owner confirmed an Airtable course description edit was visible after only the Refresh development curriculum workflow and browser refresh. No Pages redeployment required. Historical JSON under tests/fixtures is test/type-only; do not restore runtime imports. Reviewed public resource notes and book cover mapping remain separate. Supply image sync, image-status writeback and resource-note publication are deferred, not scheduling blockers.

Development repo: kkeel/alveary-planning-app; app https://plan.alveary.org; Next.js/React static export to GitHub Pages, Supabase development project fzitmrzuxxdmvrhftdkr, Memberstack entitlement. Keep live 2026–27 course-picker/planning.alveary.org untouched. Canonical 2027–28 draft release 2f0d2641-be1c-4f60-833a-4f09b10accf6. No production route activation. CurriculumProvider loads public-curriculum endpoint; protected member links/discounts stay in separate member endpoint. DemoPlanContext handles confirmed snapshots and optimistic private mutations. Scheduling page is still a placeholder; no schedule persistence implemented. Recount database before implementation rather than relying on historical counts.

### First implementation PR: activity resolver (not drag-and-drop yet)
1. Inspect actual canonical edition scheduling recommendation and sample placement schema, current effective topic assignments, custom course schedules, arrangement inheritance and current endpoint payload. Confirm source IDs, schedule recommendation types, grade band matching and priority fields. Inspect legacy course-picker js/schedule.js, print styles and Dynamic Planning Tools workbook as reference, not as code to blindly port.
2. Write a pure, tested resolver from selected courses/topics and assigned active students to schedulable activities, preserving parent context and topic edition identity. Do not count both parent and children blindly. Use all = applicable recommendation rows; Choose one = explicit choice among applicable rows; From topics = resolve selected/assigned children. Check exact grade-band semantics and ambiguous or missing recommendations; surface unresolved guidance rather than guessing. Custom courses use their explicit schedules. Retain provenance for shared topics, avoid duplicates without accidentally merging distinct lessons.
3. Keep recommended frequency/duration, member intended frequency/duration and actual placed counts/minutes separate. Preserve WK+, MIN+, attention, section and notes as guidance. Unset arrangement behaves as Separate without writing back; Later remains visible for review, not auto-placed. Check exact rules against current adapter tests. Separate general student/topic preferences from actual session participants; explicit compatible combinations and quick combine on board.
4. Add synthetic and Grade 7 read-only fixtures/tests: inherited/excluded/topic-only assignments, combined courses, shared topics, mixed grades, independent/custom activities, Choose one, no recommendation, later, retired source IDs, stable identity under refresh. No member schedule writes in this PR. Decide unresolved semantics with owner before freezing schema.

### Following PRs (proposed sequence, not implementation commitments)
- Secure family/year schedule schema and API: one default weekly pattern, explicit term override copies, active weekdays any nonempty subset, activity intentions and per-session participants, section/order, optional clock time, duration; reserve loop/time-block semantics. Preserve member placements when curriculum changes; flag unresolved activities. Workspace ownership, year isolation, RLS, safe mutation queue, idempotent operations and tests. Never delete placements merely because weekdays are hidden. No independent editable family/student/teacher copies.
- Build Grade 7 read-only sample preview and draft validation, then printable and explicit copy/import of approved samples into independent family placements. Do not expose incomplete developer drafts. Verify sample readiness and missing days/positions first. 
- Build scheduling desk and weekly board: progressively disclosed activity rail, targets vs placed, quick add/remove, drag/drop with accessible alternative, day/student filters, shared sessions, optional time, morning/afternoon totals derived from actual placements. Morning and afternoon stacked within same day columns, shared header, full-width Afternoon Work divider, morning/afternoon symbol toggle (* / _), counters derived from placements, remove last instance in sequence, hide/show afternoon without deleting it. Curriculum section is suggested default, not enforced. See teacher-involvement document and original Afternoon Work Implementation Plan PDF in Web App Build project. Teacher involvement choices Independent / With Help / Teacher-Led at student/topic defaults with per-session override; finalize UI semantics before persisting.
- Dedicated printable student/family/teacher weekly views, morning-only/afternoon-only/both, checklists and daily plans; page-fit and readability. Add loops, time blocks, routines/lunch/breaks (not courses), term agendas and calendar/dated exceptions incrementally. Syllabird export remains downstream for current publication year; do not replace day-to-day lesson tracking in this phase.

### Reference and decision maintenance
Update this roadmap in the same PR as each material scheduling decision or completed milestone; distinguish approved requirements, proposed choices, implemented behavior and verified tests. Link migrations, tests, PR numbers and any open decisions. Use the existing teacher-involvement document for detailed UX rules and canonical-year-refresh.md for publishing constraints. Owner merges PRs after checks. Perform actual implementation and verification before stopping unless a specific owner decision, merge, credential or browser check is required.

Earlier working reference: Alveary Dynamic Planning Tools (25/26), https://docs.google.com/spreadsheets/d/1PDkrSMiCjVp4xZvO8CGfXPhuu7DLFJ_mfPfXy1sYpUY/edit (legacy workbook; reopen before relying on its details). Grade 7 initial only, not complete or approved. Historical morning target minutes G1–3 150, G4–6 210, G7–8 300, G9–12 330; verify against workbook/current guidance before encoding; recommendations not hard limits. February 1 planning milestone, June 1 supplies/lessons/exams milestone per prior discussion; reconfirm deadlines if needed.
