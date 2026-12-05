create temporary table book_fixture on commit drop as
select t.workspace_id,t.year_plan_id,t.parent_source_plan_id as course_id,t.topic_source_plan_id as topic_id,
 i.source_resource_id as resource_id,m.auth_user_id,l.memberstack_member_id as member_id
from public.plan_effective_student_topics t
join public.catalog_resource_assignments a on a.release_id=t.catalog_release_id and a.source_edition_id=t.topic_source_edition_id
join public.catalog_resource_assignment_items i using(release_id,source_assignment_id)
join public.workspace_year_plans y on y.id=t.year_plan_id and y.plan_kind='demo' and y.school_year='2027-28'
join public.workspace_memberships m on m.workspace_id=t.workspace_id and m.status='active' and m.role='family_owner'
join public.member_identity_links l on l.auth_user_id=m.auth_user_id
limit 1;
grant select on book_fixture to service_role;
set local role service_role;
do $test$
declare f record; result jsonb; denied boolean;
begin
 select * into f from book_fixture;
 if not found then raise exception 'fixture_missing'; end if;
 result:=public.demo_plan_book_decisions(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','set',f.course_id,f.topic_id,f.resource_id,'have');
 if not result->'resources' @> jsonb_build_array(jsonb_build_object('resourceId',f.resource_id,'status','have')) then raise exception 'save_failed'; end if;
 result:=public.demo_plan_book_decisions(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','load');
 if not result->'resources' @> jsonb_build_array(jsonb_build_object('resourceId',f.resource_id,'status','have')) then raise exception 'reload_failed'; end if;
 result:=public.demo_plan_book_decisions(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','set',f.course_id,f.topic_id,f.resource_id,'not_using');
 if not result->'contexts' @> jsonb_build_array(jsonb_build_object('courseId',f.course_id,'topicId',f.topic_id,'resourceId',f.resource_id,'decision','not_using')) then raise exception 'exclude_failed'; end if;
 denied:=false;
 begin
 perform public.demo_plan_book_decisions(f.auth_user_id,f.member_id,gen_random_uuid(),'2027-28','load');
 exception when raise_exception then denied:=sqlerrm='workspace_access_denied'; end;
 if not denied then raise exception 'workspace_check_failed'; end if;
 denied:=false;
 begin
 perform public.demo_plan_book_decisions(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','set',f.course_id,f.topic_id,'invalid_resource','have');
 exception when raise_exception then denied:=sqlerrm='resource_not_in_context'; end;
 if not denied then raise exception 'resource_check_failed'; end if;
 denied:=false;
 begin
 perform public.demo_plan_book_decisions(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','set',f.course_id,'invalid_topic',f.resource_id,'have');
 exception when raise_exception then denied:=sqlerrm='book_context_not_assigned'; end;
 if not denied then raise exception 'topic_check_failed'; end if;
end;$test$;
reset role;
select not has_table_privilege('anon','public.plan_book_resources','SELECT') and not has_table_privilege('authenticated','public.plan_book_contexts','SELECT') and not has_function_privilege('authenticated','public.demo_plan_book_decisions(uuid,text,uuid,text,text,text,text,text,text)','EXECUTE') as browser_access_denied;
rollback;
