# Canonical curriculum refresh — owner-approved December 11, 2026

Supersedes immutable per-refresh release proposals. One canonical catalog per school year; stable catalog_releases.id and existing member foreign keys. Revision is a lightweight refresh counter, not a new release identity. Existing 2027-28 draft ID 2f0d2641-be1c-4f60-833a-4f09b10accf6; one release, zero routes, no catalog triggers at inspection. Existing unique (school_year, revision) does not enforce one catalog per year: add unique school_year after verifying no duplicates. Do not change release identity or member plans.

## Refresh protocol
1. Explicit reviewed year/source-role mapping; validate complete extraction, exact source IDs, authored methods and relationship closure. Reject unsupported years and ambiguous catalog identities.
2. Normalize into typed rows in memory. Compare against canonical rows on full composite keys; report inserts, updates, unchanged and missing. Never join by labels. Preserve derived app presentation order and protected link rules. No raw data or credentials in GitHub logs/artifacts.
3. Within one DB transaction lock target year, confirm expected refresh revision/checksum (prevent stale or concurrent runs), apply upserts and reconcile obsolete catalog-only relationships. Do not change member-owned tables or routes. Retain removed entities referenced by member plans; implement retired visibility before removals. Abort unsafe removals rather than cascading. Validate resulting counts/relationships before commit.
4. Record aggregate refresh run metadata, increment revision on successful changes, invalidate app caches. Do not store complete historical copies. Failed transactions roll back; report failure separately. Image sync remains a separate verified asset operation, not a transactional database write.
5. New-year operation explicitly creates a new catalog ID only when absent. Existing years stay unchanged. Staff-approved per-year/surface/audience routes remain distinct from refresh. Initial publisher limited to draft 2027-28 until live refresh approval and retirement handling tested.

## Implementation sequence
- [x] Live extraction validated 380 editions, 372 resources, 793 supply assignments, zero blocking errors (run 48824445571).
- [x] Inspect live release constraints and member references.
- [ ] Add schema for scheduling method, samples, supplies, publishers, image references, retirement visibility and refresh metadata. Use reviewed migrations and isolated DB tests.
- [ ] Normalize source data against all existing catalog columns, preserve curated ordering and exact relationship multiplicity.
- [ ] Compare candidate to canonical catalog; transactional guarded write with service-only credentials, failure and cross-year tests.
- [ ] Refresh current catalog in place; update app consumers without exposing protected links. Do not reset demo plans without separate explicit decision.
- [ ] Future year creation, live approval, image acknowledgement, and member-safe retirement.

First code slice: deterministic comparison helper for stable composite keys, explicit field lists, and missing row review. No SQL write path yet; missing rows are never deleted by this helper.
