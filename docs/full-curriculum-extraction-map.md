# Full curriculum extraction and staging map

> **December 11, 2026 — owner-approved revision:** One mutable canonical catalog per school year, with a stable release ID. Refreshes update its rows transactionally and retain small audit reports, not full duplicate revisions. See [canonical-year-refresh.md](canonical-year-refresh.md). Earlier references to immutable per-refresh snapshots or release adoption are superseded; publication routes and year isolation remain in force.

December 11, 2026. This extends PR #255; no database writes yet. Source-schema.json pins field IDs verified against the live Curriculum Planning base. Extraction selects 2027-28 Next Primary editions, requiring explicit year membership, and follows exact source record links. Raw source rows stay in process memory; only aggregate reports are emitted. This is an initial allowlist, not a claim that every feature field is normalized.

| Source | Existing Supabase destination / remaining work |
|---|---|
| Subjects, Grades | catalog_subjects, catalog_grades; verify sort and minute conversion |
| Curriculum Plans | catalog_plans and plan subjects/grades/rotations; preserve exact text sort, Grade+ and replacement identity; check missing explicit fields |
| Lesson Plan Editions | catalog_editions, edition_year_roles, edition_topics; add explicit scheduling_method; preserve existing app_presentation_sort derivation and display overrides |
| Planning Choice Groups, Tags | catalog_course_choice_groups, tags and tag_options; active year only; old options/grade tables deprecated |
| Resource Assignments | catalog_resource_assignments and items; preserve term values and order |
| MA Library | catalog_resources and links; add alternate-format relations, image references and other reviewed missing fields; protect all restricted links |
| Scheduling | catalog_edition_schedule_recommendations; normalize every selected edition link without cross-year leakage |
| Sample Schedules, Placements | schema not yet present; draft gating, Grade 7 initial test only |
| Supply Assignments, MA Supply Library | schema not yet present; quantity overrides, group/household, scope and terms |
| MA Publishers | schema not yet present; no staff contact information in public projections |

Current live catalog schema inspected December 11. Missing sample/supply/publisher tables and explicit scheduling method must be resolved before complete staging. Additional feature fields, public/member/staff classification and exact type transforms require review against existing staging SQL and preview consumers. Lessons/exams belong to a later gated source integration; no lesson-writing links extracted here.

## Image policy
Owner accepts cover updates across years for the same resource identity. Keep GitHub Pages thumbnails and existing WebP conversion/manifest; avoid mandatory versioned filenames for ordinary cover corrections. A different ISBN/edition must not silently replace an owned resource; preserve source identity and flag substantive identity changes for review. Consider historical cover retention only if useful later. Add Image Synced (editor can uncheck to force refresh), Image Last Synced and optional computed status to MA Library and MA Supply Library; attachment changes reset checkbox. Compare attachment ID and file existence regardless of checkbox. Initialize from verified files, never title-only matches. Mark success only after durable delivery and rechecking source attachment; separate restricted write-back credential. Existing cover sync uses static preview IDs and must be adapted to selected year resources. No Airtable fields created in this PR.

## Next functional gate
Run aggregate extraction report using existing read-only secret after PR #255 and this PR merge. Resolve errors, normalize to existing relational schema, add missing schema through reviewed migrations, compare stable keys and values against previous release, and stage a complete new immutable revision atomically. Do not change active routes or member release pins. Validate safe public projection and existing static preview consumers before adopting new revision. New-year configuration must be reviewed; Current/Next roles alone cannot select year. No legacy app changes.
