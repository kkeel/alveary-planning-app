# Custom courses — architecture review and first implementation plan

Status: proposed technical direction, December 8, 2026. No schema or application behavior changed by this document. Owner approved starting custom course creation after the Books user-testing milestone.

## Existing constraints verified in source

- `plan_course_choices` requires a catalog release and source plan ID referencing `catalog_plans`; `plan_course_topics` requires catalog editions. `plan_effective_student_topics` joins published editions and active year placements. A random custom ID cannot be passed through existing catalog-only RPC actions.
- `plan_course_students` already uses stable course-choice UUID and workspace-scoped student foreign keys. Preserve workspace/year isolation, active enrollment checks, entitlement verification and service-role-only writes.
- `DemoPlanContext.SavedCourse` uses source course ID, stage, included topics, students and overrides. MyPlanPanel and PlanningDesk resolve presentation using static catalog lookup maps. Books also derive contexts from catalog data. A custom course would currently be missing from those lookups.
- Official published course/topic PDFs and curriculum metadata must remain unchanged. Custom records must never become published catalog records or public search results.

Sources: `supabase/migrations/20261114230001_year_plan_combined_course_topic_assignments.sql`, `app/components/DemoPlanContext.tsx`, `app/components/MyPlanPanel.tsx`, `app/components/PlanningDesk.tsx`, `docs/demo-course-topic-student-planning.md`, `docs/member-workspace-year-plan-contract.md`.

## Proposed boundary (review before schema changes)

Use private workspace-year-owned custom course definitions with stable UUIDs and an explicit source-kind discriminator in a unified planned-course read model. Prefer retaining shared course-choice/student assignment semantics over inventing an unrelated custom planner. Evaluate adapting plan_course_choices to reference exactly one of catalog or custom sources versus a parallel private table with a unified read adapter; inspect all dependent RPCs, foreign keys, priority/arrangement tables, book eligibility and effective-topic consumers before choosing. Do not weaken existing catalog integrity or insert personal courses into catalog tables. A simple custom course is one operational instructional unit, not a fabricated catalog edition. Future custom topics must have explicit identities if introduced.

## First usable slice

- Add custom course from My Plan (and consider Think Tank as an optional destination); name and subject, optional student assignments and notes. Use existing subject vocabulary/colors, with a deliberate Other fallback. Optional grades and structured scheduling available at creation; no required scheduling, books, supplies or lesson fields.
- Support save, edit, assign/unassign, remove with confirmation and clear consequences. Follow existing idea/planned semantics; unassigned draft remains available without appearing in committed schedule or purchase totals. Decide exact stage semantics against existing demotion behavior before coding.
- Display alongside published courses with quiet Custom provenance; use common course icon and assignment controls wherever compatible.
- Persist privately through verified demo API, not local storage only. Validate input lengths, student ownership/year membership, and entitlement server-side. Do not trust client workspace or user IDs.
- Downstream adapters must preserve custom IDs, support resource links later and never imply Alveary authored lessons/PDFs exist. Custom courses should eventually participate in scheduling and export with explicit provenance.
- No external lookup, custom book creation, lesson editor, or schedule generator in the first slice.

## Verification gates

Read repository design system and relevant Supabase skill before implementing. Review deployed development schema as well as migration files; audit dependent functions and views. Test create/edit/assign/delete, refresh and second browser, unassigned draft behavior, mixed catalog/custom choices, duplicate names with distinct IDs, cross-workspace/year rejection, anonymous/browser REST denial, revoked entitlement, and unchanged published catalog/book/PDF behavior. Use rollback fixtures for database tests. Confirm automated build before owner merges/deploys for visual testing.

## Open decisions

Exact persistence schema and ID adapter; placement of Add Course; whether name alone can save an idea before subject selection; whether to reuse existing priority/arrangement controls in first slice; later year rollover and custom topic semantics. These are design questions, not blockers to beginning the schema dependency review.


## Agreed UX refinements — December 8

- One shared editor from the sticky Course List toolbar, mini Planning Desk and full Planning Desk. Reuse course navigation artwork with a plus, accessible label and hover text. Private planning access only.
- Contextual breadcrumb-header search replaces the duplicate Course List search; preserve existing filters and provide access to page navigation search. Implement separately.
- Course title and existing subject vocabulary; optional grades, description/tips, scheduling and later topics, progressively disclosed. No grade-based assignment restriction.
- Inline schedule rows mirror published format: frequency, minutes, period (*, _, *or_), teacher attention (🅃, ⬔, ☐). Dropdowns display symbols when closed and meanings when open. Allow unset fields, custom numeric values, multiple rows, grade bands, plus flags and notes. Store structured fields, not merely display text; recommendations are not actual placements.
- Use existing lightbulb and add/student assignment actions rather than destination radio buttons. My Plan requires student assignment; Think Tank is an idea. Reuse priority, arrangement and topic-specific semantics. One shared editor regardless of entry point.
- Proposed unsaved-close behavior (still to confirm): offer keep in Think Tank or discard, not a third draft collection.
- First PR: source-discriminated read-model contract and tests, dependency audit; no UI or deployed schema changes. Follow with contextual search, editor, persistence/assignment integration, combined topics, custom books and substitutions. Do not introduce a second planning workflow.
