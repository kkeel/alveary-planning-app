begin;
-- Applied to Alveary Planning - Development as 20261205131745. No browser grants. One annual household resource,
-- multiple independently tracked format/access records, stable IDs for future costs.
create table public.plan_book_preparation (
 year_plan_id uuid not null,
 resource_id text not null,
 quick_ready boolean not null default false,
 revision bigint not null default 0,
 primary key(year_plan_id,resource_id),
 foreign key(year_plan_id,resource_id) references public.plan_book_resources(year_plan_id,resource_id) on delete cascade
);
create table public.plan_book_formats (
 year_plan_id uuid not null,
 resource_id text not null,
 format_id uuid not null,
 format text not null check(format in ('physical','ebook','audio','pdf','unspecified')),
 method text not null default 'undecided' check(method in ('undecided','have','purchase','borrow','free')),
 ready boolean not null default false,
 quantity integer check(quantity between 1 and 999),
 primary key(year_plan_id,resource_id,format_id),
 foreign key(year_plan_id,resource_id) references public.plan_book_preparation(year_plan_id,resource_id) on delete cascade
);
create table public.plan_book_preparation_tasks (
 year_plan_id uuid not null,
 resource_id text not null,
 format_id uuid not null,
 action text not null,
 progress text not null,
 primary key(year_plan_id,resource_id,format_id,action),
 foreign key(year_plan_id,resource_id,format_id) references public.plan_book_formats(year_plan_id,resource_id,format_id) on delete cascade,
 check ((action='purchase' and progress in ('pending','ordered','received'))
 or (action='request' and progress in ('pending','requested','received'))
 or (action='save' and progress in ('pending','saved'))
 or (action='print' and progress in ('pending','printed')))
);
alter table public.plan_book_preparation enable row level security;
alter table public.plan_book_formats enable row level security;
alter table public.plan_book_preparation_tasks enable row level security;
revoke all on public.plan_book_preparation,public.plan_book_formats,public.plan_book_preparation_tasks from public,anon,authenticated;
grant select,insert,update,delete on public.plan_book_preparation,public.plan_book_formats,public.plan_book_preparation_tasks to service_role;

-- Current confirmed uses, not merely a retained historical decision.
create function public.demo_book_preparation_eligible(p_year uuid,p_workspace uuid,p_resource text)
returns boolean language sql stable security invoker set search_path=''
as $eligible$
 select exists(
  select 1
  from public.plan_course_choices c
  join lateral (
   select e.source_edition_id as edition_id,''::text as topic_id
   from public.catalog_editions e
   where e.release_id=c.catalog_release_id and e.source_plan_id=c.source_plan_id
   and exists(select 1 from public.plan_course_students s
     join public.student_year_placements y on y.student_id=s.student_id and y.year_plan_id=c.year_plan_id and y.workspace_id=c.workspace_id and y.enrollment_status='active'
     where s.course_choice_id=c.id and s.workspace_id=c.workspace_id)
   union
   select t.topic_source_edition_id,t.topic_source_plan_id
   from public.plan_effective_student_topics t
   where t.course_choice_id=c.id and t.workspace_id=c.workspace_id and t.year_plan_id=c.year_plan_id and t.catalog_release_id=c.catalog_release_id
  ) ctx on true
  join public.catalog_resource_assignments a on a.release_id=c.catalog_release_id and a.source_edition_id=ctx.edition_id
  join public.catalog_resource_assignment_items i on i.release_id=a.release_id and i.source_assignment_id=a.source_assignment_id
  join public.plan_book_resources r on r.year_plan_id=c.year_plan_id and r.workspace_id=c.workspace_id and r.resource_id=i.source_resource_id
  left join public.plan_book_contexts d on d.course_choice_id=c.id and d.workspace_id=c.workspace_id and d.topic_id=ctx.topic_id and d.resource_id=r.resource_id
  where c.year_plan_id=p_year and c.workspace_id=p_workspace and c.stage='planned' and r.resource_id=p_resource
    and coalesce(d.decision,'') not in ('not_using','unreviewed')
    and (d.decision='include' or (not coalesce(a.optional,false) and not coalesce(a.choose_one,false)))
 );
$eligible$;
revoke all on function public.demo_book_preparation_eligible(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.demo_book_preparation_eligible(uuid,uuid,text) to service_role;

-- Atomic patch commands, not whole-resource replacement: avoid overwriting
-- sibling formats and preserve stable identities for later quantity/cost records.
create function public.demo_plan_book_preparation(
 p_auth_user_id uuid,p_member_id text,p_workspace_id uuid,p_school_year text,
 p_action text,p_resource_id text default null,p_format_id uuid default null,
 p_format text default null,p_method text default null,p_task text default null,
 p_progress text default null,p_ready boolean default null
) returns jsonb language plpgsql security invoker set search_path=''
as $function$
declare
 v_year uuid;
begin
 -- Reuse the existing identity, owner, year, and service-role checks.
 perform public.demo_plan_book_decisions(p_auth_user_id,p_member_id,p_workspace_id,p_school_year,'load');
 select y.id into v_year from public.workspace_year_plans y
 where y.workspace_id=p_workspace_id and y.school_year=p_school_year and y.plan_kind='demo';
 if v_year is null or p_action is null or p_action not in ('load','add_format','remove_format','set_method','set_task','remove_task','format_ready','resource_ready') then raise exception 'invalid_preparation_action'; end if;
 if p_action<>'load' then
   perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('book-plan:'||v_year::text,0));
   if not exists(select 1 from public.plan_book_resources r where r.year_plan_id=v_year and r.workspace_id=p_workspace_id and r.resource_id=p_resource_id)
   then raise exception 'book_not_confirmed'; end if;
   if not public.demo_book_preparation_eligible(v_year,p_workspace_id,p_resource_id) then raise exception 'book_not_active'; end if;
   if p_action in ('format_ready','resource_ready') and p_ready is null then raise exception 'ready_required'; end if;
   insert into public.plan_book_preparation(year_plan_id,resource_id) values(v_year,p_resource_id) on conflict do nothing;
   if p_action='add_format' then
     if p_format_id is null or p_format is null or p_format not in ('physical','ebook','audio','pdf','unspecified') then raise exception 'invalid_format'; end if;
     insert into public.plan_book_formats(year_plan_id,resource_id,format_id,format) values(v_year,p_resource_id,p_format_id,p_format);
   elsif p_action='resource_ready' then
     update public.plan_book_formats set ready=p_ready where year_plan_id=v_year and resource_id=p_resource_id;
   else
     if not exists(select 1 from public.plan_book_formats f where f.year_plan_id=v_year and f.resource_id=p_resource_id and f.format_id=p_format_id) then raise exception 'format_not_found'; end if;
     if p_action='remove_format' then
       delete from public.plan_book_formats where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
     elsif p_action='set_method' then
       if p_method is null or p_method not in ('undecided','have','purchase','borrow','free') then raise exception 'invalid_method'; end if;
       update public.plan_book_formats set method=p_method,ready=false where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
     elsif p_action='set_task' then
       insert into public.plan_book_preparation_tasks(year_plan_id,resource_id,format_id,action,progress) values(v_year,p_resource_id,p_format_id,p_task,p_progress)
       on conflict(year_plan_id,resource_id,format_id,action) do update set progress=excluded.progress;
       update public.plan_book_formats set ready=false where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
     elsif p_action='remove_task' then
       delete from public.plan_book_preparation_tasks where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id and action=p_task;
       update public.plan_book_formats set ready=false where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
     elsif p_action='format_ready' then
       update public.plan_book_formats set ready=p_ready where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
     end if;
   end if;
   -- Explicit Ready can bypass task tracking without inventing completed tasks.
   -- Any subsequent edit reopens readiness; existing other-format readiness stays.
   update public.plan_book_preparation set quick_ready=(p_action='resource_ready' and p_ready is true),revision=revision+1
    where year_plan_id=v_year and resource_id=p_resource_id;
 end if;
 return coalesce((select jsonb_agg(jsonb_build_object(
 'resourceId',r.resource_id,'quickReady',r.quick_ready,'revision',r.revision,
 'formats',coalesce((select jsonb_agg(jsonb_build_object('id',f.format_id,'format',f.format,'method',f.method,'ready',f.ready,'quantity',f.quantity,
 'tasks',coalesce((select jsonb_agg(jsonb_build_object('action',t.action,'progress',t.progress) order by t.action) from public.plan_book_preparation_tasks t where t.year_plan_id=f.year_plan_id and t.resource_id=f.resource_id and t.format_id=f.format_id),'[]'::jsonb)) order by f.format_id) from public.plan_book_formats f where f.year_plan_id=r.year_plan_id and f.resource_id=r.resource_id),'[]'::jsonb)
 ) order by r.resource_id) from public.plan_book_preparation r where r.year_plan_id=v_year and public.demo_book_preparation_eligible(v_year,p_workspace_id,r.resource_id)),'[]'::jsonb);
end;
$function$;
revoke all on function public.demo_plan_book_preparation(uuid,text,uuid,text,text,text,uuid,text,text,text,text,boolean) from public,anon,authenticated;
grant execute on function public.demo_plan_book_preparation(uuid,text,uuid,text,text,text,uuid,text,text,text,text,boolean) to service_role;
commit;
