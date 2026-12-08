begin;
do $$
declare w uuid; a uuid; m text; y uuid; st uuid; c uuid; res jsonb; before_count int; schedule_id uuid; other_course uuid; other_schedule uuid;
begin
select yp.workspace_id,wm.auth_user_id,l.memberstack_member_id,yp.id,sp.student_id into w,a,m,y,st
from public.workspace_year_plans yp join public.workspace_memberships wm on wm.workspace_id=yp.workspace_id and wm.role='family_owner' and wm.status='active'
join public.member_identity_links l on l.auth_user_id=wm.auth_user_id
join public.student_year_placements sp on sp.year_plan_id=yp.id and sp.enrollment_status='active'
join public.students s on s.id=sp.student_id and s.workspace_id=sp.workspace_id and s.archived_at is null
where yp.plan_kind='demo' and yp.school_year='2027-28' limit 1;
if st is null then raise exception 'No authorized fixture'; end if;
execute 'set local role service_role';
select count(*) into before_count from public.plan_custom_courses where year_plan_id=y;
begin
perform public.demo_plan_custom_course(a,m,w,'2027-28','create',null,'{"title":"Invalid test","subject":"Math"}',array[gen_random_uuid()],true);
raise exception 'Invalid student accepted'; exception when raise_exception then if sqlerrm<>'invalid_students' then raise; end if; end;
if (select count(*) from public.plan_custom_courses where year_plan_id=y)<>before_count then raise exception 'Failed create left definition'; end if;
res:=public.demo_plan_custom_course(a,m,w,'2027-28','create',null,'{"title":"Synthetic API test","subject":"Math","grades":[11,10,11],"schedules":[{"weekly":5,"minutes":40,"period":"*","teacher":"⬔"}]}',array[st],true);
c:=(res->>'customCourseId')::uuid;
if not exists(select 1 from public.plan_course_choices where custom_course_id=c and stage='planned') then raise exception 'Not planned'; end if;
select id into schedule_id from public.plan_custom_course_schedules where custom_course_id=c;
res:=public.demo_plan_custom_course(a,m,w,'2027-28','edit',c,jsonb_build_object('title','Renamed test','subject','Math','schedules',jsonb_build_array(jsonb_build_object('id',schedule_id,'minutes',25),jsonb_build_object('weekly',2))));
if not exists(select 1 from public.plan_custom_course_schedules where id=schedule_id and custom_course_id=c and minutes_per_session=25) then raise exception 'Schedule identity lost'; end if;
res:=public.demo_plan_custom_course(a,m,w,'2027-28','create',null,'{"title":"Second synthetic course","subject":"Math","schedules":[{"minutes":15}]}');
other_course:=(res->>'customCourseId')::uuid;
select id into other_schedule from public.plan_custom_course_schedules where custom_course_id=other_course;
begin perform public.demo_plan_custom_course(a,m,w,'2027-28','edit',c,jsonb_build_object('title','Invalid edit','subject','Math','schedules',jsonb_build_array(jsonb_build_object('id',other_schedule,'minutes',10)))); raise exception 'Foreign schedule accepted'; exception when raise_exception then if sqlerrm<>'invalid_schedule_id' then raise; end if; end;
perform public.demo_plan_custom_course(a,m,w,'2027-28','edit',c,jsonb_build_object('title','Renamed test','subject','Math','schedules',jsonb_build_array(jsonb_build_object('id',schedule_id,'minutes',25))));
if (select count(*) from public.plan_custom_course_schedules where custom_course_id=c)<>1 then raise exception 'Removed schedule retained'; end if;
perform public.demo_plan_custom_course(a,m,w,'2027-28','delete',other_course);
if not exists(select 1 from public.plan_course_students cs join public.plan_course_choices ch on ch.id=cs.course_choice_id where ch.custom_course_id=c and cs.student_id=st) then raise exception 'Edit lost assignment'; end if;
begin perform public.demo_plan_custom_course(a,m,w,'2027-28','edit',c,'{"title":"Failed edit","subject":"Math","schedules":[{"minutes":-1}]}'); raise exception 'Invalid edit accepted'; exception when check_violation then null; end;
if not exists(select 1 from public.plan_custom_courses where id=c and title='Renamed test') or not exists(select 1 from public.plan_custom_course_schedules where custom_course_id=c and minutes_per_session=25) then raise exception 'Failed edit not atomic'; end if;
res:=public.demo_plan_custom_course(a,m,w,'2027-28','assign',c,null,array[st],false);
if not exists(select 1 from public.plan_course_choices where custom_course_id=c and stage='idea') then raise exception 'Not demoted'; end if;
perform public.demo_plan_custom_course(a,m,w,'2027-28','toggle_idea',c);
if exists(select 1 from public.plan_course_choices where custom_course_id=c) then raise exception 'Idea not removed'; end if;
perform public.demo_plan_custom_course(a,m,w,'2027-28','toggle_idea',c);
if not exists(select 1 from public.plan_course_choices where custom_course_id=c and stage='idea') then raise exception 'Idea not restored'; end if;
begin perform public.demo_plan_custom_course(a,m,gen_random_uuid(),'2027-28','load'); raise exception 'Foreign workspace accepted'; exception when raise_exception then if sqlerrm<>'workspace_access_denied' then raise; end if; end;
res:=public.demo_plan_custom_course(a,m,w,'2027-28','delete',c);
if exists(select 1 from public.plan_custom_courses where id=c) then raise exception 'Delete failed'; end if;
execute 'reset role';
if has_function_privilege('anon','public.demo_plan_custom_course(uuid,text,uuid,text,text,uuid,jsonb,uuid[],boolean)','execute') or has_function_privilege('authenticated','public.demo_plan_custom_course(uuid,text,uuid,text,text,uuid,jsonb,uuid[],boolean)','execute') then raise exception 'Browser grants'; end if;
end $$;
select 'custom course action checks passed' as result;
rollback;
