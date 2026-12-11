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
- [ ] On-demand year-bound catalog validation and staged refresh; no member plan changes.
- [ ] Explicit scheduling method import and sample tables with draft gating.
- [ ] Activity resolver and tests for inherited/excluded/topic-only assignments, shared contexts, custom courses, separate defaults, Use all/Choose one/From topics and missing data.
- [ ] Family scheduling persistence with term arrangements, session participants, active weekdays, optional time and loop support; workspace authorization tests.
- [ ] Scheduling desk, Grade 7 sample preview/print/import, print studio and calendar.
- [ ] Flexible views, term agendas, loops and time blocks; realistic family and print QA.

## Audit baseline (December 10)
107 reusable Airtable recommendations; 12 draft samples; 162 placement records (86 Grade 7). Supabase staged 298 recommendation connections, expected 299 against then-current staged editions: 296 matches, 3 missing, 2 stale. High school World/U.S./Ancient History affected. Refresh rather than hand-patching; recount live. Grade 7 is the only initial test sample, not certified complete. Missing method in catalog_editions must be addressed explicitly.

## Release safeguards
Official titles/guidance may refresh with validated stable IDs. Preserve member durations, placements, participant choices and custom titles. Removed/replaced activities require review, never silent deletion. Existing plans pin release IDs; migration/reconciliation must verify every dependent reference before adoption. Do not automatically publish or modify existing release routes.
