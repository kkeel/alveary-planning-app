-- Review candidate. Use separate command until unified API routing is reviewed.
create function public.demo_plan_book_substitution(
 p_auth_user_id uuid,p_member_id text,p_workspace_id uuid,p_school_year text,
 p_course_choice_id uuid,p_topic_id text,p_original_id text,p_replacement_id text default null
) returns jsonb language plpgsql security invoker set search_path=''
as $fn$
declare y uuid; rel uuid; ed text; topic text:=coalesce(p_topic_id,''); inherited smallint[]; n integer;
begin
 if current_user<>'service_role' or p_auth_user_id is null or p_workspace_id is null
 or p_member_id is null or p_member_id !~ '^[0-9a-f]{24}$'
 or p_school_year is distinct from '2027-28' or p_original_id is null or p_course_choice_id is null
 then raise exception 'request_invalid'; end if;
 if not exists(select 1 from public.member_identity_links l where l.auth_user_id=p_auth_user_id and l.memberstack_member_id=p_member_id)
 or not exists(select 1 from public.workspace_memberships m where m.auth_user_id=p_auth_user_id and m.workspace_id=p_workspace_id and m.role='family_owner' and m.status='active')
 then raise exception 'workspace_access_denied'; end if;
 select id,catalog_release_id into y,rel from public.workspace_year_plans where workspace_id=p_workspace_id and school_year=p_school_year and plan_kind='demo';
 if y is null then raise exception 'year_plan_missing'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('book-plan:'||y::text,0));
 if not exists(select 1 from public.plan_course_choices c where c.id=p_course_choice_id and c.workspace_id=p_workspace_id and c.year_plan_id=y and c.is_catalog_choice and c.catalog_release_id=rel for update) then raise exception 'course_not_found'; end if;
 if p_replacement_id is null then
 delete from public.plan_private_book_uses u where u.year_plan_id=y and u.workspace_id=p_workspace_id and u.course_choice_id=p_course_choice_id and u.topic_id=topic and u.replaces_resource_id=p_original_id;
 else
 if p_replacement_id=p_original_id then raise exception 'same_resource'; end if;
 if not exists(select 1 from public.plan_course_choices where id=p_course_choice_id and stage='planned') then raise exception 'course_not_planned'; end if;
 if topic='' then
 select count(*),min(e.source_edition_id) into n,ed from public.plan_course_choices c join public.catalog_editions e on e.release_id=c.catalog_release_id and e.source_plan_id=c.source_plan_id
 where c.id=p_course_choice_id and exists(select 1 from public.plan_course_students s join public.student_year_placements sp on sp.student_id=s.student_id and sp.year_plan_id=y and sp.workspace_id=p_workspace_id and sp.enrollment_status='active' where s.course_choice_id=c.id and s.workspace_id=p_workspace_id);
 else
 select count(distinct t.topic_source_edition_id),min(t.topic_source_edition_id) into n,ed from public.plan_effective_student_topics t where t.course_choice_id=p_course_choice_id and t.workspace_id=p_workspace_id and t.year_plan_id=y and t.catalog_release_id=rel and t.topic_source_plan_id=topic;
 end if;
 if n<>1 then raise exception 'book_context_not_assigned'; end if;
 select count(*),array_remove(array[
 case when bool_or(nullif(a.term_1_usage,'') is not null) then 1::smallint end,
 case when bool_or(nullif(a.term_2_usage,'') is not null) then 2::smallint end,
 case when bool_or(nullif(a.term_3_usage,'') is not null) then 3::smallint end],null)
 into n,inherited from public.catalog_resource_assignments a join public.catalog_resource_assignment_items i using(release_id,source_assignment_id)
 where a.release_id=rel and a.source_edition_id=ed and i.source_resource_id=p_original_id;
 if n=0 then raise exception 'original_not_in_context'; end if;
 if not (exists(select 1 from public.workspace_custom_resources r where r.workspace_id=p_workspace_id and r.resource_id=p_replacement_id) or
 (p_replacement_id not like 'custom-%' and exists(select 1 from public.catalog_resources r where r.release_id=rel and r.source_resource_id=p_replacement_id))) then raise exception 'replacement_not_found'; end if;
 -- Prevent cycles and ambiguous replacement chains at a single context.
 if exists(select 1 from public.plan_private_book_uses u where u.course_choice_id=p_course_choice_id and u.topic_id=topic and u.replaces_resource_id is not null and (u.replaces_resource_id=p_replacement_id or u.resource_id=p_original_id)) then raise exception 'replacement_chain_not_supported'; end if;
 if exists(select 1 from public.plan_book_contexts d where d.course_choice_id=p_course_choice_id and d.topic_id=topic and d.resource_id=p_replacement_id and d.decision in ('not_using','unreviewed')) then raise exception 'replacement_has_conflicting_decision'; end if;
 insert into public.plan_book_resources(year_plan_id,workspace_id,resource_id,status) values(y,p_workspace_id,p_replacement_id,'use') on conflict(year_plan_id,resource_id) do nothing;
 insert into public.plan_private_book_uses(year_plan_id,workspace_id,course_choice_id,topic_id,resource_id,replaces_resource_id,terms)
 values(y,p_workspace_id,p_course_choice_id,topic,p_replacement_id,p_original_id,inherited)
 on conflict(course_choice_id,topic_id,replaces_resource_id) where replaces_resource_id is not null do update set resource_id=excluded.resource_id,terms=excluded.terms;
 end if;
 return public.demo_plan_private_books(p_auth_user_id,p_member_id,p_workspace_id,p_school_year,'load');
end $fn$;
revoke all on function public.demo_plan_book_substitution(uuid,text,uuid,text,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.demo_plan_book_substitution(uuid,text,uuid,text,uuid,text,text,text) to service_role;
