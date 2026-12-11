-- Reviewed development schema proposal; apply through migration tooling only.
begin;
alter table public.catalog_releases add constraint catalog_releases_one_year unique(school_year);
alter table public.catalog_editions add column scheduling_method text check(scheduling_method in ('Use all','Choose one','From topics'));
alter table public.catalog_plans add column grade_plus boolean not null default false, add column grade_display text, add column cycle_title text;
alter table public.catalog_resources add column image_attachment_id text, add column substitution_note text, add column alternate_format_tags text[] not null default '{}';
alter table public.catalog_resource_assignments add column term_1_note text, add column term_2_note text, add column term_3_note text;
create table public.catalog_supplies(
 release_id uuid not null references public.catalog_releases(id), source_supply_id text not null,
 title text not null, quantity text, isbn_asin text, location_hint text, household boolean not null,
 rationale text, notes text, substitution_note text, image_attachment_id text,
 primary key(release_id,source_supply_id));
create table public.catalog_supply_links(
 release_id uuid not null, source_supply_id text not null, link_position integer not null check(link_position in (1,2)),
 link_label text, link_url text not null check(link_url ~ '^https://'),
 primary key(release_id,source_supply_id,link_position),
 foreign key(release_id,source_supply_id) references public.catalog_supplies(release_id,source_supply_id));
create table public.catalog_supply_assignments(
 release_id uuid not null, source_assignment_id text not null, source_edition_id text not null,
 choose_one boolean not null, optional boolean not null, group_supply boolean not null, display_order integer,
 quantity_override text, scope text, term_1_usage text, term_2_usage text, term_3_usage text,rationale text,notes text,
 primary key(release_id,source_assignment_id),
 foreign key(release_id,source_edition_id) references public.catalog_editions(release_id,source_edition_id));
create table public.catalog_supply_assignment_items(
 release_id uuid not null, source_assignment_id text not null,source_supply_id text not null,item_order integer not null check(item_order>0),
 primary key(release_id,source_assignment_id,source_supply_id),
 foreign key(release_id,source_assignment_id) references public.catalog_supply_assignments(release_id,source_assignment_id),
 foreign key(release_id,source_supply_id) references public.catalog_supplies(release_id,source_supply_id));
create table public.catalog_sample_schedules(
 release_id uuid not null, source_sample_id text not null,title text not null,source_grade_id text not null,rotation text,
 publication_status text not null,notes text,primary key(release_id,source_sample_id),
 foreign key(release_id,source_grade_id) references public.catalog_grades(release_id,source_grade_id));
-- Draft references are provenance, not validated member-facing links.
create table public.catalog_sample_placements(
 release_id uuid not null, source_placement_id text not null,source_sample_id text not null,
 source_edition_ids text[] not null,course_context_ids text[] not null,source_schedule_ids text[] not null,
 day text,lesson_period text,position integer,notes text,ready_for_import boolean not null default false,
 primary key(release_id,source_placement_id),
 foreign key(release_id,source_sample_id) references public.catalog_sample_schedules(release_id,source_sample_id));
create table public.catalog_publishers(
 release_id uuid not null references public.catalog_releases(id),source_publisher_id text not null,title text not null,imprint text,
 primary key(release_id,source_publisher_id));
create table public.catalog_resource_publishers(
 release_id uuid not null,source_resource_id text not null,source_publisher_id text not null,
 primary key(release_id,source_resource_id,source_publisher_id),
 foreign key(release_id,source_resource_id) references public.catalog_resources(release_id,source_resource_id),
 foreign key(release_id,source_publisher_id) references public.catalog_publishers(release_id,source_publisher_id));
create table public.catalog_refresh_runs(
 id uuid primary key default gen_random_uuid(),release_id uuid not null references public.catalog_releases(id),
 revision integer not null, refreshed_at timestamptz not null default now(),report jsonb not null);
do $$
declare t text;
begin
 foreach t in array array['catalog_supplies','catalog_supply_links','catalog_supply_assignments','catalog_supply_assignment_items','catalog_sample_schedules','catalog_sample_placements','catalog_publishers','catalog_resource_publishers','catalog_refresh_runs'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public, anon, authenticated',t);
 execute format('revoke all on public.%I from service_role',t);
 end loop;
end $$;
alter table public.catalog_subjects add column catalog_active boolean not null default true;
alter table public.catalog_grades add column catalog_active boolean not null default true;
alter table public.catalog_plans add column catalog_active boolean not null default true;
alter table public.catalog_editions add column catalog_active boolean not null default true;
alter table public.catalog_resources add column catalog_active boolean not null default true;
alter table public.catalog_resource_assignments add column catalog_active boolean not null default true;
alter table public.catalog_course_choice_groups add column catalog_active boolean not null default true;
alter table public.catalog_course_choice_tags add column catalog_active boolean not null default true;
alter table public.catalog_supplies add column catalog_active boolean not null default true;
alter table public.catalog_supply_assignments add column catalog_active boolean not null default true;
alter table public.catalog_sample_schedules add column catalog_active boolean not null default true;
alter table public.catalog_sample_placements add column catalog_active boolean not null default true;
alter table public.catalog_publishers add column catalog_active boolean not null default true;
commit;
