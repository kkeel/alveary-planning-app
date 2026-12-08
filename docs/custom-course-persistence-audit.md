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
