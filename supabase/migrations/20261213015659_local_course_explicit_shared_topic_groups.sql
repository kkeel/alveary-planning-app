alter table public.plan_shared_arrangements add column if not exists cross_course boolean not null default false;
alter table public.plan_shared_arrangements add constraint plan_shared_arrangements_cross_course_check check (not cross_course or (topic_source_edition_id is not null and arrangement='Combined'));
CREATE OR REPLACE FUNCTION public.demo_plan_arrangement_scope(p_auth_user_id uuid, p_member_id text, p_workspace_id uuid, p_school_year text, p_course_id text, p_topic_id text, p_arrangement text, p_keep_shared boolean)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 v_year uuid; v_release uuid; v_choice uuid; v_topic_edition text;
 v_count integer; v_parent text; v_conflict boolean;
 v_source_choice uuid; v_source_topic text; v_target record; v_cross boolean;
begin
 if current_user <> 'service_role' or p_auth_user_id is null or p_workspace_id is null
   or p_member_id is null or p_member_id !~ '^([0-9a-f]{24}|mem_[A-Za-z0-9]{25})$'
   or p_school_year is distinct from '2027-28' or p_course_id is null
   or p_keep_shared is null or p_arrangement is null or p_arrangement not in ('Combined','Separate')
 then raise exception 'request_invalid'; end if;
 if not exists (select 1 from public.member_identity_links l where l.auth_user_id=p_auth_user_id and l.memberstack_member_id=p_member_id)
 or not exists (select 1 from public.workspace_memberships m where m.auth_user_id=p_auth_user_id and m.workspace_id=p_workspace_id and m.role='family_owner' and m.status='active')
 then raise exception 'workspace_access_denied'; end if;
 select y.id,y.catalog_release_id into v_year,v_release from public.workspace_year_plans y
 where y.workspace_id=p_workspace_id and y.school_year=p_school_year and y.plan_kind='demo';
 if v_year is null then raise exception 'year_plan_missing'; end if;
 select c.id into v_choice from public.plan_course_choices c where c.workspace_id=p_workspace_id
 and c.year_plan_id=v_year and c.catalog_release_id=v_release and coalesce(c.source_plan_id,'custom:'||c.custom_course_id::text)=p_course_id;
 if v_choice is null then raise exception 'course_not_saved'; end if;
 if p_topic_id is not null then
  select count(*),min(ct.topic_source_edition_id) into v_count,v_topic_edition
  from public.plan_course_topics ct join public.catalog_editions e on e.release_id=ct.catalog_release_id and e.source_edition_id=ct.topic_source_edition_id
  where ct.course_choice_id=v_choice and ct.catalog_release_id=v_release and e.source_plan_id=p_topic_id and ct.included;
  if v_count<>1 then raise exception 'topic_not_included_in_parent'; end if;
 end if;
 -- Serialize shared scope operations per demo year to avoid opposite lock order.
 perform 1 from public.workspace_year_plans y where y.id=v_year for update;
 v_cross:=p_topic_id is not null and p_arrangement='Combined' and exists(select 1 from public.plan_course_choices c join public.plan_course_topics ct on ct.course_choice_id=c.id where c.workspace_id=p_workspace_id and c.year_plan_id=v_year and c.catalog_release_id=v_release and ct.catalog_release_id=v_release and c.id<>v_choice and ct.included and ct.topic_source_edition_id=v_topic_edition);
 v_source_choice:=v_choice;
 v_source_topic:=v_topic_edition;
 for v_target in
   select v_source_choice as choice_id,v_source_topic as edition_id
   union
   select c.id,ct.topic_source_edition_id
   from public.plan_course_choices c
   join public.plan_course_topics ct on ct.course_choice_id=c.id
   where c.workspace_id=p_workspace_id and c.year_plan_id=v_year
     and c.catalog_release_id=v_release and ct.catalog_release_id=v_release
     and p_topic_id is not null and c.id<>v_source_choice and ct.included
     and exists(select 1 from public.plan_course_topics src
       where src.course_choice_id=v_source_choice and src.catalog_release_id=v_release
       and src.included and src.topic_source_edition_id=ct.topic_source_edition_id
       and (p_topic_id is null or src.topic_source_edition_id=v_source_topic))
   order by choice_id,edition_id
 loop
 v_choice:=v_target.choice_id;
 v_topic_edition:=v_target.edition_id;
 delete from public.plan_assignment_arrangements a where a.workspace_id=p_workspace_id and a.course_choice_id=v_choice
 and (v_topic_edition is null or a.topic_source_edition_id=v_topic_edition)
 and not (v_topic_edition is null and p_keep_shared and exists(select 1 from public.plan_shared_arrangements protected where protected.course_choice_id=v_choice and protected.workspace_id=p_workspace_id and protected.topic_source_edition_id=a.topic_source_edition_id and protected.cross_course and protected.arrangement='Combined'));
 delete from public.plan_shared_arrangements a where a.workspace_id=p_workspace_id and a.course_choice_id=v_choice
 and (v_topic_edition is null or a.topic_source_edition_id=v_topic_edition)
 and not (v_topic_edition is null and p_keep_shared and exists(select 1 from public.plan_shared_arrangements protected where protected.course_choice_id=v_choice and protected.workspace_id=p_workspace_id and protected.topic_source_edition_id=a.topic_source_edition_id and protected.cross_course and protected.arrangement='Combined'));
 select case when a.arrangement='Combined' then 'Combined' else 'Separate' end into v_parent
 from public.plan_shared_arrangements a where a.workspace_id=p_workspace_id and a.course_choice_id=v_choice and a.topic_source_edition_id is null;
 v_parent:=coalesce(v_parent,'Separate');
 select exists(select 1 from public.plan_assignment_arrangements a where a.workspace_id=p_workspace_id
 and a.course_choice_id=v_choice and a.topic_source_edition_id is null and a.arrangement<>'Later' and a.arrangement<>p_arrangement) into v_conflict;
 if (v_topic_edition is null and p_arrangement='Combined') or
 (v_topic_edition is not null and (v_cross or p_arrangement<>v_parent or v_conflict)) then
 insert into public.plan_shared_arrangements(workspace_id,course_choice_id,topic_source_edition_id,arrangement,cross_course)
 values(p_workspace_id,v_choice,v_topic_edition,p_arrangement,v_cross);
 end if;
 end loop;
end;
$function$;
revoke all on function public.demo_plan_arrangement_scope(uuid,text,uuid,text,text,text,text,boolean) from public,anon,authenticated;
grant execute on function public.demo_plan_arrangement_scope(uuid,text,uuid,text,text,text,text,boolean) to service_role;

create or replace function public.demo_plan_arrangement_scope(p_auth_user_id uuid,p_member_id text,p_workspace_id uuid,p_school_year text,p_course_id text,p_topic_id text,p_arrangement text)
returns void language sql security invoker set search_path to ''
as $wrapper$ select public.demo_plan_arrangement_scope(p_auth_user_id,p_member_id,p_workspace_id,p_school_year,p_course_id,p_topic_id,p_arrangement,true); $wrapper$;
revoke all on function public.demo_plan_arrangement_scope(uuid,text,uuid,text,text,text,text) from public,anon,authenticated;
grant execute on function public.demo_plan_arrangement_scope(uuid,text,uuid,text,text,text,text) to service_role;
do $migration$
declare d text;
begin
 select pg_get_functiondef('public.demo_plan_shared_arrangements(uuid,text,uuid,text,text,text,text,text)'::regprocedure) into d;
 if position('''arrangement'',a.arrangement' in d)=0 then raise exception 'unexpected shared arrangement snapshot'; end if;
 execute replace(d,'''arrangement'',a.arrangement','''arrangement'',a.arrangement,''crossCourse'',a.cross_course');
end $migration$;
