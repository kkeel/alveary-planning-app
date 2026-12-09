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

-- Review candidate; run after storage candidate, inside the same transaction.
-- Only the existing entitlement-verifying edge endpoint may call this RPC.
create function public.demo_plan_private_books(
 p_auth_user_id uuid,p_member_id text,p_workspace_id uuid,p_school_year text,
 p_action text,p_resource_id text default null,p_title text default null,
 p_author text default null,p_isbn text default null,p_notes text default null,
 p_course_choice_id uuid default null,p_topic_id text default null,
 p_terms smallint[] default '{}'
) returns jsonb language plpgsql security invoker set search_path=''
as $fn$
declare y uuid; rel uuid; rid text; cid uuid; iscat boolean;
begin
 if current_user <> 'service_role' or p_auth_user_id is null or p_workspace_id is null
 or p_member_id is null or p_member_id !~ '^[0-9a-f]{24}$'
 or p_school_year is distinct from '2027-28' or p_action is null
 or p_action not in ('load','create','edit','connect','disconnect','library_add','library_remove')
 then raise exception 'request_invalid'; end if;
 if not exists(select 1 from public.member_identity_links l where l.auth_user_id=p_auth_user_id and l.memberstack_member_id=p_member_id)
 or not exists(select 1 from public.workspace_memberships m where m.auth_user_id=p_auth_user_id and m.workspace_id=p_workspace_id and m.role='family_owner' and m.status='active')
 then raise exception 'workspace_access_denied'; end if;
 select id,catalog_release_id into y,rel from public.workspace_year_plans where workspace_id=p_workspace_id and school_year=p_school_year and plan_kind='demo';
 if y is null then raise exception 'year_plan_missing'; end if;
 if p_action<>'load' then
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('book-plan:'||y::text,0));
 if p_action in ('create','edit') then
 if p_title is null or length(btrim(p_title)) not between 1 and 300
 or length(p_author)>300 or length(p_isbn)>80 or length(p_notes)>20000 then raise exception 'invalid_book_metadata'; end if;
 if p_action='create' then
 insert into public.workspace_custom_resources(workspace_id,title,author,isbn,notes)
 values(p_workspace_id,btrim(p_title),p_author,p_isbn,p_notes) returning resource_id into rid;
 else
 update public.workspace_custom_resources set title=btrim(p_title),author=p_author,isbn=p_isbn,notes=p_notes,updated_at=now()
 where workspace_id=p_workspace_id and resource_id=p_resource_id returning resource_id into rid;
 if rid is null then raise exception 'resource_not_found'; end if;
 end if;
 else
 rid:=p_resource_id;
 if rid is null or not (
 exists(select 1 from public.workspace_custom_resources where workspace_id=p_workspace_id and resource_id=rid)
 or (rid not like 'custom-%' and exists(select 1 from public.catalog_resources where release_id=rel and source_resource_id=rid)))
 then raise exception 'resource_not_found'; end if;
 if p_action in ('connect','disconnect') then
 select id,is_catalog_choice into cid,iscat from public.plan_course_choices where id=p_course_choice_id and workspace_id=p_workspace_id and year_plan_id=y for update;
 if cid is null then raise exception 'course_not_found'; end if;
 if p_action='connect' then
 if not exists(select 1 from public.plan_course_choices where id=cid and stage='planned') then raise exception 'course_not_planned'; end if;
 if coalesce(p_topic_id,'')<>'' then
 if not iscat or not exists(select 1 from public.plan_effective_student_topics t where t.course_choice_id=cid and t.workspace_id=p_workspace_id and t.year_plan_id=y and t.topic_source_plan_id=p_topic_id)
 then raise exception 'book_context_not_assigned'; end if;
 else
 if not exists(select 1 from public.plan_course_students s where s.course_choice_id=cid and s.workspace_id=p_workspace_id)
 and not exists(select 1 from public.plan_effective_student_topics t where t.course_choice_id=cid and t.workspace_id=p_workspace_id and t.year_plan_id=y)
 then raise exception 'book_context_not_assigned'; end if;
 end if;
 if p_terms is null or cardinality(p_terms)>3 or array_position(p_terms,null) is not null or not(p_terms <@ array[1,2,3]::smallint[]) then raise exception 'invalid_terms'; end if;
 insert into public.plan_book_resources(year_plan_id,workspace_id,resource_id,status) values(y,p_workspace_id,rid,'use') on conflict(year_plan_id,resource_id) do nothing;
 insert into public.plan_private_book_uses(year_plan_id,workspace_id,course_choice_id,topic_id,resource_id,terms)
 values(y,p_workspace_id,cid,coalesce(p_topic_id,''),rid,p_terms)
 on conflict(course_choice_id,topic_id,resource_id) where replaces_resource_id is null do update set terms=excluded.terms;
 else
 delete from public.plan_private_book_uses where year_plan_id=y and workspace_id=p_workspace_id and course_choice_id=cid and topic_id=coalesce(p_topic_id,'') and resource_id=rid and replaces_resource_id is null;
 end if;
 elsif p_action='library_add' then
 insert into public.workspace_library_resources(workspace_id,resource_id) values(p_workspace_id,rid) on conflict do nothing;
 elsif p_action='library_remove' then
 delete from public.workspace_library_resources where workspace_id=p_workspace_id and resource_id=rid;
 end if;
 end if;
 end if;
 return jsonb_build_object('resourceId',rid,
 'definitions',coalesce((select jsonb_agg(jsonb_build_object('id',resource_id,'title',title,'author',author,'isbn',isbn,'notes',notes) order by title,resource_id) from public.workspace_custom_resources where workspace_id=p_workspace_id),'[]'::jsonb),
 'uses',coalesce((select jsonb_agg(jsonb_build_object('id',u.id,'courseChoiceId',u.course_choice_id,'courseId',coalesce(c.source_plan_id,'custom:'||c.custom_course_id::text),'topicId',nullif(u.topic_id,''),'resourceId',u.resource_id,'terms',u.terms,'replacesResourceId',u.replaces_resource_id)) from public.plan_private_book_uses u join public.plan_course_choices c on c.id=u.course_choice_id where u.workspace_id=p_workspace_id and u.year_plan_id=y),'[]'::jsonb),
 'library',coalesce((select jsonb_agg(resource_id order by resource_id) from public.workspace_library_resources where workspace_id=p_workspace_id),'[]'::jsonb));
end $fn$;
revoke all on function public.demo_plan_private_books(uuid,text,uuid,text,text,text,text,text,text,text,uuid,text,smallint[]) from public,anon,authenticated;
grant execute on function public.demo_plan_private_books(uuid,text,uuid,text,text,text,text,text,text,text,uuid,text,smallint[]) to service_role;

-- Review candidate: common confirmed school-resource projection. No UI or deployment.
-- Preserve existing catalog eligibility semantics and add private context-specific uses.
create function public.demo_effective_school_book_uses(p_year uuid,p_workspace uuid)
returns table(course_choice_id uuid,topic_id text,resource_id text,terms smallint[],source_kind text)
language sql stable security invoker set search_path=''
as $fn$
 with active_contexts as (
 select c.id as choice_id,c.catalog_release_id,c.source_plan_id,c.is_catalog_choice,
 ''::text as topic_key,e.source_edition_id as edition_id
 from public.plan_course_choices c
 left join public.catalog_editions e on e.release_id=c.catalog_release_id and e.source_plan_id=c.source_plan_id
 where c.year_plan_id=p_year and c.workspace_id=p_workspace and c.stage='planned'
 and exists(select 1 from public.plan_course_students s
 join public.student_year_placements y on y.student_id=s.student_id and y.year_plan_id=c.year_plan_id and y.workspace_id=c.workspace_id and y.enrollment_status='active'
 where s.course_choice_id=c.id and s.workspace_id=c.workspace_id)
 union
 select c.id,c.catalog_release_id,c.source_plan_id,c.is_catalog_choice,t.topic_source_plan_id,t.topic_source_edition_id
 from public.plan_course_choices c join public.plan_effective_student_topics t on t.course_choice_id=c.id and t.workspace_id=c.workspace_id and t.year_plan_id=c.year_plan_id and t.catalog_release_id=c.catalog_release_id
 where c.year_plan_id=p_year and c.workspace_id=p_workspace and c.stage='planned'
 ), private_active as (
 select distinct u.id,u.course_choice_id,u.topic_id,u.resource_id,u.terms,u.replaces_resource_id
 from public.plan_private_book_uses u join active_contexts x on x.choice_id=u.course_choice_id and x.topic_key=u.topic_id
 join public.plan_book_resources r on r.year_plan_id=u.year_plan_id and r.workspace_id=u.workspace_id and r.resource_id=u.resource_id
 left join public.plan_book_contexts d on d.course_choice_id=u.course_choice_id and d.workspace_id=u.workspace_id and d.topic_id=u.topic_id and d.resource_id=u.resource_id
 where u.year_plan_id=p_year and u.workspace_id=p_workspace
 and coalesce(d.decision,'') not in ('not_using','unreviewed')
 ), catalog_active as (
 select x.choice_id,x.topic_key,i.source_resource_id,
 array_remove(array[case when a.term_1_usage is not null and a.term_1_usage<>'' then 1::smallint end,
 case when a.term_2_usage is not null and a.term_2_usage<>'' then 2::smallint end,
 case when a.term_3_usage is not null and a.term_3_usage<>'' then 3::smallint end],null) as usage_terms
 from active_contexts x
 join public.catalog_resource_assignments a on a.release_id=x.catalog_release_id and a.source_edition_id=x.edition_id
 join public.catalog_resource_assignment_items i on i.release_id=a.release_id and i.source_assignment_id=a.source_assignment_id
 join public.plan_book_resources r on r.year_plan_id=p_year and r.workspace_id=p_workspace and r.resource_id=i.source_resource_id
 left join public.plan_book_contexts d on d.course_choice_id=x.choice_id and d.workspace_id=p_workspace and d.topic_id=x.topic_key and d.resource_id=r.resource_id
 where coalesce(d.decision,'') not in ('not_using','unreviewed')
 and (d.decision='include' or (not coalesce(a.optional,false) and not coalesce(a.choose_one,false)))
 and not exists(select 1 from private_active u where u.course_choice_id=x.choice_id and u.topic_id=x.topic_key and u.replaces_resource_id=i.source_resource_id)
 )
 select distinct choice_id,topic_key,source_resource_id,usage_terms,'catalog'::text from catalog_active
 union
 select course_choice_id,topic_id,resource_id,terms,case when replaces_resource_id is null then 'additional' else 'substitution' end from private_active;
$fn$;
revoke all on function public.demo_effective_school_book_uses(uuid,uuid) from public,anon,authenticated;
grant execute on function public.demo_effective_school_book_uses(uuid,uuid) to service_role;
create or replace function public.demo_book_preparation_eligible(p_year uuid,p_workspace uuid,p_resource text)
returns boolean language sql stable security invoker set search_path=''
as $fn$
 select exists(select 1 from public.demo_effective_school_book_uses(p_year,p_workspace) u where u.resource_id=p_resource);
$fn$;

-- Review candidate. Use separate command until unified API routing is reviewed.
create function public.demo_plan_book_substitution(
 p_auth_user_id uuid,p_member_id text,p_workspace_id uuid,p_school_year text,
 p_course_choice_id uuid,p_topic_id text,p_original_id text,p_replacement_id text default null
) returns jsonb language plpgsql security invoker set search_path=''
as $fn$
declare y uuid; rel uuid; ed text; topic text:=coalesce(p_topic_id,''); inherited smallint[]; n integer;
begin
 if current_user<>'service_role' or p_auth_user_id is null or p_workspace_id is null
 or p_member_id is null or p_member_id !~ '^[0-9a-f]{24}$'
 or p_school_year is distinct from '2027-28' or p_original_id is null or p_course_choice_id is null
 then raise exception 'request_invalid'; end if;
 if not exists(select 1 from public.member_identity_links l where l.auth_user_id=p_auth_user_id and l.memberstack_member_id=p_member_id)
 or not exists(select 1 from public.workspace_memberships m where m.auth_user_id=p_auth_user_id and m.workspace_id=p_workspace_id and m.role='family_owner' and m.status='active')
 then raise exception 'workspace_access_denied'; end if;
 select id,catalog_release_id into y,rel from public.workspace_year_plans where workspace_id=p_workspace_id and school_year=p_school_year and plan_kind='demo';
 if y is null then raise exception 'year_plan_missing'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('book-plan:'||y::text,0));
 if not exists(select 1 from public.plan_course_choices c where c.id=p_course_choice_id and c.workspace_id=p_workspace_id and c.year_plan_id=y and c.is_catalog_choice and c.catalog_release_id=rel for update) then raise exception 'course_not_found'; end if;
 if p_replacement_id is null then
 delete from public.plan_private_book_uses u where u.year_plan_id=y and u.workspace_id=p_workspace_id and u.course_choice_id=p_course_choice_id and u.topic_id=topic and u.replaces_resource_id=p_original_id;
 else
 if p_replacement_id=p_original_id then raise exception 'same_resource'; end if;
 if not exists(select 1 from public.plan_course_choices where id=p_course_choice_id and stage='planned') then raise exception 'course_not_planned'; end if;
 if topic='' then
 select count(*),min(e.source_edition_id) into n,ed from public.plan_course_choices c join public.catalog_editions e on e.release_id=c.catalog_release_id and e.source_plan_id=c.source_plan_id
 where c.id=p_course_choice_id and exists(select 1 from public.plan_course_students s join public.student_year_placements sp on sp.student_id=s.student_id and sp.year_plan_id=y and sp.workspace_id=p_workspace_id and sp.enrollment_status='active' where s.course_choice_id=c.id and s.workspace_id=p_workspace_id);
 else
 select count(distinct t.topic_source_edition_id),min(t.topic_source_edition_id) into n,ed from public.plan_effective_student_topics t where t.course_choice_id=p_course_choice_id and t.workspace_id=p_workspace_id and t.year_plan_id=y and t.catalog_release_id=rel and t.topic_source_plan_id=topic;
 end if;
 if n<>1 then raise exception 'book_context_not_assigned'; end if;
 select count(*),array_remove(array[
 case when bool_or(nullif(a.term_1_usage,'') is not null) then 1::smallint end,
 case when bool_or(nullif(a.term_2_usage,'') is not null) then 2::smallint end,
 case when bool_or(nullif(a.term_3_usage,'') is not null) then 3::smallint end],null)
 into n,inherited from public.catalog_resource_assignments a join public.catalog_resource_assignment_items i using(release_id,source_assignment_id)
 where a.release_id=rel and a.source_edition_id=ed and i.source_resource_id=p_original_id;
 if n=0 then raise exception 'original_not_in_context'; end if;
 if not (exists(select 1 from public.workspace_custom_resources r where r.workspace_id=p_workspace_id and r.resource_id=p_replacement_id) or
 (p_replacement_id not like 'custom-%' and exists(select 1 from public.catalog_resources r where r.release_id=rel and r.source_resource_id=p_replacement_id))) then raise exception 'replacement_not_found'; end if;
 -- Prevent cycles and ambiguous replacement chains at a single context.
 if exists(select 1 from public.plan_private_book_uses u where u.course_choice_id=p_course_choice_id and u.topic_id=topic and u.replaces_resource_id is not null and (u.replaces_resource_id=p_replacement_id or u.resource_id=p_original_id)) then raise exception 'replacement_chain_not_supported'; end if;
 if exists(select 1 from public.plan_book_contexts d where d.course_choice_id=p_course_choice_id and d.topic_id=topic and d.resource_id=p_replacement_id and d.decision in ('not_using','unreviewed')) then raise exception 'replacement_has_conflicting_decision'; end if;
 insert into public.plan_book_resources(year_plan_id,workspace_id,resource_id,status) values(y,p_workspace_id,p_replacement_id,'use') on conflict(year_plan_id,resource_id) do nothing;
 insert into public.plan_private_book_uses(year_plan_id,workspace_id,course_choice_id,topic_id,resource_id,replaces_resource_id,terms)
 values(y,p_workspace_id,p_course_choice_id,topic,p_replacement_id,p_original_id,inherited)
 on conflict(course_choice_id,topic_id,replaces_resource_id) where replaces_resource_id is not null do update set resource_id=excluded.resource_id,terms=excluded.terms;
 end if;
 return public.demo_plan_private_books(p_auth_user_id,p_member_id,p_workspace_id,p_school_year,'load');
end $fn$;
revoke all on function public.demo_plan_book_substitution(uuid,text,uuid,text,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.demo_plan_book_substitution(uuid,text,uuid,text,uuid,text,text,text) to service_role;

-- Review candidate: separate annual purchasing purpose from resource membership.
-- Paid lines remain in their original budget even after the last use disappears.
-- Unpaid lines are counted only while their corresponding purpose remains active.
create function public.demo_book_purchase_lines(p_year uuid,p_workspace uuid)
returns table(resource_id text,format_id uuid,purpose text,estimated_cents bigint,financial_state text,first_term smallint)
language sql stable security invoker set search_path=''
as $fn$
 with school_uses as (
 select u.resource_id,min(t.term) as first_term
 from public.demo_effective_school_book_uses(p_year,p_workspace) u
 left join lateral unnest(u.terms) t(term) on true group by u.resource_id
 )
 select f.resource_id,f.format_id,f.purchase_purpose,
 case when f.unit_price_cents is null then null else f.unit_price_cents::bigint*coalesce(f.quantity,1) end,
 case when f.paid then 'spent' when task.progress='in-cart' then 'cart' else 'remaining' end,
 case when f.purchase_purpose='school' then s.first_term else null end
 from public.plan_book_formats f
 join public.plan_book_resources r on r.year_plan_id=f.year_plan_id and r.resource_id=f.resource_id and r.workspace_id=p_workspace
 left join school_uses s on s.resource_id=f.resource_id
 left join public.plan_book_preparation_tasks task on task.year_plan_id=f.year_plan_id and task.resource_id=f.resource_id and task.format_id=f.format_id and task.action='purchase'
 where f.year_plan_id=p_year
 and (task.action='purchase' or (f.method='purchase' and not exists(select 1 from public.plan_book_preparation_tasks t where t.year_plan_id=f.year_plan_id and t.resource_id=f.resource_id and t.format_id=f.format_id)))
 and (f.paid or (f.purchase_purpose='school' and s.resource_id is not null)
 or (f.purchase_purpose='library' and exists(select 1 from public.workspace_library_resources l where l.workspace_id=p_workspace and l.resource_id=f.resource_id)));
$fn$;
revoke all on function public.demo_book_purchase_lines(uuid,uuid) from public,anon,authenticated;
grant execute on function public.demo_book_purchase_lines(uuid,uuid) to service_role;

create function public.demo_set_book_purchase_purpose(
 p_auth_user_id uuid,p_member_id text,p_workspace_id uuid,p_school_year text,
 p_resource_id text,p_format_id uuid,p_purpose text
) returns void language plpgsql security invoker set search_path=''
as $fn$
declare y uuid; old_purpose text; is_paid boolean;
begin
 perform public.demo_plan_book_decisions(p_auth_user_id,p_member_id,p_workspace_id,p_school_year,'load');
 if p_purpose is null or p_purpose not in ('school','library') or p_resource_id is null or p_format_id is null then raise exception 'invalid_purchase_purpose'; end if;
 select id into y from public.workspace_year_plans where workspace_id=p_workspace_id and school_year=p_school_year and plan_kind='demo';
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('book-plan:'||y::text,0));
 select f.purchase_purpose,f.paid into old_purpose,is_paid from public.plan_book_formats f
 join public.plan_book_resources r on r.year_plan_id=f.year_plan_id and r.resource_id=f.resource_id and r.workspace_id=p_workspace_id
 where f.year_plan_id=y and f.resource_id=p_resource_id and f.format_id=p_format_id
 and (exists(select 1 from public.plan_book_preparation_tasks t where t.year_plan_id=y and t.resource_id=f.resource_id and t.format_id=f.format_id and t.action='purchase')
 or (f.method='purchase' and not exists(select 1 from public.plan_book_preparation_tasks t where t.year_plan_id=y and t.resource_id=f.resource_id and t.format_id=f.format_id))) for update of f;
 if not found then raise exception 'purchase_not_found'; end if;
 if old_purpose=p_purpose then return; end if;
 if is_paid then raise exception 'paid_purchase_purpose_locked'; end if;
 if p_purpose='school' and not public.demo_book_preparation_eligible(y,p_workspace_id,p_resource_id) then raise exception 'book_not_active'; end if;
 if p_purpose='library' and not exists(select 1 from public.workspace_library_resources where workspace_id=p_workspace_id and resource_id=p_resource_id) then raise exception 'book_not_in_library'; end if;
 update public.plan_book_formats set purchase_purpose=p_purpose where year_plan_id=y and resource_id=p_resource_id and format_id=p_format_id;
 update public.plan_book_preparation set revision=revision+1 where year_plan_id=y and resource_id=p_resource_id;
end $fn$;
revoke all on function public.demo_set_book_purchase_purpose(uuid,text,uuid,text,text,uuid,text) from public,anon,authenticated;
grant execute on function public.demo_set_book_purchase_purpose(uuid,text,uuid,text,text,uuid,text) to service_role;

-- Authenticated snapshot extension, invoked only through the verified planning edge endpoint.
create function public.demo_private_book_financial_snapshot(
 p_auth_user_id uuid,p_member_id text,p_workspace_id uuid,p_school_year text
) returns jsonb language plpgsql stable security invoker set search_path=''
as $fn$
declare y uuid;
begin
 perform public.demo_plan_book_decisions(p_auth_user_id,p_member_id,p_workspace_id,p_school_year,'load');
 select id into y from public.workspace_year_plans where workspace_id=p_workspace_id and school_year=p_school_year and plan_kind='demo';
 return jsonb_build_object(
 'courseChoices',coalesce((select jsonb_agg(jsonb_build_object('courseId',coalesce(c.source_plan_id,'custom:'||c.custom_course_id::text),'courseChoiceId',c.id) order by c.id) from public.plan_course_choices c where c.year_plan_id=y and c.workspace_id=p_workspace_id),'[]'::jsonb),
 'purchaseLines',coalesce((select jsonb_agg(jsonb_build_object('resourceId',b.resource_id,'formatId',b.format_id,'purpose',b.purpose,'estimate',b.estimated_cents,'financial',b.financial_state,'term',b.first_term) order by b.resource_id,b.format_id) from public.demo_book_purchase_lines(y,p_workspace_id) b),'[]'::jsonb));
end $fn$;
revoke all on function public.demo_private_book_financial_snapshot(uuid,text,uuid,text) from public,anon,authenticated;
grant execute on function public.demo_private_book_financial_snapshot(uuid,text,uuid,text) to service_role;

create or replace function public.demo_plan_book_decisions(
 p_auth_user_id uuid,p_member_id text,p_workspace_id uuid,p_school_year text,
 p_action text,p_course_id text default null,p_topic_id text default null,
 p_resource_id text default null,p_status text default null
) returns jsonb language plpgsql security invoker set search_path=''
as $function$
declare
 v_year uuid; v_release uuid; v_choice uuid; v_edition text;
 v_count int;
begin
 if current_user <> 'service_role' or p_auth_user_id is null or p_workspace_id is null
   or p_member_id is null or p_member_id !~ '^[0-9a-f]{24}$'
   or p_school_year is distinct from '2027-28'
   or p_action is null or p_action not in ('load','set')
 then raise exception 'request_invalid'; end if;
 if not exists(select 1 from public.member_identity_links l
   where l.auth_user_id=p_auth_user_id and l.memberstack_member_id=p_member_id)
 or not exists(select 1 from public.workspace_memberships m
   where m.auth_user_id=p_auth_user_id and m.workspace_id=p_workspace_id
   and m.role='family_owner' and m.status='active')
 then raise exception 'workspace_access_denied'; end if;
 select y.id,y.catalog_release_id into v_year,v_release
 from public.workspace_year_plans y
 where y.workspace_id=p_workspace_id and y.school_year=p_school_year and y.plan_kind='demo';
 if v_year is null then raise exception 'year_plan_missing'; end if;
 if p_action='set' then
   if p_course_id is null or p_resource_id is null or p_status is null
     or p_status not in ('use','have','need','borrow','not_using','unreviewed')
   then raise exception 'invalid_book_decision'; end if;
   -- Serialize book writes without granting UPDATE on the year table.
   perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('book-plan:'||v_year::text,0));
   select c.id into v_choice from public.plan_course_choices c
   where c.workspace_id=p_workspace_id and c.year_plan_id=v_year
     and ((c.is_catalog_choice and c.catalog_release_id=v_release and c.source_plan_id=p_course_id) or (not c.is_catalog_choice and 'custom:'||c.custom_course_id::text=p_course_id)) and c.stage='planned'
   for update;
   if v_choice is null then raise exception 'course_not_planned'; end if;
   if exists(select 1 from public.plan_private_book_uses u
     where u.workspace_id=p_workspace_id and u.year_plan_id=v_year and u.course_choice_id=v_choice
       and u.topic_id=coalesce(p_topic_id,'') and u.resource_id=p_resource_id) then
     if p_topic_id is null then
       if not exists(select 1 from public.plan_course_students s join public.student_year_placements sp
       on sp.student_id=s.student_id and sp.year_plan_id=v_year and sp.workspace_id=p_workspace_id and sp.enrollment_status='active'
       where s.course_choice_id=v_choice and s.workspace_id=p_workspace_id) then raise exception 'book_context_not_assigned'; end if;
     elsif not exists(select 1 from public.plan_effective_student_topics t where t.workspace_id=p_workspace_id and t.year_plan_id=v_year and t.course_choice_id=v_choice and t.topic_source_plan_id=p_topic_id) then
       raise exception 'book_context_not_assigned';
     end if;
   else
   if p_topic_id is null then
     select count(*),min(e.source_edition_id) into v_count,v_edition
     from public.catalog_editions e where e.release_id=v_release and e.source_plan_id=p_course_id;
   else
     select count(distinct t.topic_source_edition_id),min(t.topic_source_edition_id)
       into v_count,v_edition
     from public.plan_effective_student_topics t
     where t.workspace_id=p_workspace_id and t.year_plan_id=v_year
       and t.course_choice_id=v_choice and t.catalog_release_id=v_release
       and t.topic_source_plan_id=p_topic_id;
   end if;
   if v_count<>1 then raise exception 'book_context_not_assigned'; end if;
   select count(*) into v_count
   from public.catalog_resource_assignments a
   join public.catalog_resource_assignment_items i using(release_id,source_assignment_id)
   where a.release_id=v_release and a.source_edition_id=v_edition and i.source_resource_id=p_resource_id;
   if v_count=0 then raise exception 'resource_not_in_context'; end if;
   end if;
   if p_status in ('use','have','need','borrow') then
     insert into public.plan_book_resources(year_plan_id,workspace_id,resource_id,status)
     values(v_year,p_workspace_id,p_resource_id,p_status)
     on conflict(year_plan_id,resource_id) do update set status=excluded.status,updated_at=now();
   end if;
   -- Clear is a local explicit unreviewed override, not deletion of another
   -- course's shared acquisition decision. Optional/choice uses need include.
   insert into public.plan_book_contexts(course_choice_id,workspace_id,topic_id,resource_id,decision)
   values(v_choice,p_workspace_id,coalesce(p_topic_id,''),p_resource_id,
      case when p_status in ('not_using','unreviewed') then p_status else 'include' end)
   on conflict(course_choice_id,topic_id,resource_id) do update set decision=excluded.decision;
 end if;
 return jsonb_build_object(
 'resources',coalesce((select jsonb_agg(jsonb_build_object('resourceId',r.resource_id,'status',r.status))
   from public.plan_book_resources r where r.year_plan_id=v_year and r.workspace_id=p_workspace_id),'[]'::jsonb),
 'contexts',coalesce((select jsonb_agg(jsonb_build_object('courseId',coalesce(c.source_plan_id,'custom:'||c.custom_course_id::text),'topicId',nullif(b.topic_id,''),'resourceId',b.resource_id,'decision',b.decision))
   from public.plan_book_contexts b join public.plan_course_choices c on c.id=b.course_choice_id and c.workspace_id=b.workspace_id
   where c.year_plan_id=v_year and c.workspace_id=p_workspace_id),'[]'::jsonb));
end;
$function$;
revoke all on function public.demo_plan_book_decisions(uuid,text,uuid,text,text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.demo_plan_book_decisions(uuid,text,uuid,text,text,text,text,text,text) to service_role;
rollback;
