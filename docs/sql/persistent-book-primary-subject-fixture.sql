set local role service_role;
do $test$
declare a uuid;m text;w uuid;c uuid;topic text;orig text;req uuid:=gen_random_uuid();expected text;actual text;
begin
select wm.auth_user_id,l.memberstack_member_id,t.workspace_id,t.course_choice_id,t.topic_source_plan_id,i.source_resource_id into a,m,w,c,topic,orig from public.plan_effective_student_topics t join public.workspace_year_plans yp on yp.id=t.year_plan_id and yp.plan_kind='demo' and yp.school_year='2027-28' join public.workspace_memberships wm on wm.workspace_id=t.workspace_id and wm.role='family_owner' and wm.status='active' join public.member_identity_links l on l.auth_user_id=wm.auth_user_id join public.catalog_resource_assignments ca on ca.release_id=t.catalog_release_id and ca.source_edition_id=t.topic_source_edition_id join public.catalog_resource_assignment_items i using(release_id,source_assignment_id) where t.stage='planned' and public.demo_book_primary_subject(t.course_choice_id,t.workspace_id,t.topic_source_plan_id) is not null and not exists(select 1 from public.plan_private_book_uses u where u.course_choice_id=t.course_choice_id and u.topic_id=t.topic_source_plan_id and u.resource_id=i.source_resource_id and u.replaces_resource_id is not null) limit 1;
if c is null then raise exception 'fixture missing';end if;
expected:=public.demo_book_primary_subject(c,w,topic);
perform public.demo_create_book_substitution(a,m,w,'2027-28',req,'Color fixture '||req::text,null,null,null,'[]',c,topic,orig);
select primary_subject into actual from public.workspace_custom_resources where id=req;
if actual is distinct from expected then raise exception 'subject not saved';end if;
perform public.demo_plan_book_substitution(a,m,w,'2027-28',c,topic,orig,null);
if (select primary_subject from public.workspace_custom_resources where id=req) is distinct from expected then raise exception 'subject lost after undo';end if;
if not exists(select 1 from jsonb_array_elements(public.demo_plan_private_books(a,m,w,'2027-28','load')->'definitions') d where d->>'id'='custom-'||req::text and d->>'primarySubject'=expected) then raise exception 'snapshot missing subject';end if;
end $test$;
reset role;
select 'primary subject persistence passed' as result;