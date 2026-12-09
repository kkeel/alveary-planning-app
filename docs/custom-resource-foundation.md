# Custom resources — foundation (December 8, 2026)

Owner-approved scope, superseding per-student substitution language in the earlier book roadmap. Implementation in slices; no UI redesign.

## Product contract
- Main Book List is where members choose, decline, substitute and add resources. Mini/full Book Planning Desks show effective confirmed school uses and preparation/budget, not replaced recommendations unless still used elsewhere.
- One contextual Add Custom Book entry point is the initial UI candidate. Reuse the exact Books navigation SVG with plus, not the course icon. Review actual placement before adding controls; preserve existing densities, layouts and preferences.
- Custom definitions are private workspace-owned stable identities, independent of school year. Course usage is year-specific and tied to course-choice UUID plus exact topic context. No direct student-resource assignments or per-student substitution in the same course/topic instance. Infer students from effective course/topic assignments.
- Additional and substitute resources may be catalog or private. Preserve original recommendation and rationale; no edits to catalog or lesson PDFs. Replacement inherits original timing initially; additional resources can have unspecified timing. Restore previous decision on undo.
- Family library membership is independent of course usage. School and library purchases must be separately classified; one acquisition counted once. Preserve paid history when usage changes. Full persistent holdings UI, rollover and lookup deferred.
- Preserve existing annual preparation, format IDs, quantity, costs, paid flags and readiness. Complete Need to Have transition without changing Borrow or prematurely marking every format acquired.

## Verified dependencies
Existing plan_book_contexts keys (course_choice_id,topic_id,resource_id); annual plan_book_resources and preparation keyed by (year_plan_id,resource_id); formats add format_id. Custom courses share plan_course_choices but source_plan_id is null and their API identifier is custom:<uuid>. Existing book decision and eligibility RPCs require catalog assignments; snapshot context serialization currently uses source_plan_id. Edge validation resource ID regex excludes colon. Avoid new colon-prefixed resource IDs unless all relevant validation paths are adapted.
book-course-groups.mjs indexes published editions and excludes custom roots; its recursive first-term calculation must also receive private uses. Do not synthesize catalog assignments by edition globally: that would leak a substitution into another instance of the same topic. Both main list and desk need shared effective-use projection before filters; retain catalog browse unchanged. confirmedBookGroups and ledgerOverviewItems provide existing filtering/deduplication.

## First implementation slices
1. Draft private schema and constraints: workspace resource definitions, year-scoped course/topic usage links, substitution provenance, library membership and acquisition purpose. Review actual FK and permissions before committing migration. Use stable namespaced IDs compatible with current API or deliberately adapt validation. No direct browser privileges; server verifies canonical workspace, identity, current entitlement and year. Validate catalog resource release and exact topic membership; do not trust client IDs.
2. Extend authenticated snapshot, decision/preparation eligibility, optimistic queue and effective grouping. Explicit custom links require active assigned course/topic to count; retain resource and acquisition records when use removed. Separate library-only records from school eligibility. Preserve public preview and existing decisions.
3. Run rollback fixtures against development, cross-workspace denial and no direct browser grants; build and tests before owner merge/deploy. Then design visible controls with owner.
4. Add editor and substitution interactions in subsequent slices; complete readiness and budget refinements.

## Verification checklist
- Same book connected to catalog and custom courses, one annual preparation and cost.
- Shared topic in different course choices, one replacement only; undo preserves provenance.
- Student changes affect inferred usage, no student book fields.
- Demotion/removal hides inactive school uses without erasing financial history; restore where applicable.
- Library-only purchase excluded from school totals; shared acquisition counted once.
- Unknown term stays unknown; first-needed computed across effective uses before filters.
- Private metadata never in public catalog or anonymous responses; cross-workspace/year rejected.
- Existing published recommendation/optional/Choose One behavior unchanged.

Status: architecture recorded; migration, API, projection and verification not yet complete. No deployment authorized by this document.
