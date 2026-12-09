set local role service_role;
do $test$
declare a uuid;m text;w uuid;c uuid;topic text;orig text;req uuid:=gen_random_uuid();bad uuid:=gen_random_uuid();title text:='Fixture '||req::text;
begin
select wm.auth_user_id,l.memberstack_member_id,t.workspace_id,t.course_choice_id,t.topic_source_plan_id,i.source_resource_id into a,m,w,c,topic,orig
from public.plan_effective_student_topics t join public.workspace_year_plans yp on yp.id=t.year_plan_id and yp.plan_kind='demo' and yp.school_year='2027-28'
join public.workspace_memberships wm on wm.workspace_id=t.workspace_id and wm.role='family_owner' and wm.status='active'
join public.member_identity_links l on l.auth_user_id=wm.auth_user_id
join public.catalog_resource_assignments ca on ca.release_id=t.catalog_release_id and ca.source_edition_id=t.topic_source_edition_id
join public.catalog_resource_assignment_items i using(release_id,source_assignment_id)
where t.stage='planned' and not exists(select 1 from public.plan_private_book_uses u where u.course_choice_id=t.course_choice_id and u.topic_id=t.topic_source_plan_id and u.resource_id=i.source_resource_id and u.replaces_resource_id is not null) limit 1;
if c is null then raise exception 'fixture missing';end if;
perform public.demo_create_book_substitution(a,m,w,'2027-28',req,title,null,null,null,'[]',c,topic,orig);
perform public.demo_create_book_substitution(a,m,w,'2027-28',req,title,null,null,null,'[]',c,topic,orig);
if (select count(*) from public.plan_private_book_uses where course_choice_id=c and topic_id=topic and replaces_resource_id=orig and resource_id='custom-'||req::text)<>1 then raise exception 'retry failure';end if;
begin perform public.demo_create_book_substitution(a,m,w,'2027-28',bad,'Invalid fixture '||bad::text,null,null,null,'[]',c,topic,'invalid-original');raise exception 'unexpected success';exception when raise_exception then if sqlerrm<>'original_not_in_context' then raise;end if;end;
if exists(select 1 from public.workspace_custom_resources where id=bad) then raise exception 'orphan created';end if;
end $test$;
reset role;
do $test$ begin if has_function_privilege('anon','public.demo_create_book_substitution(uuid,text,uuid,text,uuid,text,text,text,text,jsonb,uuid,text,text)','EXECUTE') or has_function_privilege('authenticated','public.demo_create_book_substitution(uuid,text,uuid,text,uuid,text,text,text,text,jsonb,uuid,text,text)','EXECUTE') then raise exception 'browser grant';end if;end $test$;
select 'atomic substitution fixture passed' as result;