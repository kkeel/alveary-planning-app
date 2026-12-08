begin;
-- Execute with schema and helper review SQL in the same rollback transaction.
do $$
declare w uuid; y uuid; rel uuid; st uuid; c uuid; choice uuid; cat text; ed text; catalog_choice uuid;
begin
select sp.workspace_id,sp.year_plan_id,yp.catalog_release_id,sp.student_id into w,y,rel,st
from public.student_year_placements sp join public.workspace_year_plans yp on yp.id=sp.year_plan_id
join public.students s on s.id=sp.student_id and s.workspace_id=sp.workspace_id
where yp.plan_kind='demo' and yp.school_year='2027-28' and sp.enrollment_status='active' and s.archived_at is null limit 1;
if st is null then raise exception 'No active demo student fixture'; end if;
insert into public.plan_custom_courses(workspace_id,year_plan_id,title,subject) values(w,y,'Synthetic lifecycle test','Math') returning id into c;
insert into public.plan_course_choices(workspace_id,year_plan_id,catalog_release_id,custom_course_id,stage,idea_all) values(w,y,rel,c,'planned',true) returning id into choice;
insert into public.plan_course_students(course_choice_id,workspace_id,student_id) values(choice,w,st);
select e.source_plan_id,e.source_edition_id into cat,ed from public.catalog_editions e where e.release_id=rel and not exists(select 1 from public.plan_course_choices x where x.year_plan_id=y and x.source_plan_id=e.source_plan_id) limit 1;
if cat is null then raise exception 'No unused catalog fixture'; end if;
insert into public.plan_course_choices(workspace_id,year_plan_id,catalog_release_id,source_plan_id,stage,idea_all) values(w,y,rel,cat,'planned',true) returning id into catalog_choice;
insert into public.plan_course_topics(course_choice_id,catalog_release_id,topic_source_edition_id) values(catalog_choice,rel,ed);
insert into public.plan_course_students(course_choice_id,workspace_id,student_id) values(catalog_choice,w,st);
execute 'set local role service_role';
if not public.demo_plan_custom_choice_has_students(choice) then raise exception 'Missing custom assignment'; end if;
if public.demo_plan_custom_choice_has_students(catalog_choice) then raise exception 'Catalog treated as custom'; end if;
perform public.demo_plan_demote_if_unassigned(choice);
perform public.demo_plan_demote_if_unassigned(catalog_choice);
if (select count(*) from public.plan_course_choices where id in(choice,catalog_choice) and stage='planned')<>2 then raise exception 'Assigned choice demoted'; end if;
if public.demo_plan_prune_empty_choice(choice) or public.demo_plan_prune_empty_choice(catalog_choice) then raise exception 'Assigned choice pruned'; end if;
delete from public.plan_course_students where course_choice_id in(choice,catalog_choice);
perform public.demo_plan_demote_if_unassigned(choice);
perform public.demo_plan_demote_if_unassigned(catalog_choice);
if (select count(*) from public.plan_course_choices where id in(choice,catalog_choice) and stage='idea')<>2 then raise exception 'Last student removal did not demote'; end if;
if public.demo_plan_prune_empty_choice(choice) or public.demo_plan_prune_empty_choice(catalog_choice) then raise exception 'Think Tank idea pruned'; end if;
update public.plan_course_choices set idea_all=false where id in(choice,catalog_choice);
if not public.demo_plan_prune_empty_choice(choice) then raise exception 'Empty custom choice not pruned'; end if;
if not public.demo_plan_prune_empty_choice(catalog_choice) then raise exception 'Empty catalog choice not pruned'; end if;
if not exists(select 1 from public.plan_custom_courses where id=c) then raise exception 'Definition lost'; end if;
execute 'reset role';
end $$;
select 'custom and catalog lifecycle checks passed' as result;
rollback;
