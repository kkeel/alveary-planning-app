begin;
do $$
declare w uuid; y uuid; rel uuid; c uuid; choice uuid; cat text; edition text;
begin
select workspace_id,id,catalog_release_id into w,y,rel from public.workspace_year_plans limit 1;
if y is null then raise exception 'No year plan fixture'; end if;
select source_plan_id,source_edition_id into cat,edition from public.catalog_editions where release_id=rel limit 1;
if cat is null then raise exception 'No catalog fixture'; end if;
insert into public.plan_custom_courses(workspace_id,year_plan_id,title,subject) values(w,y,'Synthetic choice test','Math') returning id into c;
insert into public.plan_course_choices(workspace_id,year_plan_id,catalog_release_id,custom_course_id) values(w,y,rel,c) returning id into choice;
begin insert into public.plan_course_choices(workspace_id,year_plan_id,catalog_release_id) values(w,y,rel); raise exception 'Missing source accepted'; exception when check_violation then null; end;
begin insert into public.plan_course_choices(workspace_id,year_plan_id,catalog_release_id,source_plan_id,custom_course_id) values(w,y,rel,cat,c); raise exception 'Dual source accepted'; exception when check_violation then null; end;
begin insert into public.plan_course_choices(workspace_id,year_plan_id,catalog_release_id,custom_course_id) values(w,y,rel,c); raise exception 'Duplicate choice accepted'; exception when unique_violation then null; end;
begin insert into public.plan_course_choices(workspace_id,year_plan_id,catalog_release_id,custom_course_id) values(w,y,rel,gen_random_uuid()); raise exception 'Unknown definition accepted'; exception when foreign_key_violation then null; end;
begin insert into public.plan_course_topics(course_choice_id,catalog_release_id,topic_source_edition_id) values(choice,rel,edition); raise exception 'Catalog topic attached to custom course'; exception when foreign_key_violation then null; end;
if exists(select 1 from public.plan_effective_student_topics where course_choice_id=choice) then raise exception 'Custom leaked into catalog view'; end if;
delete from public.plan_course_choices where id=choice;
if not exists(select 1 from public.plan_custom_courses where id=c) then raise exception 'Definition deleted with choice'; end if;
end $$;
select 'choice identity rollback checks passed' as result;
rollback;
