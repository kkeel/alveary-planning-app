begin;
do $$
declare w uuid; y uuid; c uuid; bad uuid := gen_random_uuid(); rel text; r text; p text;
begin
select workspace_id,id into w,y from public.workspace_year_plans limit 1;
if y is null then raise exception 'No year plan available for rollback fixture'; end if;
insert into public.plan_custom_courses(workspace_id,year_plan_id,title,subject) values(w,y,'Synthetic rollback test','Math') returning id into c;
insert into public.plan_custom_course_schedules(custom_course_id,workspace_id,year_plan_id,sessions_per_week,minutes_per_session,lesson_period,teacher_attention) values(c,w,y,5,40,'*','⬔');
insert into public.plan_custom_course_schedules(custom_course_id,workspace_id,year_plan_id,teacher_attention) values(c,w,y,'☐');
begin insert into public.plan_custom_courses(workspace_id,year_plan_id,title,subject) values(bad,y,'Invalid workspace','Math'); raise exception 'Foreign workspace accepted'; exception when foreign_key_violation then null; end;
begin insert into public.plan_custom_course_schedules(custom_course_id,workspace_id,year_plan_id) values(c,w,bad); raise exception 'Foreign year accepted'; exception when foreign_key_violation then null; end;
begin insert into public.plan_custom_courses(workspace_id,year_plan_id,title,subject,grades) values(w,y,'Invalid grade','Math',array[13]); raise exception 'Invalid grade accepted'; exception when check_violation then null; end;
begin insert into public.plan_custom_course_schedules(custom_course_id,workspace_id,year_plan_id,minutes_per_session) values(c,w,y,-5); raise exception 'Invalid minutes accepted'; exception when check_violation then null; end;
begin insert into public.plan_custom_course_schedules(custom_course_id,workspace_id,year_plan_id,teacher_attention) values(c,w,y,'invalid'); raise exception 'Invalid symbol accepted'; exception when check_violation then null; end;
foreach rel in array array['public.plan_custom_courses','public.plan_custom_course_schedules'] loop
 if not (select relrowsecurity from pg_class where oid=rel::regclass) then raise exception 'RLS disabled'; end if;
 foreach r in array array['anon','authenticated'] loop
  foreach p in array array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'] loop
   if has_table_privilege(r,rel,p) then raise exception 'Unexpected privilege: % % %',r,rel,p; end if;
  end loop;
 end loop;
end loop;
delete from public.plan_custom_courses where id=c;
if exists(select 1 from public.plan_custom_course_schedules where custom_course_id=c) then raise exception 'Schedule cascade failed'; end if;
end $$;
select 'custom course rollback checks passed' as result;
rollback;
