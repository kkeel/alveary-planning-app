-- Review candidate only; not a migration. No runtime caller until authorization
-- and exact catalog/topic eligibility checks are implemented and tested.
begin;
create table public.workspace_custom_resources (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete restrict,
 resource_id text generated always as ('custom-' || id::text) stored,
 title text not null check(length(btrim(title)) between 1 and 300),
 author text check(length(author)<=300),
 isbn text check(length(isbn)<=80),
 notes text check(length(notes)<=20000),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(workspace_id,resource_id)
);
-- Existing annual records retain preparation and acquisition even if a use is removed.
alter table public.plan_book_resources add constraint plan_book_resources_scoped_key
 unique(year_plan_id,workspace_id,resource_id);
alter table public.plan_course_choices add constraint plan_course_choices_scoped_key
 unique(id,year_plan_id,workspace_id);
create table public.plan_private_book_uses (
 id uuid primary key default gen_random_uuid(),
 year_plan_id uuid not null,
 workspace_id uuid not null,
 course_choice_id uuid not null,
 topic_id text not null default '',
 resource_id text not null,
 -- Explicitly bind custom identities to their owning workspace. Catalog
 -- identity and exact topic validation belong to the secured mutation RPC.
 custom_resource_id text generated always as
 (case when resource_id like 'custom-%' then resource_id else null end) stored,
 replaces_resource_id text,
 terms smallint[] not null default '{}'
 check(terms <@ array[1,2,3]::smallint[] and array_position(terms,null) is null
 and cardinality(terms)<=3),
 check(replaces_resource_id is null or replaces_resource_id<>resource_id),
 foreign key(course_choice_id,year_plan_id,workspace_id)
 references public.plan_course_choices(id,year_plan_id,workspace_id) on delete cascade,
 foreign key(year_plan_id,workspace_id,resource_id)
 references public.plan_book_resources(year_plan_id,workspace_id,resource_id) on delete restrict,
 foreign key(workspace_id,custom_resource_id)
 references public.workspace_custom_resources(workspace_id,resource_id) on delete restrict
);
create unique index plan_private_book_additional_unique
 on public.plan_private_book_uses(course_choice_id,topic_id,resource_id)
 where replaces_resource_id is null;
create unique index plan_private_book_substitution_unique
 on public.plan_private_book_uses(course_choice_id,topic_id,replaces_resource_id)
 where replaces_resource_id is not null;
create table public.workspace_library_resources (
 workspace_id uuid not null references public.workspaces(id) on delete restrict,
 resource_id text not null,
 custom_resource_id text generated always as
 (case when resource_id like 'custom-%' then resource_id else null end) stored,
 created_at timestamptz not null default now(),
 primary key(workspace_id,resource_id),
 foreign key(workspace_id,custom_resource_id)
 references public.workspace_custom_resources(workspace_id,resource_id) on delete restrict
);
-- Existing acquisitions are school acquisitions; do not infer library spend
-- from membership or change historical paid classification automatically.
alter table public.plan_book_formats add column purchase_purpose text not null default 'school'
 check(purchase_purpose in ('school','library'));
alter table public.workspace_custom_resources enable row level security;
alter table public.plan_private_book_uses enable row level security;
alter table public.workspace_library_resources enable row level security;
revoke all on public.workspace_custom_resources,public.plan_private_book_uses,
 public.workspace_library_resources from public,anon,authenticated;
grant select,insert,update,delete on public.workspace_custom_resources,
 public.plan_private_book_uses,public.workspace_library_resources to service_role;
-- Remaining before migration: review cascade paths, catalog identity collision,
-- exact topic/assignment verification and replacement restoration semantics,
-- authorization and effective school eligibility. No public or browser RPC.
rollback;
