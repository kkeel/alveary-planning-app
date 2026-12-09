-- Authenticated snapshot extension, invoked only through the verified planning edge endpoint.
create function public.demo_private_book_financial_snapshot(
 p_auth_user_id uuid,p_member_id text,p_workspace_id uuid,p_school_year text
) returns jsonb language plpgsql stable security invoker set search_path=''
as $fn$
declare y uuid;
begin
 perform public.demo_plan_book_decisions(p_auth_user_id,p_member_id,p_workspace_id,p_school_year,'load');
 select id into y from public.workspace_year_plans where workspace_id=p_workspace_id and school_year=p_school_year and plan_kind='demo';
 return jsonb_build_object(
 'courseChoices',coalesce((select jsonb_agg(jsonb_build_object('courseId',coalesce(c.source_plan_id,'custom:'||c.custom_course_id::text),'courseChoiceId',c.id) order by c.id) from public.plan_course_choices c where c.year_plan_id=y and c.workspace_id=p_workspace_id),'[]'::jsonb),
 'purchaseLines',coalesce((select jsonb_agg(jsonb_build_object('resourceId',b.resource_id,'formatId',b.format_id,'purpose',b.purpose,'estimate',b.estimated_cents,'financial',b.financial_state,'term',b.first_term) order by b.resource_id,b.format_id) from public.demo_book_purchase_lines(y,p_workspace_id) b),'[]'::jsonb));
end $fn$;
revoke all on function public.demo_private_book_financial_snapshot(uuid,text,uuid,text) from public,anon,authenticated;
grant execute on function public.demo_private_book_financial_snapshot(uuid,text,uuid,text) to service_role;
