# Custom course persistence: development database audit

December 8, 2026. Read-only inspection of the deployed Alveary Planning Development database; no household rows read or changed.

## Findings

- plan_course_choices has stable UUID id, workspace_id, year_plan_id, non-null catalog_release_id and non-null source_plan_id; its catalog FK is (catalog_release_id, source_plan_id). Existing uniqueness is (year_plan_id, source_plan_id).
- plan_course_students, plan_assignment_priorities, plan_assignment_arrangements, plan_shared_priorities, plan_shared_arrangements and plan_book_contexts reference the existing course choice UUID and workspace. Retain these identities.
- plan_course_topics has a required catalog edition FK; topic overrides and topic-scoped preferences reference its composite key. Do not insert fake catalog editions for personal topics.
- plan_effective_student_topics joins catalog editions and active year placements; a topicless custom choice cannot enter this view as written. Keep its catalog contract intact and add a source-aware instructional-unit consumer before scheduling/export.
- workspace_year_plans uniquely scopes workspace/year/plan_kind and pins a release. Custom definitions must reference (year_plan_id, workspace_id), not a member email or browser-claimed owner.
- Deployed RPC dependency inventory: demo_plan_apply, demo_plan_list_action, demo_plan_manage, demo_plan_priorities, demo_plan_arrangements, demo_plan_shared_priorities, demo_plan_shared_arrangements, demo_plan_demote_if_unassigned, demo_plan_prune_empty_choice, demo_plan_topic_has_students, demo_plan_book_decisions, demo_book_preparation_eligible.
- Edge function demo-course-planning assembles snapshots through these RPCs. All snapshot paths need explicit custom-source handling before custom choices can be enabled.

## Proposed implementation boundary

Prefer additive private definition tables and eventually extend plan_course_choices with an exclusive catalog/custom source reference, retaining choice UUIDs and existing student-level relationships. Keep release pinning for year context, but do not use it as a fabricated custom edition. Preserve old catalog constraints for catalog rows, require a composite workspace/year FK for custom rows, and use source-discriminated application identity. First persist definitions and schedule rows only; do not enable custom choices until all snapshot, mutation, demotion/pruning and eligibility paths have been reviewed and regression tested.

For simple custom courses, the course itself is the instructional unit. Future topics require stable private identities, scoped foreign keys and an explicit topic-aware adapter. Do not force a dummy topic into the published catalog.

## Security and rollout gates

- Enable RLS, revoke direct public/anon/authenticated grants; service-side access only after verified member identity, current entitlement and workspace/year authorization.
- Validate title, subject, grade vocabulary, positive optional scheduling values, symbols and length limits server-side. Reject cross-year/workspace student assignments.
- Keep definition creation and planning commitment atomic when the editor is connected. My Plan requires active student assignment; idea-only content must not enter scheduling or purchase totals.
- Regression tests: identical existing catalog snapshots; anonymous/direct REST denied; foreign workspace/year rejected; no change to book preparation eligibility; custom definitions do not appear in public catalog; assignment removal does not accidentally delete the definition.
- Supabase preview branching is disabled for PR #212. No migration is applied by this audit. Use rollback tests before enabling persistence; review function bodies, privileges and indexes before changing existing choice constraints.

## Storage rollout — December 8

Applied migration `20261208171702_private_custom_course_definitions` to development after a successful transactional DDL/fixture rollback test. Re-ran `supabase/review/custom-course-definitions-rollback-test.sql` against the deployed tables successfully. Both tables have RLS enabled, no browser grants, and service-role CRUD only. Security advisor reports the expected informational RLS-without-policy notice for both tables; intentional server-only design. No existing course choices, RPCs, UI or household data changed. Grade range 0–12 follows existing student placements; subject vocabulary follows 2027–28 catalog plus Other. Length limits are initial technical defaults. No app write/read endpoint is enabled yet. The migration filename matches the actual remote migration history.


## Choice identity review — December 8

Prepared `supabase/review/custom-course-choice-identity.sql` and its companion rollback test. Ran the proposed DDL plus fixture checks in a transaction against development; checks passed and all DDL/fixtures were rolled back. Not an applied migration. Proposed design retains catalog release context and existing catalog FK/conflict target, adds nullable custom definition UUID with composite workspace/year FK, exactly-one-source check, unique custom choice per year, and catalog-only topic FK marker. Deleting a choice does not delete its custom definition; deleting a referenced definition must be deliberate.

Reviewed deployed bodies of demo_plan_apply, demo_plan_manage, demo_plan_list_action, demo_plan_demote_if_unassigned, demo_plan_prune_empty_choice, demo_plan_priorities, demo_plan_arrangements, demo_plan_shared_priorities, demo_plan_shared_arrangements, demo_plan_book_decisions and demo_book_preparation_eligible. Remaining helper review: demo_plan_topic_has_students and other indirect consumers, Edge/client validation.

Critical integration gates:
- Existing apply/list actions validate published editions and create a catalog topic even for single-topic courses. Custom simple courses must instead use the course as the instructional unit.
- Existing demotion and pruning helpers infer presence exclusively from included topic rows; a topicless custom course would be incorrectly demoted/pruned. Adapt both before any custom writes.
- Existing manage and preference functions resolve source_plan_id and emit that field in snapshots. Resolve source-discriminated IDs and emit a non-null custom identity consistently across all responses. Keep legacy catalog IDs unchanged.
- Book eligibility remains catalog-only until explicit custom resource connections exist; never imply an Alveary resource assignment by matching title or custom ID.
- Before deployment test both existing catalog and custom fixtures, actual authorized service paths, active student checks, last-assignment removal, foreign workspace/year IDs, snapshot round trips, priority/arrangement inheritance, and direct browser denial. No custom choice API or schema alteration enabled yet.

The review SQL is intentionally not in migrations: enabling the schema alone would permit rows that the current snapshot/assignment functions cannot handle safely.


## Mixed-source lifecycle review

Added review-only `custom-course-lifecycle.sql` and `custom-course-lifecycle-rollback-test.sql`. The new helper checks direct active student assignments for custom simple courses; the existing demotion and pruning functions retain their catalog topic logic and additionally recognize custom assignments and idea_all. New helper is SECURITY INVOKER with service-role-only execution. Executed choice identity DDL, lifecycle helpers and mixed-source fixture in one development transaction, invoking lifecycle helpers as service_role. Passed: both assigned courses remain planned, last-student removal demotes both, saved ideas survive pruning, deselected empty choices prune, underlying custom definition survives. All changes rolled back. Existing topic helper remains catalog-only by design.

Not yet covered: actual create/assign/unassign RPC dispatch, authorization of custom definitions in snapshots, custom priority/arrangement mutations, multi-student and inactive-student cases, or UI integration. Do not deploy these review scripts until those paths are ready. Definition retention after deselecting an idea is a storage safety rule, not a decision to expose a third course collection to members.


## Transactional simple custom course actions

Added review-only custom-course-actions.sql and custom-course-actions-rollback-test.sql. The service-role-only SECURITY INVOKER function checks verified member link and active family-owner workspace membership, scopes the year to 2027–28 demo, serializes custom writes per year, validates active student assignments, and supports create, edit, assign/unassign, toggle idea, clear plan, delete and load. Creation defaults to a saved idea unless students are assigned. Edit replaces the schedule rows in a transaction while retaining the choice and assignments. Custom response uses custom:<uuid> as planning ID; the raw definition has its UUID. This is a custom-only response, not yet a merged saved-plan snapshot. The existing Edge Function must derive the workspace and verify live entitlement before dispatch.

Ran combined identity, lifecycle and action review SQL in a rollback transaction against development. First run identified incorrect PostgreSQL string concatenation in response identity; corrected to ||, reran and passed. Tests exercise create/assign, invalid student rollback, edit retention, failed scheduling edit rollback, last student demotion, deselect/restore idea, denied foreign workspace, explicit delete, and direct browser execution privilege denial. No schema or RPC permanently applied.

Remaining: stable schedule-row identity (currently replacement on edit), stricter JSON field type validation and payload size validation, multi-student and inactive-student fixtures, valid foreign-workspace definition ID checks, source-aware merged snapshots and priority/arrangement dispatch, authenticated Edge integration and full regression testing. Explicit deletion UI needs confirmation; deselected definitions remain stored but must not create a visible third collection without a product decision. Do not deploy these review scripts independently.


## Unified saved-plan and preference review

Added review-only custom-course-unified-snapshot.sql and its rollback fixture. Based on deployed definitions, demo_plan_apply emits existing published IDs unchanged and custom:<uuid> IDs for private choices; includes only custom definitions with saved choices in customCourses. demo_plan_manage emits source-aware student preference IDs in its response, but its mutation lookup is still catalog-only. The four existing assignment/shared priority and arrangement RPCs now resolve custom course-level IDs and return them consistently. Topic-level custom operations remain unsupported. Executed combined identity, lifecycle, action and snapshot review SQL in a rollback transaction as service_role for fixture operations. Verified custom choice/definition presence, unchanged existing choices, all four preference set/read operations, and exact baseline snapshot restoration after explicit deletion. All changes rolled back.

Remaining before activation: Edge dispatch and validation (current course ID regex excludes colon), legacy manage mutation routing, client saved-plan validation/types, source-aware lookup and optimistic status/assignment logic (currently topic-dependent), book consumer and student archival review, concurrency and multi-student tests. No migration or Edge deployment in this round. Custom definitions without choices are excluded from merged snapshots, pending final removal/recovery UX.


## Application integration — gated first slice

Added custom-course-routing.mjs to the existing demo-course-planning Edge Function, after trusted identity and live entitlement checks. Explicit custom creation/edit/delete and existing assign/batch/idea/clear actions route to the new transactional RPC; supported course-level preferences reuse existing RPCs; unsupported custom topic/book actions fail closed. ENABLE_PRIVATE_CUSTOM_COURSES must equal true; not deployed or enabled. Full response continues through existing load/preference/book assembly. Client DemoPlanContext accepts optional validated customCourses, exposes private definitions and retains old catalog response compatibility. Shared demotion helper recognizes direct custom assignments. Added custom-course-integration.test.mjs to prebuild.

Remaining: UI lookup integration and optimistic idea/status handling, editor-facing mutation methods, schedule ID retention, full request/response and authorization tests, verify Edge TypeScript bundling, actual multi-student database tests, archive handling, and coordinated migration deployment. Existing catalog-only API remains default. Feature switch must not be enabled before these are addressed.
