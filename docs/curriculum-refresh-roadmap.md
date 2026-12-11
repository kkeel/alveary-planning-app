# On-demand curriculum refresh

> **December 11, 2026 — owner-approved revision:** One mutable canonical catalog per school year, with a stable release ID. Refreshes update its rows transactionally and retain small audit reports, not full duplicate revisions. See [canonical-year-refresh.md](canonical-year-refresh.md). Earlier references to immutable per-refresh snapshots or release adoption are superseded; publication routes and year isolation remain in force.

## Phase A: read-only preflight (this PR)
Manual GitHub Actions workflow, explicit 2027-28 only. Read the entire Lesson Plan Editions table with pagination and field allowlist. Require Next Publication Status = Primary and Publication Year(s) includes 2027-28; any Primary outside target fails closed. Count explicit Scheduling Method values. Never export raw records, private links, tokens or member data to logs/artifacts. No Supabase credentials or writes in this phase. Configure a read-only Airtable PAT scoped to Curriculum Planning as repository secret AIRTABLE_PAT. Use a private repository/environment with appropriately restricted access. First dispatch after merge to default branch.

Live December 11 audit: 1,159 editions; 380 Next Primary, all explicitly tagged 2027-28 (102 From topics, 274 Use all, 4 Choose one). Prior snapshot 377 editions; reconcile identity changes, not just counts. Counts are observations, not fixed acceptance thresholds.

## Phase B: full extraction and normalized comparison
Reuse existing schema, SQL staging contracts and safe catalog preview mappings. Enumerate subjects, grades, plans, editions, topic relationships, choice groups/tags, resources/assignments/links, scheduling recommendations, sample schedules/placements, and supplies when supported. Explicit field allowlists, source IDs, year roles, exact edition context; protected URLs stay private. Validate missing/duplicate IDs, relationships, method values, grade bands, draft samples and cross-year leaks. Produce aggregate change report (add/update/remove/error/warning) relative to selected release; sensitive details only in restricted review storage. Fail closed on hard errors. No partial snapshot promotion.

## Phase C: staging and publication
Create complete new immutable revision in a transaction using restricted server-side credentials, validate counts/references, verify security and release isolation. Separate manual approval for route activation. Never mutate existing releases, member plans or current production routes. The current app also uses static catalog preview files and release-pinned member plans: audit those consumers before switching any route. Reconcile existing plans by stable source identity with explicit mappings and review for removals; preserve member choices, placements and custom data. Year rollover requires reviewed configuration and explicit year tags; no generic Next role alone. No nightly job until manual workflow validated.

See scheduling-roadmap.md for scheduling-specific requirements.
