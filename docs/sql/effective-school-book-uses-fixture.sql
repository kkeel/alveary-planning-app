-- Capture baseline before applying projection:
-- create temp table baseline_book_eligibility as select year_plan_id,resource_id,public.demo_book_preparation_eligible(year_plan_id,workspace_id,resource_id) as eligible from public.plan_book_resources;
-- Compare catalog eligibility before and after installing the projection, then test private usage.
do $test$
declare w uuid; y uuid; c uuid; rid text; lib text;
begin
 if exists(select 1 from public.plan_book_resources r where public.demo_book_preparation_eligible(r.year_plan_id,r.workspace_id,r.resource_id) is distinct from (select old.eligible from baseline_book_eligibility old where old.year_plan_id=r.year_plan_id and old.resource_id=r.resource_id)) then raise exception 'catalog eligibility regression'; end if;
 select pc.workspace_id,pc.year_plan_id,pc.id into w,y,c from public.plan_course_choices pc where not pc.is_catalog_choice and pc.stage='planned' and exists(select 1 from public.plan_course_students s join public.student_year_placements sp on sp.student_id=s.student_id and sp.workspace_id=pc.workspace_id and sp.year_plan_id=pc.year_plan_id and sp.enrollment_status='active' where s.course_choice_id=pc.id) limit 1;
 if c is null then raise exception 'no active custom course fixture'; end if;
 insert into public.workspace_custom_resources(workspace_id,title) values(w,'Effective test book') returning resource_id into rid;
 insert into public.workspace_custom_resources(workspace_id,title) values(w,'Library only test book') returning resource_id into lib;
 insert into public.plan_book_resources(year_plan_id,workspace_id,resource_id,status) values(y,w,rid,'need'),(y,w,lib,'need');
 insert into public.workspace_library_resources(workspace_id,resource_id) values(w,lib);
 insert into public.plan_private_book_uses(year_plan_id,workspace_id,course_choice_id,resource_id,terms) values(y,w,c,rid,array[2]::smallint[]);
 if not public.demo_book_preparation_eligible(y,w,rid) then raise exception 'additional book ineligible'; end if;
 if public.demo_book_preparation_eligible(y,w,lib) then raise exception 'library-only school eligibility'; end if;
 if not exists(select 1 from public.demo_effective_school_book_uses(y,w) u where u.resource_id=rid and u.terms=array[2]::smallint[]) then raise exception 'term lost'; end if;
 update public.plan_course_choices set stage='idea' where id=c;
 if public.demo_book_preparation_eligible(y,w,rid) then raise exception 'demoted course counted'; end if;
 update public.plan_course_choices set stage='planned' where id=c;
 if not public.demo_book_preparation_eligible(y,w,rid) then raise exception 'restored course not counted'; end if;
 delete from public.plan_private_book_uses where resource_id=rid;
 if public.demo_book_preparation_eligible(y,w,rid) then raise exception 'removed use counted'; end if;
 if not exists(select 1 from public.plan_book_resources where year_plan_id=y and resource_id=rid) then raise exception 'annual resource lost'; end if;
 if has_function_privilege('anon','public.demo_effective_school_book_uses(uuid,uuid)','EXECUTE') or has_function_privilege('authenticated','public.demo_effective_school_book_uses(uuid,uuid)','EXECUTE') then raise exception 'browser projection privilege'; end if;
end $test$;
select 'catalog parity, additional resource, term, library exclusion, demotion and restoration passed' as result;
