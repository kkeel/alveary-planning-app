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

-- Review only: after identity, lifecycle and actions review SQL.
-- Keep published IDs unchanged; custom choice IDs use custom:<uuid>.
CREATE OR REPLACE FUNCTION public.demo_plan_apply(p_auth_user_id uuid, p_member_id text, p_workspace_id uuid, p_school_year text, p_action text, p_course_id text DEFAULT NULL::text, p_stage text DEFAULT NULL::text, p_topic_id text DEFAULT NULL::text, p_student_id uuid DEFAULT NULL::uuid, p_include boolean DEFAULT NULL::boolean, p_assign boolean DEFAULT NULL::boolean, p_import jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
 v_link text;
 v_role text;
 v_status text;
 v_release_id uuid;
 v_year_plan_id uuid;
 v_choice_id uuid;
 v_edition_id text;
 v_type text;
 v_topic_edition_id text;
 v_existing uuid;
 v_item jsonb;
 v_exclusion jsonb;
 v_count int;
 v_students jsonb;
 v_courses jsonb;
 v_groups jsonb;
 v_preferences jsonb;
BEGIN
 IF current_user <> 'service_role' OR p_auth_user_id IS NULL OR
    p_workspace_id IS NULL OR p_member_id !~ '^[0-9a-f]{24}$' OR
    p_school_year <> '2027-28' OR
    p_action NOT IN ('load','import','set_choice','remove_choice','set_stage',
                     'set_topic','set_course_student','set_topic_student') THEN
   RAISE EXCEPTION 'invalid_request';
 END IF;

 -- Idempotent family provisioning; authenticated Memberstack identity was
 -- verified independently by the Edge Function before reaching this RPC.
 INSERT INTO public.member_identity_links
   (auth_user_id,memberstack_member_id,verified_at,verified_source)
 VALUES(p_auth_user_id,p_member_id,now(),'memberstack_oidc')
 ON CONFLICT DO NOTHING;
 SELECT memberstack_member_id INTO v_link FROM public.member_identity_links
 WHERE auth_user_id=p_auth_user_id;
 IF v_link IS DISTINCT FROM p_member_id THEN RAISE EXCEPTION 'identity_mismatch'; END IF;
 INSERT INTO public.workspaces(id,workspace_type,display_name)
 VALUES(p_workspace_id,'family','My Family') ON CONFLICT DO NOTHING;
 IF NOT EXISTS (SELECT 1 FROM public.workspaces WHERE id=p_workspace_id
  AND workspace_type='family') THEN RAISE EXCEPTION 'wrong_workspace'; END IF;
 INSERT INTO public.workspace_memberships(workspace_id,auth_user_id,role,status)
 VALUES(p_workspace_id,p_auth_user_id,'family_owner','active')
 ON CONFLICT(workspace_id,auth_user_id) DO NOTHING;
 SELECT role,status INTO v_role,v_status FROM public.workspace_memberships
 WHERE workspace_id=p_workspace_id AND auth_user_id=p_auth_user_id;
 IF v_role IS DISTINCT FROM 'family_owner' OR v_status IS DISTINCT FROM 'active' THEN
   RAISE EXCEPTION 'workspace_denied';
 END IF;
 SELECT id INTO v_release_id FROM public.catalog_releases WHERE school_year=p_school_year
 ORDER BY revision DESC LIMIT 1;
 IF v_release_id IS NULL THEN RAISE EXCEPTION 'catalog_missing'; END IF;
 INSERT INTO public.workspace_year_plans(workspace_id,school_year,catalog_release_id,plan_kind,state)
 VALUES(p_workspace_id,p_school_year,v_release_id,'demo','draft')
 ON CONFLICT(workspace_id,school_year,plan_kind) DO NOTHING;
 SELECT id,catalog_release_id INTO v_year_plan_id,v_release_id
 FROM public.workspace_year_plans
 WHERE workspace_id=p_workspace_id AND school_year=p_school_year AND plan_kind='demo';
 IF v_year_plan_id IS NULL THEN RAISE EXCEPTION 'year_missing'; END IF;

 IF p_action='import' THEN
   IF jsonb_typeof(p_import) <> 'array' OR jsonb_array_length(p_import)>250 THEN
     RAISE EXCEPTION 'import_invalid';
   END IF;
   FOR v_item IN SELECT value FROM jsonb_array_elements(p_import) LOOP
     IF jsonb_typeof(v_item) <> 'object' OR
       jsonb_typeof(v_item->'courseId') <> 'string' THEN
       RAISE EXCEPTION 'import_invalid';
     END IF;
     p_course_id := v_item->>'courseId';
     SELECT p.plan_type,e.source_edition_id INTO v_type,v_edition_id
     FROM public.catalog_plans p JOIN public.catalog_editions e
     ON p.release_id=e.release_id AND p.source_plan_id=e.source_plan_id
     WHERE p.release_id=v_release_id AND p.source_plan_id=p_course_id;
     IF v_edition_id IS NULL THEN RAISE EXCEPTION 'unknown_course'; END IF;
     INSERT INTO public.plan_course_choices
       (workspace_id,year_plan_id,catalog_release_id,source_plan_id,stage,display_order)
     VALUES(p_workspace_id,v_year_plan_id,v_release_id,p_course_id,'idea',0)
     ON CONFLICT (year_plan_id,source_plan_id) DO NOTHING
     RETURNING id INTO v_choice_id;
     IF v_choice_id IS NOT NULL THEN
       INSERT INTO public.plan_course_topics
         (course_choice_id,catalog_release_id,topic_source_edition_id,included,topic_order)
       SELECT v_choice_id,v_release_id,t.child_source_edition_id,true,
              COALESCE(t.display_order,0)
       FROM public.catalog_edition_topics t
       WHERE v_type='Combined Course' AND t.release_id=v_release_id
         AND t.parent_source_edition_id=v_edition_id
       UNION ALL
       SELECT v_choice_id,v_release_id,v_edition_id,true,0
       WHERE v_type <> 'Combined Course';
       -- Legacy Think Tank exclusions refer to the topic's PLAN ID.
       IF v_item ? 'excludedTopicIds' THEN
         IF jsonb_typeof(v_item->'excludedTopicIds') <> 'array' OR
            jsonb_array_length(v_item->'excludedTopicIds') > 60 THEN
           RAISE EXCEPTION 'import_topics_invalid';
         END IF;
         FOR v_exclusion IN SELECT value FROM jsonb_array_elements(v_item->'excludedTopicIds') LOOP
           IF jsonb_typeof(v_exclusion) <> 'string' THEN RAISE EXCEPTION 'import_topics_invalid'; END IF;
           UPDATE public.plan_course_topics ct SET included=false
           FROM public.catalog_editions te
           WHERE ct.course_choice_id=v_choice_id AND ct.catalog_release_id=v_release_id
           AND te.release_id=v_release_id
           AND ct.topic_source_edition_id=te.source_edition_id
           AND te.source_plan_id=v_exclusion #>> '{}';
           -- Fail if an excluded ID wasn't an actual child in this course.
           IF NOT FOUND THEN RAISE EXCEPTION 'invalid_topic_exclusion'; END IF;
         END LOOP;
       END IF;
     END IF;
     v_choice_id := NULL;
   END LOOP;

 ELSIF p_action <> 'load' THEN
   IF p_course_id IS NULL THEN RAISE EXCEPTION 'course_required'; END IF;
   SELECT p.plan_type,e.source_edition_id INTO v_type,v_edition_id
   FROM public.catalog_plans p JOIN public.catalog_editions e
    ON e.release_id=p.release_id AND e.source_plan_id=p.source_plan_id
   WHERE p.release_id=v_release_id AND p.source_plan_id=p_course_id;
   IF v_edition_id IS NULL THEN RAISE EXCEPTION 'unknown_course'; END IF;

   IF p_action='set_choice' THEN
     IF p_stage NOT IN ('idea','planned') THEN RAISE EXCEPTION 'invalid_stage'; END IF;
     INSERT INTO public.plan_course_choices
        (workspace_id,year_plan_id,catalog_release_id,source_plan_id,stage,display_order)
     VALUES(p_workspace_id,v_year_plan_id,v_release_id,p_course_id,p_stage,0)
     ON CONFLICT (year_plan_id,source_plan_id) DO UPDATE SET
       stage=CASE WHEN EXCLUDED.stage='planned' THEN 'planned'
                  ELSE public.plan_course_choices.stage END
     RETURNING id INTO v_choice_id;
     INSERT INTO public.plan_course_topics
       (course_choice_id,catalog_release_id,topic_source_edition_id,included,topic_order)
     SELECT v_choice_id,v_release_id,t.child_source_edition_id,true,COALESCE(t.display_order,0)
       FROM public.catalog_edition_topics t
       WHERE v_type='Combined Course' AND t.release_id=v_release_id
         AND t.parent_source_edition_id=v_edition_id
     UNION ALL SELECT v_choice_id,v_release_id,v_edition_id,true,0
       WHERE v_type<>'Combined Course'
     ON CONFLICT(course_choice_id,topic_source_edition_id) DO NOTHING;
   ELSE
     SELECT id INTO v_choice_id FROM public.plan_course_choices
       WHERE year_plan_id=v_year_plan_id AND source_plan_id=p_course_id;
     IF v_choice_id IS NULL THEN RAISE EXCEPTION 'choice_missing'; END IF;
     IF p_action='remove_choice' THEN
       DELETE FROM public.plan_course_choices WHERE id=v_choice_id;
     ELSIF p_action='set_stage' THEN
       IF p_stage NOT IN ('idea','planned') THEN RAISE EXCEPTION 'invalid_stage'; END IF;
       UPDATE public.plan_course_choices SET stage=p_stage WHERE id=v_choice_id;
     ELSIF p_action='set_topic' OR p_action='set_topic_student' THEN
       -- UI identifies topics by source PLAN ID; store the linked
       -- catalog edition ID as the downstream operational unit.
       SELECT t.topic_source_edition_id INTO v_topic_edition_id
       FROM public.plan_course_topics t JOIN public.catalog_editions e
         ON e.release_id=t.catalog_release_id
          AND e.source_edition_id=t.topic_source_edition_id
       WHERE t.course_choice_id=v_choice_id AND e.source_plan_id=p_topic_id;
       IF v_topic_edition_id IS NULL THEN RAISE EXCEPTION 'topic_not_in_course'; END IF;
       IF p_action='set_topic' THEN
         IF p_include IS NULL THEN RAISE EXCEPTION 'invalid_inclusion'; END IF;
         UPDATE public.plan_course_topics SET included=p_include
           WHERE course_choice_id=v_choice_id
           AND topic_source_edition_id=v_topic_edition_id;
       END IF;
     END IF;

     IF p_action IN ('set_course_student','set_topic_student') THEN
       IF p_assign IS NULL OR p_student_id IS NULL OR NOT EXISTS
         (SELECT 1 FROM public.student_year_placements sp
          JOIN public.students s ON s.id=sp.student_id AND s.workspace_id=sp.workspace_id
          WHERE sp.student_id=p_student_id AND sp.year_plan_id=v_year_plan_id
           AND sp.workspace_id=p_workspace_id AND sp.enrollment_status='active'
           AND s.archived_at IS NULL) THEN
           RAISE EXCEPTION 'invalid_student';
       END IF;
       IF p_action='set_course_student' THEN
         IF p_assign THEN
           INSERT INTO public.plan_course_students(course_choice_id,workspace_id,student_id)
           VALUES(v_choice_id,p_workspace_id,p_student_id) ON CONFLICT DO NOTHING;
           UPDATE public.plan_course_choices SET stage='planned' WHERE id=v_choice_id;
         ELSE
           DELETE FROM public.plan_course_students
           WHERE course_choice_id=v_choice_id AND student_id=p_student_id;
         END IF;
         -- A one-click group action resets individual exceptions for that
         -- student; it always applies to every included topic.
         DELETE FROM public.plan_topic_student_overrides
         WHERE course_choice_id=v_choice_id AND student_id=p_student_id;
       ELSE
         INSERT INTO public.plan_topic_student_overrides
           (course_choice_id,catalog_release_id,topic_source_edition_id,workspace_id,student_id,assigned)
         VALUES(v_choice_id,v_release_id,v_topic_edition_id,p_workspace_id,p_student_id,p_assign)
         ON CONFLICT(course_choice_id,topic_source_edition_id,student_id)
         DO UPDATE SET assigned=EXCLUDED.assigned;
         IF p_assign THEN UPDATE public.plan_course_choices
           SET stage='planned' WHERE id=v_choice_id; END IF;
       END IF;
     END IF;
     -- Removing the final student from one topic returns THAT topic to
     -- Think Tank, preserving the origin of an existing course-level idea.
     -- A whole-course removal returns its unassigned topics to Think Tank.
     IF p_action='set_topic_student' AND p_assign=false
        AND NOT public.demo_plan_topic_has_students(v_choice_id,v_topic_edition_id)
     THEN
       UPDATE public.plan_course_topics t SET idea_choice=
         CASE WHEN t.idea_choice='on' THEN 'on'
              WHEN c.idea_all THEN 'inherit'
              ELSE 'on' END
       FROM public.plan_course_choices c
       WHERE c.id=v_choice_id AND t.course_choice_id=c.id
         AND t.topic_source_edition_id=v_topic_edition_id;
     ELSIF p_action='set_course_student' AND p_assign=false THEN
       UPDATE public.plan_course_choices SET idea_all=true WHERE id=v_choice_id;
     END IF;

     -- A student removed from one selected topic must affect only this
     -- saved parent. Demote the parent when there is no longer ANY positive
     -- effective student-topic assignment across its included topics.
     IF (p_action IN ('set_course_student','set_topic_student') AND p_assign=false)
        OR (p_action='set_topic' AND p_include=false) THEN
       PERFORM public.demo_plan_demote_if_unassigned(v_choice_id);
     END IF;
   END IF;
 END IF;

 -- Excluding the final planned topic may leave a saved parent with no idea
 -- and no effective student anywhere. It is now a true blank slate.
 if p_action in ('set_topic','set_topic_student','set_course_student')
    and v_choice_id is not null then
   perform public.demo_plan_prune_empty_choice(v_choice_id);
 end if;

 SELECT COALESCE(jsonb_agg(jsonb_build_object(
   'id',s.id::text,'displayName',s.display_name,'gradeLevel',sp.grade_level
 ) ORDER BY s.created_at),'[]'::jsonb) INTO v_students
 FROM public.students s JOIN public.student_year_placements sp
 ON sp.student_id=s.id AND sp.workspace_id=s.workspace_id
 WHERE s.workspace_id=p_workspace_id AND sp.year_plan_id=v_year_plan_id
   AND s.archived_at IS NULL AND sp.enrollment_status='active';

 SELECT COALESCE(jsonb_agg(jsonb_build_object(
   'courseId',coalesce(c.source_plan_id,'custom:'||c.custom_course_id::text),'stage',c.stage,'ideaAll',c.idea_all,
   'topics',COALESCE((SELECT jsonb_agg(jsonb_build_object(
      'topicId',te.source_plan_id,'topicEditionId',t.topic_source_edition_id,
      'included',t.included,'ideaChoice',t.idea_choice,'order',t.topic_order)
      ORDER BY t.topic_order,te.source_plan_id)
      FROM public.plan_course_topics t JOIN public.catalog_editions te
      ON te.release_id=t.catalog_release_id AND te.source_edition_id=t.topic_source_edition_id
      WHERE t.course_choice_id=c.id),'[]'::jsonb),
   'studentIds',COALESCE((SELECT jsonb_agg(s.student_id::text)
      FROM public.plan_course_students s WHERE s.course_choice_id=c.id),'[]'::jsonb),
   'overrides',COALESCE((SELECT jsonb_agg(jsonb_build_object(
     'topicId',te.source_plan_id,'studentId',o.student_id::text,'assigned',o.assigned))
     FROM public.plan_topic_student_overrides o
     JOIN public.catalog_editions te ON te.release_id=o.catalog_release_id
       AND te.source_edition_id=o.topic_source_edition_id
     WHERE o.course_choice_id=c.id),'[]'::jsonb)
 ) ORDER BY c.created_at,c.id),'[]'::jsonb) INTO v_courses
 FROM public.plan_course_choices c WHERE c.year_plan_id=v_year_plan_id;

 -- Optional member-defined shortcuts: changing a group never rewrites
 -- historical course-to-student relationships.
 SELECT coalesce(jsonb_agg(jsonb_build_object(
   'id',g.id::text,'name',g.name,'studentIds',coalesce((
     SELECT jsonb_agg(gm.student_id::text ORDER BY st.display_name)
       FROM public.workspace_student_group_members gm
       JOIN public.students st ON st.id=gm.student_id AND st.workspace_id=gm.workspace_id
       WHERE gm.group_id=g.id AND st.archived_at IS NULL),'[]'::jsonb))
   ORDER BY g.name),'[]'::jsonb)
 INTO v_groups FROM public.workspace_student_groups g WHERE g.workspace_id=p_workspace_id;

 SELECT coalesce(jsonb_agg(jsonb_build_object(
   'courseId',coalesce(ch.source_plan_id,'custom:'||ch.custom_course_id::text),'studentId',link.student_id::text,
   'priority',link.priority,'arrangement',link.arrangement)
   ORDER BY ch.source_plan_id,link.student_id),'[]'::jsonb)
 INTO v_preferences
 FROM public.plan_course_students link JOIN public.plan_course_choices ch
   ON ch.id=link.course_choice_id
 WHERE ch.workspace_id=p_workspace_id AND ch.year_plan_id=v_year_plan_id;

 RETURN jsonb_build_object('schoolYear',p_school_year,'planKind','demo',
   'students',v_students,'courses',v_courses,
   'customCourses',coalesce((select jsonb_agg(value - 'choice') from jsonb_array_elements(public.demo_plan_custom_course(p_auth_user_id,p_member_id,p_workspace_id,p_school_year,'load')->'customCourses') where value->'choice' <> 'null'::jsonb),'[]'::jsonb),
   'studentGroups',v_groups,'studentPreferences',v_preferences);
END;
$function$;

CREATE OR REPLACE FUNCTION public.demo_plan_arrangements(p_auth_user_id uuid, p_member_id text, p_workspace_id uuid, p_school_year text, p_action text, p_course_id text DEFAULT NULL::text, p_student_id uuid DEFAULT NULL::uuid, p_topic_id text DEFAULT NULL::text, p_arrangement text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 v_year uuid;
 v_release uuid;
 v_choice uuid;
 v_topic_edition text;
 v_count integer;
 v_result jsonb;
begin
 if current_user <> 'service_role' or p_auth_user_id is null
    or p_workspace_id is null or p_member_id !~ '^[0-9a-f]{24}$'
    or p_school_year <> '2027-28'
    or p_action not in ('load','set')
 then raise exception 'request_invalid'; end if;

 if not exists (
   select 1 from public.member_identity_links l
    where l.auth_user_id=p_auth_user_id and l.memberstack_member_id=p_member_id
 ) or not exists (
   select 1 from public.workspace_memberships m
    where m.auth_user_id=p_auth_user_id and m.workspace_id=p_workspace_id
      and m.role='family_owner' and m.status='active'
 ) then raise exception 'workspace_access_denied'; end if;

 select y.id,y.catalog_release_id into v_year,v_release
 from public.workspace_year_plans y
 where y.workspace_id=p_workspace_id and y.school_year=p_school_year
   and y.plan_kind='demo';
 if v_year is null then raise exception 'year_plan_missing'; end if;

 if p_action='set' then
   if p_course_id is null or p_student_id is null
      or (p_arrangement is not null and p_arrangement not in
          ('Combined','Separate','Later'))
   then raise exception 'invalid_arrangement'; end if;

   select c.id into v_choice from public.plan_course_choices c
   where c.workspace_id=p_workspace_id and c.year_plan_id=v_year
     and c.catalog_release_id=v_release and coalesce(c.source_plan_id,'custom:'||c.custom_course_id::text)=p_course_id;
   if v_choice is null then raise exception 'course_not_saved'; end if;

   select count(*) into v_count
   from public.students s join public.student_year_placements sp
     on sp.student_id=s.id and sp.workspace_id=s.workspace_id
   where s.id=p_student_id and s.workspace_id=p_workspace_id
     and sp.year_plan_id=v_year and sp.enrollment_status='active'
     and s.archived_at is null;
   if v_count <> 1 then raise exception 'student_not_active'; end if;

   if p_topic_id is not null then
     select count(*),min(ct.topic_source_edition_id)
       into v_count,v_topic_edition
     from public.plan_course_topics ct
     join public.catalog_editions e
       on e.release_id=ct.catalog_release_id
      and e.source_edition_id=ct.topic_source_edition_id
     where ct.course_choice_id=v_choice
       and ct.catalog_release_id=v_release
       and e.source_plan_id=p_topic_id and ct.included;
     if v_count <> 1 then raise exception 'topic_not_included_in_parent'; end if;
   end if;

   delete from public.plan_assignment_arrangements pp
   where pp.course_choice_id=v_choice and pp.workspace_id=p_workspace_id
     and pp.student_id=p_student_id
     and pp.topic_source_edition_id is not distinct from v_topic_edition;

   if p_arrangement is not null then
     insert into public.plan_assignment_arrangements
       (workspace_id,course_choice_id,student_id,topic_source_edition_id,arrangement)
     values (p_workspace_id,v_choice,p_student_id,v_topic_edition,p_arrangement);
   end if;
 end if;

 select coalesce(jsonb_agg(jsonb_build_object(
   'courseId',coalesce(c.source_plan_id,'custom:'||c.custom_course_id::text),
   'studentId',pp.student_id::text,
   'topicId',e.source_plan_id,
   'arrangement',pp.arrangement
 ) order by c.source_plan_id,pp.student_id,e.source_plan_id nulls first),'[]'::jsonb)
 into v_result
 from public.plan_assignment_arrangements pp
 join public.plan_course_choices c on c.id=pp.course_choice_id
 left join public.catalog_editions e on e.release_id=c.catalog_release_id
   and e.source_edition_id=pp.topic_source_edition_id
 where c.workspace_id=p_workspace_id and c.year_plan_id=v_year;
 return v_result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.demo_plan_manage(p_auth_user_id uuid, p_member_id text, p_workspace_id uuid, p_school_year text, p_action text, p_course_id text DEFAULT NULL::text, p_student_ids uuid[] DEFAULT NULL::uuid[], p_student_id uuid DEFAULT NULL::uuid, p_assign boolean DEFAULT NULL::boolean, p_priority text DEFAULT NULL::text, p_arrangement text DEFAULT NULL::text, p_group_id uuid DEFAULT NULL::uuid, p_group_name text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
 v_year uuid;
 v_choice uuid;
 v_release uuid;
 v_group uuid;
 v_count integer;
 v_requested integer;
 v_snapshot jsonb;
 v_groups jsonb;
 v_preferences jsonb;
BEGIN
 IF current_user <> 'service_role' OR p_auth_user_id IS NULL OR p_workspace_id IS NULL
 OR p_member_id !~ '^[0-9a-f]{24}$' OR p_school_year <> '2027-28'
 OR p_action NOT IN ('load','batch_assign','set_preference','upsert_group','delete_group')
 THEN RAISE EXCEPTION 'request_invalid'; END IF;
 IF NOT EXISTS (
  SELECT 1 FROM public.member_identity_links l
   WHERE l.auth_user_id=p_auth_user_id AND l.memberstack_member_id=p_member_id
 ) OR NOT EXISTS (
  SELECT 1 FROM public.workspace_memberships m
   WHERE m.auth_user_id=p_auth_user_id AND m.workspace_id=p_workspace_id
   AND m.role='family_owner' AND m.status='active'
 ) THEN RAISE EXCEPTION 'workspace_access_denied'; END IF;

 SELECT id,catalog_release_id INTO v_year,v_release FROM public.workspace_year_plans
 WHERE workspace_id=p_workspace_id AND school_year=p_school_year AND plan_kind='demo';
 IF v_year IS NULL THEN RAISE EXCEPTION 'year_plan_missing'; END IF;

 IF p_action IN ('batch_assign','set_preference') THEN
  SELECT id INTO v_choice FROM public.plan_course_choices
    WHERE year_plan_id=v_year AND workspace_id=p_workspace_id
      AND catalog_release_id=v_release AND source_plan_id=p_course_id;
  IF v_choice IS NULL THEN RAISE EXCEPTION 'course_not_saved'; END IF;
 END IF;

 IF p_action='batch_assign' THEN
  IF p_assign IS NULL OR p_student_ids IS NULL OR
    coalesce(array_length(p_student_ids,1),0)=0 OR
    coalesce(array_length(p_student_ids,1),0)>30 THEN
    RAISE EXCEPTION 'invalid_assignment'; END IF;
  SELECT count(DISTINCT z.id) INTO v_requested FROM unnest(p_student_ids) z(id);
  SELECT count(DISTINCT s.id) INTO v_count
   FROM public.students s JOIN public.student_year_placements sp
    ON sp.student_id=s.id AND sp.workspace_id=s.workspace_id
   WHERE s.id=ANY(p_student_ids) AND s.workspace_id=p_workspace_id
    AND sp.year_plan_id=v_year AND sp.enrollment_status='active' AND s.archived_at IS NULL;
  IF v_count IS DISTINCT FROM v_requested OR v_requested<1 THEN
    RAISE EXCEPTION 'invalid_students'; END IF;
  IF p_assign THEN
    INSERT INTO public.plan_course_students(course_choice_id,workspace_id,student_id)
      SELECT v_choice,p_workspace_id,distinct_ids.id
      FROM (SELECT DISTINCT unnest(p_student_ids) AS id) distinct_ids
      ON CONFLICT(course_choice_id,student_id) DO NOTHING;
    UPDATE public.plan_course_choices SET stage='planned' WHERE id=v_choice;
  ELSE
    DELETE FROM public.plan_course_students
    WHERE course_choice_id=v_choice AND student_id=ANY(p_student_ids);
  END IF;
  -- A group click is a fresh command to apply all *included* topics.
  DELETE FROM public.plan_topic_student_overrides
   WHERE course_choice_id=v_choice AND student_id=ANY(p_student_ids);
  -- This operation may remove several students at once. Reconcile only
  -- the selected course; any shared edition in another course is untouched.
  IF NOT p_assign THEN
    UPDATE public.plan_course_choices SET idea_all=true WHERE id=v_choice;
    PERFORM public.demo_plan_demote_if_unassigned(v_choice);
  END IF;

 ELSIF p_action='set_preference' THEN
  IF p_student_id IS NULL OR
     (p_priority IS NOT NULL AND p_priority NOT IN ('Core','High Interest','Additional')) OR
     p_arrangement NOT IN ('Combined','Separate','Both','Later')
  THEN RAISE EXCEPTION 'invalid_preference'; END IF;
  UPDATE public.plan_course_students SET
    priority=p_priority, arrangement=p_arrangement
    WHERE course_choice_id=v_choice AND workspace_id=p_workspace_id
      AND student_id=p_student_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'student_not_assigned'; END IF;

 ELSIF p_action='upsert_group' THEN
  IF p_group_name IS NULL OR char_length(btrim(p_group_name)) NOT BETWEEN 1 AND 50
      OR p_group_name ~ '[[:cntrl:]]' OR coalesce(array_length(p_student_ids,1),0)>30
  THEN RAISE EXCEPTION 'invalid_group'; END IF;
  IF p_student_ids IS NOT NULL AND array_length(p_student_ids,1)>0 THEN
    SELECT count(DISTINCT z.id) INTO v_requested FROM unnest(p_student_ids) z(id);
    SELECT count(DISTINCT s.id) INTO v_count FROM public.students s
    WHERE s.id=ANY(p_student_ids) AND s.workspace_id=p_workspace_id AND s.archived_at IS NULL;
    IF v_count <> v_requested THEN RAISE EXCEPTION 'invalid_group_members'; END IF;
  END IF;
  IF p_group_id IS NULL THEN
    INSERT INTO public.workspace_student_groups(workspace_id,name)
    VALUES(p_workspace_id,btrim(p_group_name)) RETURNING id INTO v_group;
  ELSE
    UPDATE public.workspace_student_groups SET name=btrim(p_group_name)
     WHERE id=p_group_id AND workspace_id=p_workspace_id RETURNING id INTO v_group;
    IF v_group IS NULL THEN RAISE EXCEPTION 'group_not_found'; END IF;
    DELETE FROM public.workspace_student_group_members WHERE group_id=v_group
      AND workspace_id=p_workspace_id;
  END IF;
  IF p_student_ids IS NOT NULL THEN
    INSERT INTO public.workspace_student_group_members(group_id,workspace_id,student_id)
    SELECT v_group,p_workspace_id,ids.id
    FROM (SELECT DISTINCT unnest(p_student_ids) AS id) ids;
  END IF;

 ELSIF p_action='delete_group' THEN
  DELETE FROM public.workspace_student_groups
  WHERE workspace_id=p_workspace_id AND id=p_group_id;
 END IF;

 -- Existing normalized saved-plan data remains the sole source for choices
 -- and topic identities. Include preferences and reusable groups separately.
 v_snapshot := public.demo_plan_apply(p_auth_user_id,p_member_id,p_workspace_id,
  p_school_year,'load');
 SELECT coalesce(jsonb_agg(jsonb_build_object(
  'id',g.id::text,'name',g.name,'studentIds',coalesce((
   SELECT jsonb_agg(gm.student_id::text ORDER BY s.display_name)
   FROM public.workspace_student_group_members gm
   JOIN public.students s ON s.id=gm.student_id AND s.workspace_id=gm.workspace_id
   WHERE gm.group_id=g.id AND s.archived_at IS NULL),'[]'::jsonb))
  ORDER BY g.name),'[]'::jsonb)
 INTO v_groups
 FROM public.workspace_student_groups g WHERE g.workspace_id=p_workspace_id;

 SELECT coalesce(jsonb_agg(jsonb_build_object(
   'courseId',coalesce(c.source_plan_id,'custom:'||c.custom_course_id::text),'studentId',cs.student_id::text,
   'priority',cs.priority,'arrangement',cs.arrangement)
   ORDER BY c.source_plan_id,cs.student_id),'[]'::jsonb)
 INTO v_preferences
 FROM public.plan_course_students cs
 JOIN public.plan_course_choices c ON c.id=cs.course_choice_id
 WHERE c.workspace_id=p_workspace_id AND c.year_plan_id=v_year;

 RETURN v_snapshot || jsonb_build_object(
  'studentGroups',v_groups,'studentPreferences',v_preferences);
END;
$function$;

CREATE OR REPLACE FUNCTION public.demo_plan_priorities(p_auth_user_id uuid, p_member_id text, p_workspace_id uuid, p_school_year text, p_action text, p_course_id text DEFAULT NULL::text, p_student_id uuid DEFAULT NULL::uuid, p_topic_id text DEFAULT NULL::text, p_priority text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 v_year uuid;
 v_release uuid;
 v_choice uuid;
 v_topic_edition text;
 v_count integer;
 v_result jsonb;
begin
 if current_user <> 'service_role' or p_auth_user_id is null
    or p_workspace_id is null or p_member_id !~ '^[0-9a-f]{24}$'
    or p_school_year <> '2027-28'
    or p_action not in ('load','set')
 then raise exception 'request_invalid'; end if;

 if not exists (
   select 1 from public.member_identity_links l
    where l.auth_user_id=p_auth_user_id and l.memberstack_member_id=p_member_id
 ) or not exists (
   select 1 from public.workspace_memberships m
    where m.auth_user_id=p_auth_user_id and m.workspace_id=p_workspace_id
      and m.role='family_owner' and m.status='active'
 ) then raise exception 'workspace_access_denied'; end if;

 select y.id,y.catalog_release_id into v_year,v_release
 from public.workspace_year_plans y
 where y.workspace_id=p_workspace_id and y.school_year=p_school_year
   and y.plan_kind='demo';
 if v_year is null then raise exception 'year_plan_missing'; end if;

 if p_action='set' then
   if p_course_id is null or p_student_id is null
      or (p_priority is not null and p_priority not in
          ('Core','High Interest','Additional','Not set'))
      or (p_topic_id is null and p_priority='Not set')
   then raise exception 'invalid_priority'; end if;

   select c.id into v_choice from public.plan_course_choices c
   where c.workspace_id=p_workspace_id and c.year_plan_id=v_year
     and c.catalog_release_id=v_release and coalesce(c.source_plan_id,'custom:'||c.custom_course_id::text)=p_course_id;
   if v_choice is null then raise exception 'course_not_saved'; end if;

   select count(*) into v_count
   from public.students s join public.student_year_placements sp
     on sp.student_id=s.id and sp.workspace_id=s.workspace_id
   where s.id=p_student_id and s.workspace_id=p_workspace_id
     and sp.year_plan_id=v_year and sp.enrollment_status='active'
     and s.archived_at is null;
   if v_count <> 1 then raise exception 'student_not_active'; end if;

   if p_topic_id is not null then
     select count(*),min(ct.topic_source_edition_id)
       into v_count,v_topic_edition
     from public.plan_course_topics ct
     join public.catalog_editions e
       on e.release_id=ct.catalog_release_id
      and e.source_edition_id=ct.topic_source_edition_id
     where ct.course_choice_id=v_choice
       and ct.catalog_release_id=v_release
       and e.source_plan_id=p_topic_id and ct.included;
     if v_count <> 1 then raise exception 'topic_not_included_in_parent'; end if;
   end if;

   delete from public.plan_assignment_priorities pp
   where pp.course_choice_id=v_choice and pp.workspace_id=p_workspace_id
     and pp.student_id=p_student_id
     and pp.topic_source_edition_id is not distinct from v_topic_edition;

   if p_priority is not null then
     insert into public.plan_assignment_priorities
       (workspace_id,course_choice_id,student_id,topic_source_edition_id,priority)
     values (p_workspace_id,v_choice,p_student_id,v_topic_edition,p_priority);
   end if;
 end if;

 select coalesce(jsonb_agg(jsonb_build_object(
   'courseId',coalesce(c.source_plan_id,'custom:'||c.custom_course_id::text),
   'studentId',pp.student_id::text,
   'topicId',e.source_plan_id,
   'priority',pp.priority
 ) order by c.source_plan_id,pp.student_id,e.source_plan_id nulls first),'[]'::jsonb)
 into v_result
 from public.plan_assignment_priorities pp
 join public.plan_course_choices c on c.id=pp.course_choice_id
 left join public.catalog_editions e on e.release_id=c.catalog_release_id
   and e.source_edition_id=pp.topic_source_edition_id
 where c.workspace_id=p_workspace_id and c.year_plan_id=v_year;
 return v_result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.demo_plan_shared_arrangements(p_auth_user_id uuid, p_member_id text, p_workspace_id uuid, p_school_year text, p_action text, p_course_id text DEFAULT NULL::text, p_topic_id text DEFAULT NULL::text, p_arrangement text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 v_year uuid; v_release uuid; v_choice uuid; v_topic_edition text;
 v_count int; v_result jsonb;
begin
 if current_user <> 'service_role' or p_auth_user_id is null or p_workspace_id is null
   or p_member_id !~ '^[0-9a-f]{24}$' or p_school_year <> '2027-28'
   or p_action not in ('load','set')
 then raise exception 'request_invalid'; end if;
 if not exists (
  select 1 from public.member_identity_links l
   where l.auth_user_id=p_auth_user_id and l.memberstack_member_id=p_member_id
 ) or not exists (
  select 1 from public.workspace_memberships m
   where m.auth_user_id=p_auth_user_id and m.workspace_id=p_workspace_id
    and m.role='family_owner' and m.status='active'
 ) then raise exception 'workspace_access_denied'; end if;
 select y.id,y.catalog_release_id into v_year,v_release
 from public.workspace_year_plans y where y.workspace_id=p_workspace_id
  and y.school_year=p_school_year and y.plan_kind='demo';
 if v_year is null then raise exception 'year_plan_missing'; end if;

 if p_action='set' then
  if p_course_id is null or (p_arrangement is not null and
    p_arrangement not in ('Combined','Separate','Later'))
  then raise exception 'invalid_arrangement'; end if;
  select c.id into v_choice from public.plan_course_choices c
  where c.workspace_id=p_workspace_id and c.year_plan_id=v_year
   and c.catalog_release_id=v_release and coalesce(c.source_plan_id,'custom:'||c.custom_course_id::text)=p_course_id;
  if v_choice is null then raise exception 'course_not_saved'; end if;
  if p_topic_id is not null then
   select count(*),min(ct.topic_source_edition_id) into v_count,v_topic_edition
   from public.plan_course_topics ct
   join public.catalog_editions e
    on e.release_id=ct.catalog_release_id
    and e.source_edition_id=ct.topic_source_edition_id
   where ct.course_choice_id=v_choice and ct.catalog_release_id=v_release
    and e.source_plan_id=p_topic_id and ct.included;
   if v_count <> 1 then raise exception 'topic_not_included_in_parent'; end if;
  end if;
  delete from public.plan_shared_arrangements a
   where a.course_choice_id=v_choice and a.workspace_id=p_workspace_id
    and a.topic_source_edition_id is not distinct from v_topic_edition;
  if p_arrangement is not null then
   insert into public.plan_shared_arrangements
    (workspace_id,course_choice_id,topic_source_edition_id,arrangement)
   values (p_workspace_id,v_choice,v_topic_edition,p_arrangement);
  end if;
 end if;
 select coalesce(jsonb_agg(jsonb_build_object(
  'courseId',coalesce(c.source_plan_id,'custom:'||c.custom_course_id::text),'topicId',e.source_plan_id,
  'arrangement',a.arrangement
 ) order by c.source_plan_id,e.source_plan_id nulls first),'[]'::jsonb)
 into v_result from public.plan_shared_arrangements a
 join public.plan_course_choices c on c.id=a.course_choice_id
 left join public.catalog_editions e on e.release_id=c.catalog_release_id
  and e.source_edition_id=a.topic_source_edition_id
 where c.workspace_id=p_workspace_id and c.year_plan_id=v_year;
 return v_result;
end;$function$;

CREATE OR REPLACE FUNCTION public.demo_plan_shared_priorities(p_auth_user_id uuid, p_member_id text, p_workspace_id uuid, p_school_year text, p_action text, p_course_id text DEFAULT NULL::text, p_topic_id text DEFAULT NULL::text, p_priority text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_year uuid;
  v_release uuid;
  v_choice uuid;
  v_topic_edition text;
  v_count int;
  v_result jsonb;
begin
  if current_user <> 'service_role' or p_auth_user_id is null or p_workspace_id is null
     or p_member_id !~ '^[0-9a-f]{24}$'
     or p_school_year <> '2027-28'
     or p_action not in ('load','set')
  then raise exception 'request_invalid'; end if;
  if not exists (
    select 1 from public.member_identity_links l
    where l.auth_user_id=p_auth_user_id and l.memberstack_member_id=p_member_id
  ) or not exists (
    select 1 from public.workspace_memberships m
    where m.auth_user_id=p_auth_user_id and m.workspace_id=p_workspace_id
      and m.role='family_owner' and m.status='active'
  ) then raise exception 'workspace_access_denied'; end if;

  select y.id,y.catalog_release_id into v_year,v_release
    from public.workspace_year_plans y
   where y.workspace_id=p_workspace_id and y.school_year=p_school_year
     and y.plan_kind='demo';
  if v_year is null then raise exception 'year_plan_missing'; end if;

  if p_action='set' then
    if p_course_id is null
       or (p_priority is not null and p_priority not in
           ('Core','High Interest','Additional','Not set'))
       or (p_topic_id is null and p_priority='Not set')
    then raise exception 'invalid_priority'; end if;
    select c.id into v_choice from public.plan_course_choices c
      where c.workspace_id=p_workspace_id and c.year_plan_id=v_year
        and c.catalog_release_id=v_release and coalesce(c.source_plan_id,'custom:'||c.custom_course_id::text)=p_course_id;
    if v_choice is null then raise exception 'course_not_saved'; end if;
    if p_topic_id is not null then
      select count(*),min(ct.topic_source_edition_id)
        into v_count,v_topic_edition
      from public.plan_course_topics ct
      join public.catalog_editions e on e.release_id=ct.catalog_release_id
        and e.source_edition_id=ct.topic_source_edition_id
      where ct.course_choice_id=v_choice and ct.catalog_release_id=v_release
        and e.source_plan_id=p_topic_id and ct.included;
      if v_count <> 1 then raise exception 'topic_not_included_in_parent'; end if;
    end if;
    delete from public.plan_shared_priorities pp
      where pp.workspace_id=p_workspace_id and pp.course_choice_id=v_choice
        and pp.topic_source_edition_id is not distinct from v_topic_edition;
    if p_priority is not null then
      insert into public.plan_shared_priorities
        (workspace_id,course_choice_id,topic_source_edition_id,priority)
      values (p_workspace_id,v_choice,v_topic_edition,p_priority);
    end if;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'courseId',coalesce(c.source_plan_id,'custom:'||c.custom_course_id::text),
    'topicId',e.source_plan_id,
    'priority',pp.priority
  ) order by c.source_plan_id,e.source_plan_id nulls first),'[]'::jsonb)
  into v_result
  from public.plan_shared_priorities pp
  join public.plan_course_choices c on c.id=pp.course_choice_id
  left join public.catalog_editions e on e.release_id=c.catalog_release_id
      and e.source_edition_id=pp.topic_source_edition_id
  where c.workspace_id=p_workspace_id and c.year_plan_id=v_year;
  return v_result;
end;
$function$;
