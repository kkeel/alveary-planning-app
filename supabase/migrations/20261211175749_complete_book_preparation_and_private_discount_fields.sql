alter table public.catalog_resources add column if not exists save_for_preparation boolean not null default false, add column if not exists print_for_preparation boolean not null default false, add column if not exists discount_note text, add column if not exists discount_code text;
alter table public.catalog_resource_assignments add column if not exists grade_level_tag text, add column if not exists term_sort integer;
-- Existing restricted writer grants cover new columns. No browser grants or policies added.
