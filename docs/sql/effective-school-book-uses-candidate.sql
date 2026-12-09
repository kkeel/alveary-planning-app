-- Review candidate: common confirmed school-resource projection. No UI or deployment.
-- Preserve existing catalog eligibility semantics and add private context-specific uses.
create function public.demo_effective_school_book_uses(p_year uuid,p_workspace uuid)
returns table(course_choice_id uuid,topic_id text,resource_id text,terms smallint[],source_kind text)
language sql stable security invoker set search_path=''
as $fn$
 with active_contexts as (
 select c.id as choice_id,c.catalog_release_id,c.source_plan_id,c.is_catalog_choice,
 ''::text as topic_key,e.source_edition_id as edition_id
 from public.plan_course_choices c
 left join public.catalog_editions e on e.release_id=c.catalog_release_id and e.source_plan_id=c.source_plan_id
 where c.year_plan_id=p_year and c.workspace_id=p_workspace and c.stage='planned'
 and exists(select 1 from public.plan_course_students s
 join public.student_year_placements y on y.student_id=s.student_id and y.year_plan_id=c.year_plan_id and y.workspace_id=c.workspace_id and y.enrollment_status='active'
 where s.course_choice_id=c.id and s.workspace_id=c.workspace_id)
 union
 select c.id,c.catalog_release_id,c.source_plan_id,c.is_catalog_choice,t.topic_source_plan_id,t.topic_source_edition_id
 from public.plan_course_choices c join public.plan_effective_student_topics t on t.course_choice_id=c.id and t.workspace_id=c.workspace_id and t.year_plan_id=c.year_plan_id and t.catalog_release_id=c.catalog_release_id
 where c.year_plan_id=p_year and c.workspace_id=p_workspace and c.stage='planned'
 ), private_active as (
 select distinct u.id,u.course_choice_id,u.topic_id,u.resource_id,u.terms,u.replaces_resource_id
 from public.plan_private_book_uses u join active_contexts x on x.choice_id=u.course_choice_id and x.topic_key=u.topic_id
 join public.plan_book_resources r on r.year_plan_id=u.year_plan_id and r.workspace_id=u.workspace_id and r.resource_id=u.resource_id
 left join public.plan_book_contexts d on d.course_choice_id=u.course_choice_id and d.workspace_id=u.workspace_id and d.topic_id=u.topic_id and d.resource_id=u.resource_id
 where u.year_plan_id=p_year and u.workspace_id=p_workspace
 and coalesce(d.decision,'') not in ('not_using','unreviewed')
 ), catalog_active as (
 select x.choice_id,x.topic_key,i.source_resource_id,
 array_remove(array[case when a.term_1_usage is not null and a.term_1_usage<>'' then 1::smallint end,
 case when a.term_2_usage is not null and a.term_2_usage<>'' then 2::smallint end,
 case when a.term_3_usage is not null and a.term_3_usage<>'' then 3::smallint end],null) as usage_terms
 from active_contexts x
 join public.catalog_resource_assignments a on a.release_id=x.catalog_release_id and a.source_edition_id=x.edition_id
 join public.catalog_resource_assignment_items i on i.release_id=a.release_id and i.source_assignment_id=a.source_assignment_id
 join public.plan_book_resources r on r.year_plan_id=p_year and r.workspace_id=p_workspace and r.resource_id=i.source_resource_id
 left join public.plan_book_contexts d on d.course_choice_id=x.choice_id and d.workspace_id=p_workspace and d.topic_id=x.topic_key and d.resource_id=r.resource_id
 where coalesce(d.decision,'') not in ('not_using','unreviewed')
 and (d.decision='include' or (not coalesce(a.optional,false) and not coalesce(a.choose_one,false)))
 and not exists(select 1 from private_active u where u.course_choice_id=x.choice_id and u.topic_id=x.topic_key and u.replaces_resource_id=i.source_resource_id)
 )
 select distinct choice_id,topic_key,source_resource_id,usage_terms,'catalog'::text from catalog_active
 union
 select course_choice_id,topic_id,resource_id,terms,case when replaces_resource_id is null then 'additional' else 'substitution' end from private_active;
$fn$;
revoke all on function public.demo_effective_school_book_uses(uuid,uuid) from public,anon,authenticated;
grant execute on function public.demo_effective_school_book_uses(uuid,uuid) to service_role;
create or replace function public.demo_book_preparation_eligible(p_year uuid,p_workspace uuid,p_resource text)
returns boolean language sql stable security invoker set search_path=''
as $fn$
 select exists(select 1 from public.demo_effective_school_book_uses(p_year,p_workspace) u where u.resource_id=p_resource);
$fn$;
