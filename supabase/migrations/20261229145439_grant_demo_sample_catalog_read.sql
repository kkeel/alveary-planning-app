-- Applied to development on Dec 29 after sample viewer returned PostgREST 403.
-- Private Edge Function only; no browser grants, RLS unchanged, no write privileges.
grant select on table public.catalog_sample_schedules, public.catalog_sample_placements, public.catalog_edition_schedule_recommendations, public.catalog_grades to service_role;
