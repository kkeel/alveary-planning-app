CREATE OR REPLACE FUNCTION public.demo_plan_arrangement_scope(p_auth_user_id uuid, p_member_id text, p_workspace_id uuid, p_school_year text, p_course_id text, p_topic_id text, p_arrangement text)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 v_year uuid; v_release uuid; v_choice uuid; v_topic_edition text;
 v_count integer; v_parent text; v_conflict boolean;
begin
 if current_user <> 'service_role' or p_auth_user_id is null or p_workspace_id is null
   or p_member_id is null or p_member_id !~ '^([0-9a-f]{24}|mem_[A-Za-z0-9]{25})$'
   or p_school_year is distinct from '2027-28' or p_course_id is null
   or p_arrangement is null or p_arrangement not in ('Combined','Separate')
 then raise exception 'request_invalid'; end if;
 if not exists (select 1 from public.member_identity_links l where l.auth_user_id=p_auth_user_id and l.memberstack_member_id=p_member_id)
 or not exists (select 1 from public.workspace_memberships m where m.auth_user_id=p_auth_user_id and m.workspace_id=p_workspace_id and m.role='family_owner' and m.status='active')
 then raise exception 'workspace_access_denied'; end if;
 select y.id,y.catalog_release_id into v_year,v_release from public.workspace_year_plans y
 where y.workspace_id=p_workspace_id and y.school_year=p_school_year and y.plan_kind='demo';
 if v_year is null then raise exception 'year_plan_missing'; end if;
 select c.id into v_choice from public.plan_course_choices c where c.workspace_id=p_workspace_id
 and c.year_plan_id=v_year and c.catalog_release_id=v_release and coalesce(c.source_plan_id,'custom:'||c.custom_course_id::text)=p_course_id for update;
 if v_choice is null then raise exception 'course_not_saved'; end if;
 if p_topic_id is not null then
  select count(*),min(ct.topic_source_edition_id) into v_count,v_topic_edition
  from public.plan_course_topics ct join public.catalog_editions e on e.release_id=ct.catalog_release_id and e.source_edition_id=ct.topic_source_edition_id
  where ct.course_choice_id=v_choice and ct.catalog_release_id=v_release and e.source_plan_id=p_topic_id and ct.included;
  if v_count<>1 then raise exception 'topic_not_included_in_parent'; end if;
 end if;
 delete from public.plan_assignment_arrangements a where a.workspace_id=p_workspace_id and a.course_choice_id=v_choice
 and (p_topic_id is null or a.topic_source_edition_id=v_topic_edition);
 delete from public.plan_shared_arrangements a where a.workspace_id=p_workspace_id and a.course_choice_id=v_choice
 and (p_topic_id is null or a.topic_source_edition_id=v_topic_edition);
 select case when a.arrangement='Combined' then 'Combined' else 'Separate' end into v_parent
 from public.plan_shared_arrangements a where a.workspace_id=p_workspace_id and a.course_choice_id=v_choice and a.topic_source_edition_id is null;
 v_parent:=coalesce(v_parent,'Separate');
 select exists(select 1 from public.plan_assignment_arrangements a where a.workspace_id=p_workspace_id
 and a.course_choice_id=v_choice and a.topic_source_edition_id is null and a.arrangement<>'Later' and a.arrangement<>p_arrangement) into v_conflict;
 if (p_topic_id is null and p_arrangement='Combined') or
 (p_topic_id is not null and (p_arrangement<>v_parent or v_conflict)) then
 insert into public.plan_shared_arrangements(workspace_id,course_choice_id,topic_source_edition_id,arrangement)
 values(p_workspace_id,v_choice,v_topic_edition,p_arrangement);
 end if;
end;
$function$;
revoke all on function public.demo_plan_arrangement_scope(uuid,text,uuid,text,text,text,text) from public,anon,authenticated;
grant execute on function public.demo_plan_arrangement_scope(uuid,text,uuid,text,text,text,text) to service_role;
