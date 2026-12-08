begin;
do $$
declare w uuid; a uuid; m text; y uuid; st uuid; c uuid; res jsonb; before_plan jsonb; after_plan jsonb; key text;
begin
select yp.workspace_id,wm.auth_user_id,l.memberstack_member_id,yp.id,sp.student_id into w,a,m,y,st
from public.workspace_year_plans yp join public.workspace_memberships wm on wm.workspace_id=yp.workspace_id and wm.role='family_owner' and wm.status='active'
join public.member_identity_links l on l.auth_user_id=wm.auth_user_id
join public.student_year_placements sp on sp.year_plan_id=yp.id and sp.enrollment_status='active'
join public.students s on s.id=sp.student_id and s.workspace_id=sp.workspace_id and s.archived_at is null
where yp.plan_kind='demo' and yp.school_year='2027-28' limit 1;
if st is null then raise exception 'No fixture'; end if;
execute 'set local role service_role';
before_plan:=public.demo_plan_apply(a,m,w,'2027-28','load');
res:=public.demo_plan_custom_course(a,m,w,'2027-28','create',null,'{"title":"Synthetic snapshot test","subject":"Math"}',array[st],true);
c:=(res->>'customCourseId')::uuid; key:='custom:'||c::text;
after_plan:=public.demo_plan_apply(a,m,w,'2027-28','load');
if not exists(select 1 from jsonb_array_elements(after_plan->'courses') v where v->>'courseId'=key and v->>'stage'='planned') then raise exception 'Custom choice missing'; end if;
if not exists(select 1 from jsonb_array_elements(after_plan->'customCourses') v where v->>'id'=c::text) then raise exception 'Custom definition missing'; end if;
if (select jsonb_agg(v) from jsonb_array_elements(after_plan->'courses') v where v->>'courseId'<>key) is distinct from (select jsonb_agg(v) from jsonb_array_elements(before_plan->'courses') v) then raise exception 'Existing choices changed'; end if;
perform public.demo_plan_priorities(a,m,w,'2027-28','set',key,st,null,'Core');
perform public.demo_plan_arrangements(a,m,w,'2027-28','set',key,st,null,'Separate');
perform public.demo_plan_shared_priorities(a,m,w,'2027-28','set',key,null,'Additional');
perform public.demo_plan_shared_arrangements(a,m,w,'2027-28','set',key,null,'Combined');
if not exists(select 1 from jsonb_array_elements(public.demo_plan_priorities(a,m,w,'2027-28','load')) v where v->>'courseId'=key and v->>'priority'='Core') then raise exception 'Priority missing'; end if;
if not exists(select 1 from jsonb_array_elements(public.demo_plan_arrangements(a,m,w,'2027-28','load')) v where v->>'courseId'=key and v->>'arrangement'='Separate') then raise exception 'Arrangement missing'; end if;
if not exists(select 1 from jsonb_array_elements(public.demo_plan_shared_priorities(a,m,w,'2027-28','load')) v where v->>'courseId'=key and v->>'priority'='Additional') then raise exception 'Shared priority missing'; end if;
if not exists(select 1 from jsonb_array_elements(public.demo_plan_shared_arrangements(a,m,w,'2027-28','load')) v where v->>'courseId'=key and v->>'arrangement'='Combined') then raise exception 'Shared arrangement missing'; end if;
perform public.demo_plan_custom_course(a,m,w,'2027-28','delete',c);
after_plan:=public.demo_plan_apply(a,m,w,'2027-28','load');
if after_plan is distinct from before_plan then raise exception 'Snapshot did not restore'; end if;
execute 'reset role';
end $$;
select 'unified snapshot and preference checks passed' as result;
rollback;
