-- Review only: do not deploy before source-aware RPCs and snapshots are ready.
alter table public.plan_course_choices
 add column custom_course_id uuid,
 alter column source_plan_id drop not null,
 add constraint plan_course_choices_exactly_one_source check (
   (source_plan_id is not null) <> (custom_course_id is not null)
 ),
 add constraint plan_course_choices_custom_scope_fkey
 foreign key(custom_course_id,year_plan_id,workspace_id)
 references public.plan_custom_courses(id,year_plan_id,workspace_id),
 add constraint plan_course_choices_one_custom_choice unique(year_plan_id,custom_course_id);

-- Preserve the catalog FK and its existing conflict target. A generated
-- marker plus a composite FK prevents attaching published topics to a
-- private simple course, while retaining all existing topic relationships.
alter table public.plan_course_choices
 add column is_catalog_choice boolean generated always as (custom_course_id is null) stored,
 add constraint plan_course_choices_id_catalog_kind_key unique(id,is_catalog_choice);
alter table public.plan_course_topics
 add column is_catalog_choice boolean not null default true
 check (is_catalog_choice),
 add constraint plan_course_topics_catalog_kind_fkey
 foreign key(course_choice_id,is_catalog_choice)
 references public.plan_course_choices(id,is_catalog_choice) on delete cascade;
