-- Review only. Run after choice identity and lifecycle review SQL.
-- Edge must verify live entitlement and derive workspace from trusted identity.
create function public.demo_plan_custom_course(
 p_auth_user_id uuid,p_member_id text,p_workspace_id uuid,p_school_year text,
 p_action text,p_custom_id uuid default null,p_definition jsonb default null,
 p_student_ids uuid[] default null,p_assign boolean default null
) returns jsonb language plpgsql security invoker set search_path to '' as $$
declare y uuid; rel uuid; cid uuid; choice uuid; g integer[]; ids uuid[]; row jsonb; ord integer:=0; had_choice boolean; schedule_id uuid; retained_ids uuid[]:='{}';
begin
 if current_user <> 'service_role' or p_auth_user_id is null or p_workspace_id is null
 or p_member_id is null or p_member_id !~ '^[0-9a-f]{24}$'
 or p_school_year is distinct from '2027-28' or p_action is null
 or p_action not in ('create','edit','toggle_idea','assign','clear_plan','delete','load')
 then raise exception 'invalid_request'; end if;
 if not exists(select 1 from public.member_identity_links l where l.auth_user_id=p_auth_user_id and l.memberstack_member_id=p_member_id)
 or not exists(select 1 from public.workspace_memberships m where m.auth_user_id=p_auth_user_id and m.workspace_id=p_workspace_id and m.role='family_owner' and m.status='active')
 then raise exception 'workspace_access_denied'; end if;
 select id,catalog_release_id into y,rel from public.workspace_year_plans
 where workspace_id=p_workspace_id and school_year=p_school_year and plan_kind='demo';
 if y is null then raise exception 'year_plan_missing'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('custom-course:'||y::text,0));
 if p_action not in ('create','load') then
  select id into cid from public.plan_custom_courses where id=p_custom_id and workspace_id=p_workspace_id and year_plan_id=y for update;
  if cid is null then raise exception 'custom_course_missing'; end if;
 end if;
 if p_action in ('create','assign') then
  if p_action='assign' and (p_assign is null or coalesce(cardinality(p_student_ids),0)=0) then raise exception 'invalid_assignment'; end if;
  if coalesce(cardinality(p_student_ids),0)>30 or array_position(p_student_ids,null) is not null then raise exception 'invalid_students'; end if;
  select coalesce(array_agg(distinct x),'{}'::uuid[]) into ids from unnest(p_student_ids) x;
  if exists(select 1 from unnest(ids) x where not exists(
   select 1 from public.student_year_placements sp join public.students s on s.id=sp.student_id and s.workspace_id=sp.workspace_id
   where sp.student_id=x and sp.workspace_id=p_workspace_id and sp.year_plan_id=y and sp.enrollment_status='active' and s.archived_at is null))
  then raise exception 'invalid_students'; end if;
 end if;
 if p_action in ('create','edit') then
  if jsonb_typeof(p_definition) is distinct from 'object'
   or jsonb_typeof(p_definition->'title') is distinct from 'string'
   or jsonb_typeof(p_definition->'subject') is distinct from 'string'
   or jsonb_typeof(coalesce(p_definition->'grades','[]'::jsonb)) is distinct from 'array'
   or jsonb_typeof(coalesce(p_definition->'schedules','[]'::jsonb)) is distinct from 'array'
  then raise exception 'invalid_definition'; end if;
  if jsonb_array_length(coalesce(p_definition->'grades','[]'::jsonb))>13 or jsonb_array_length(coalesce(p_definition->'schedules','[]'::jsonb))>30 then raise exception 'invalid_definition'; end if;
  if exists(select 1 from jsonb_array_elements(coalesce(p_definition->'grades','[]'::jsonb)) v where jsonb_typeof(v)<>'number' or v::text !~ '^[0-9]+$') then raise exception 'invalid_grades'; end if;
  select coalesce(array_agg(distinct v::int order by v::int),'{}'::int[]) into g from jsonb_array_elements_text(coalesce(p_definition->'grades','[]'::jsonb)) v;
  if p_action='create' then
   if p_custom_id is not null then raise exception 'invalid_create_id'; end if;
   insert into public.plan_custom_courses(workspace_id,year_plan_id,title,subject,grades,description,tips)
   values(p_workspace_id,y,btrim(p_definition->>'title'),p_definition->>'subject',g,p_definition->>'description',p_definition->>'tips') returning id into cid;
  else
   update public.plan_custom_courses set title=btrim(p_definition->>'title'),subject=p_definition->>'subject',grades=g,description=p_definition->>'description',tips=p_definition->>'tips',updated_at=now() where id=cid;
  end if;
  for row in select value from jsonb_array_elements(coalesce(p_definition->'schedules','[]'::jsonb)) loop
   if jsonb_typeof(row)<>'object' then raise exception 'invalid_schedule'; end if;
   schedule_id:=null;
   if row->>'id' is not null then
    if p_action='create' then raise exception 'invalid_schedule_id'; end if;
    schedule_id:=(row->>'id')::uuid;
    if schedule_id=any(retained_ids) or not exists(select 1 from public.plan_custom_course_schedules where id=schedule_id and custom_course_id=cid and year_plan_id=y and workspace_id=p_workspace_id) then raise exception 'invalid_schedule_id'; end if;
    update public.plan_custom_course_schedules set display_order=ord,sessions_per_week=(row->>'weekly')::int,weekly_plus=coalesce((row->>'weeklyPlus')::boolean,false),minutes_per_session=(row->>'minutes')::int,minutes_plus=coalesce((row->>'minutesPlus')::boolean,false),lesson_period=row->>'period',teacher_attention=row->>'teacher',grade_band=row->>'gradeBand',extra_note=row->>'note' where id=schedule_id and custom_course_id=cid and year_plan_id=y and workspace_id=p_workspace_id;
   else
    insert into public.plan_custom_course_schedules(custom_course_id,year_plan_id,workspace_id,display_order,sessions_per_week,weekly_plus,minutes_per_session,minutes_plus,lesson_period,teacher_attention,grade_band,extra_note)
    values(cid,y,p_workspace_id,ord,(row->>'weekly')::int,coalesce((row->>'weeklyPlus')::boolean,false),(row->>'minutes')::int,coalesce((row->>'minutesPlus')::boolean,false),row->>'period',row->>'teacher',row->>'gradeBand',row->>'note') returning id into schedule_id;
   end if;
   retained_ids:=array_append(retained_ids,schedule_id);
   ord:=ord+1;
  end loop;
  delete from public.plan_custom_course_schedules where custom_course_id=cid and year_plan_id=y and workspace_id=p_workspace_id and not(id=any(retained_ids));
 end if;
 if p_action<>'load' then
  select id into choice from public.plan_course_choices where custom_course_id=cid and year_plan_id=y and workspace_id=p_workspace_id for update;
  had_choice := choice is not null;
  if p_action='create' or (p_action='assign' and p_assign) or (p_action='toggle_idea' and choice is null) then
   insert into public.plan_course_choices(workspace_id,year_plan_id,catalog_release_id,custom_course_id,stage,idea_all)
   values(p_workspace_id,y,rel,cid,'idea',true) on conflict(year_plan_id,custom_course_id) do nothing;
   select id into choice from public.plan_course_choices where custom_course_id=cid and year_plan_id=y and workspace_id=p_workspace_id for update;
  end if;
  if p_action='create' or (p_action='assign' and p_assign) then
   insert into public.plan_course_students(course_choice_id,workspace_id,student_id)
   select choice,p_workspace_id,x from unnest(ids) x on conflict do nothing;
   if cardinality(ids)>0 then update public.plan_course_choices set stage='planned' where id=choice; end if;
  elsif p_action='assign' then
   if choice is null then raise exception 'choice_missing'; end if;
   delete from public.plan_course_students where course_choice_id=choice and workspace_id=p_workspace_id and student_id=any(ids);
   update public.plan_course_choices set idea_all=true where id=choice;
   perform public.demo_plan_demote_if_unassigned(choice);
  elsif p_action='clear_plan' then
   if choice is null then raise exception 'choice_missing'; end if;
   delete from public.plan_course_students where course_choice_id=choice and workspace_id=p_workspace_id;
   update public.plan_course_choices set stage='idea',idea_all=true where id=choice;
  elsif p_action='toggle_idea' then
   -- A newly created choice already represents the requested idea.
   if exists(select 1 from public.plan_course_choices where id=choice and stage='planned') then raise exception 'course_already_planned'; end if;
   -- Existing ideas can be deselected; preserve definition until explicit delete.
   if had_choice then
    update public.plan_course_choices set idea_all=not idea_all where id=choice;
    perform public.demo_plan_prune_empty_choice(choice);
   end if;
  elsif p_action='delete' then
   delete from public.plan_course_choices where id=choice and workspace_id=p_workspace_id;
   delete from public.plan_custom_courses where id=cid and workspace_id=p_workspace_id and year_plan_id=y;
  end if;
 end if;
 return jsonb_build_object('customCourseId',cid,'customCourses',coalesce((
 select jsonb_agg(jsonb_build_object('id',d.id,'title',d.title,'subject',d.subject,'grades',d.grades,'description',d.description,'tips',d.tips,
 'schedules',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'weekly',s.sessions_per_week,'weeklyPlus',s.weekly_plus,'minutes',s.minutes_per_session,'minutesPlus',s.minutes_plus,'period',s.lesson_period,'teacher',s.teacher_attention,'gradeBand',s.grade_band,'note',s.extra_note) order by s.display_order,s.id) from public.plan_custom_course_schedules s where s.custom_course_id=d.id and s.year_plan_id=y and s.workspace_id=p_workspace_id),'[]'::jsonb),
 'choice',case when c.id is null then null else jsonb_build_object('courseId','custom:'||d.id::text,'stage',c.stage,'ideaAll',c.idea_all,'topics','[]'::jsonb,'overrides','[]'::jsonb,'studentIds',coalesce((select jsonb_agg(cs.student_id order by cs.student_id) from public.plan_course_students cs where cs.course_choice_id=c.id and cs.workspace_id=p_workspace_id),'[]'::jsonb)) end) order by d.created_at,d.id)
 from public.plan_custom_courses d left join public.plan_course_choices c on c.custom_course_id=d.id and c.year_plan_id=y and c.workspace_id=p_workspace_id
 where d.year_plan_id=y and d.workspace_id=p_workspace_id),'[]'::jsonb));
end $$;
revoke all on function public.demo_plan_custom_course(uuid,text,uuid,text,text,uuid,jsonb,uuid[],boolean) from public,anon,authenticated;
grant execute on function public.demo_plan_custom_course(uuid,text,uuid,text,text,uuid,jsonb,uuid[],boolean) to service_role;
