-- Review only; requires custom-course-choice-identity.sql.
create function public.demo_plan_custom_choice_has_students(p_choice uuid)
returns boolean language sql stable security invoker set search_path to '' as $$
select exists (
 select 1 from public.plan_course_choices c
 join public.plan_course_students cs on cs.course_choice_id=c.id and cs.workspace_id=c.workspace_id
 join public.student_year_placements sp on sp.student_id=cs.student_id and sp.workspace_id=c.workspace_id and sp.year_plan_id=c.year_plan_id and sp.enrollment_status='active'
 join public.students s on s.id=cs.student_id and s.workspace_id=c.workspace_id and s.archived_at is null
 where c.id=p_choice and c.custom_course_id is not null
);
$$;
revoke all on function public.demo_plan_custom_choice_has_students(uuid) from public,anon,authenticated;
grant execute on function public.demo_plan_custom_choice_has_students(uuid) to service_role;
CREATE OR REPLACE FUNCTION public.demo_plan_demote_if_unassigned(p_course_choice_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 v_choice uuid;
begin
 if current_user <> 'service_role' or p_course_choice_id is null then
   raise exception 'request_invalid';
 end if;
 select c.id into v_choice
 from public.plan_course_choices c
 join public.workspace_year_plans y on y.id=c.year_plan_id
 where c.id=p_course_choice_id and y.school_year='2027-28' and y.plan_kind='demo'
 for update of c;
 if v_choice is null then raise exception 'course_not_saved'; end if;

 update public.plan_course_choices c set stage='idea'
 where c.id=v_choice and c.stage='planned'
 and not public.demo_plan_custom_choice_has_students(c.id)
 and not exists (
   select 1 from public.plan_course_topics t
   join public.student_year_placements sp
     on sp.workspace_id=c.workspace_id and sp.year_plan_id=c.year_plan_id
     and sp.enrollment_status='active'
   join public.students st
     on st.id=sp.student_id and st.workspace_id=c.workspace_id
     and st.archived_at is null
   left join public.plan_course_students group_link
     on group_link.course_choice_id=c.id and group_link.student_id=st.id
   left join public.plan_topic_student_overrides topic_exception
     on topic_exception.course_choice_id=c.id
     and topic_exception.topic_source_edition_id=t.topic_source_edition_id
     and topic_exception.student_id=st.id
   where t.course_choice_id=c.id and t.included
     and coalesce(topic_exception.assigned,group_link.student_id is not null)
 );
end;
$function$;
CREATE OR REPLACE FUNCTION public.demo_plan_prune_empty_choice(p_choice uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare v_year_kind text;
begin
 if current_user<>'service_role' then raise exception 'permission_denied'; end if;
 select y.plan_kind into v_year_kind from public.plan_course_choices c
 join public.workspace_year_plans y on y.id=c.year_plan_id
 where c.id=p_choice;
 if v_year_kind is null then return false; end if;
 if v_year_kind<>'demo' then raise exception 'invalid_year_kind'; end if;
 if exists(select 1 from public.plan_course_choices c where c.id=p_choice and c.custom_course_id is not null and (c.idea_all or public.demo_plan_custom_choice_has_students(c.id))) then return false; end if;
 if exists(
  select 1 from public.plan_course_topics t
  join public.plan_course_choices c on c.id=t.course_choice_id
  where t.course_choice_id=p_choice and t.included
   and (public.demo_plan_topic_has_students(p_choice,t.topic_source_edition_id)
    or t.idea_choice='on'
    or (t.idea_choice='inherit' and c.idea_all))
 ) then return false; end if;
 delete from public.plan_course_choices where id=p_choice;
 return found;
end;$function$;
