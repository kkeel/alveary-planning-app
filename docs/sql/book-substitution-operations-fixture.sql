-- Execute after storage, private operations and effective projection candidates.
set local role service_role;
do $test$
declare a uuid; m text; w uuid; y uuid; c uuid; topic text; orig text; rep text; s jsonb; baseline integer; after_count integer;
begin
 select wm.auth_user_id,l.memberstack_member_id,t.workspace_id,t.year_plan_id,t.course_choice_id,t.topic_source_plan_id,i.source_resource_id
 into a,m,w,y,c,topic,orig
 from public.plan_effective_student_topics t
 join public.workspace_year_plans yp on yp.id=t.year_plan_id and yp.plan_kind='demo' and yp.school_year='2027-28'
 join public.workspace_memberships wm on wm.workspace_id=t.workspace_id and wm.role='family_owner' and wm.status='active'
 join public.member_identity_links l on l.auth_user_id=wm.auth_user_id
 join public.catalog_resource_assignments ca on ca.release_id=t.catalog_release_id and ca.source_edition_id=t.topic_source_edition_id
 join public.catalog_resource_assignment_items i using(release_id,source_assignment_id)
 where t.stage='planned' limit 1;
 if c is null then raise exception 'no active topic fixture'; end if;
 insert into public.plan_book_resources(year_plan_id,workspace_id,resource_id,status) values(y,w,orig,'have') on conflict(year_plan_id,resource_id) do update set status='have';
 insert into public.plan_book_contexts(course_choice_id,workspace_id,topic_id,resource_id,decision) values(c,w,topic,orig,'include') on conflict(course_choice_id,topic_id,resource_id) do update set decision='include';
 select count(*) into baseline from public.demo_effective_school_book_uses(y,w) u where u.resource_id=orig and not(u.course_choice_id=c and u.topic_id=topic);
 s:=public.demo_plan_private_books(a,m,w,'2027-28','create',p_title=>'Rollback replacement book'); rep:=s->>'resourceId';
 perform public.demo_plan_book_substitution(a,m,w,'2027-28',c,topic,orig,rep);
 if exists(select 1 from public.demo_effective_school_book_uses(y,w) u where u.course_choice_id=c and u.topic_id=topic and u.resource_id=orig) then raise exception 'original still active'; end if;
 if not exists(select 1 from public.demo_effective_school_book_uses(y,w) u where u.course_choice_id=c and u.topic_id=topic and u.resource_id=rep and u.source_kind='substitution') then raise exception 'replacement absent'; end if;
 select count(*) into after_count from public.demo_effective_school_book_uses(y,w) u where u.resource_id=orig and not(u.course_choice_id=c and u.topic_id=topic);
 if baseline<>after_count then raise exception 'other contexts changed'; end if;
 if not exists(select 1 from public.plan_book_resources where year_plan_id=y and resource_id=orig and status='have') then raise exception 'original acquisition changed'; end if;
 perform public.demo_plan_book_substitution(a,m,w,'2027-28',c,topic,orig,rep);
 if (select count(*) from public.plan_private_book_uses where course_choice_id=c and topic_id=topic and replaces_resource_id=orig)<>1 then raise exception 'duplicate substitution'; end if;
 perform public.demo_plan_book_substitution(a,m,w,'2027-28',c,topic,orig,null);
 if not exists(select 1 from public.demo_effective_school_book_uses(y,w) u where u.course_choice_id=c and u.topic_id=topic and u.resource_id=orig) then raise exception 'undo failed'; end if;
 if public.demo_book_preparation_eligible(y,w,rep) then raise exception 'undone replacement still eligible'; end if;
 if not exists(select 1 from public.plan_book_resources where year_plan_id=y and resource_id=rep) then raise exception 'replacement annual record lost'; end if;
 begin
 perform public.demo_plan_book_substitution(a,m,w,'2027-28',c,topic,'not-a-published-resource',rep);
 raise exception 'invalid original accepted';
 exception when raise_exception then if sqlerrm<>'original_not_in_context' then raise; end if; end;
end $test$;
reset role;
do $test$ begin
 if has_function_privilege('anon','public.demo_plan_book_substitution(uuid,text,uuid,text,uuid,text,text,text)','EXECUTE') or has_function_privilege('authenticated','public.demo_plan_book_substitution(uuid,text,uuid,text,uuid,text,text,text)','EXECUTE') then raise exception 'browser grant'; end if;
end $test$;
select 'substitution, idempotent retry, original acquisition retention, undo, invalid original and grants passed' as result;
