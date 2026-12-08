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
