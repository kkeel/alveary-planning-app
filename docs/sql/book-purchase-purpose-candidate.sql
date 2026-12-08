-- Review candidate: separate annual purchasing purpose from resource membership.
-- Paid lines remain in their original budget even after the last use disappears.
-- Unpaid lines are counted only while their corresponding purpose remains active.
create function public.demo_book_purchase_lines(p_year uuid,p_workspace uuid)
returns table(resource_id text,format_id uuid,purpose text,estimated_cents bigint,financial_state text,first_term smallint)
language sql stable security invoker set search_path=''
as $fn$
 with school_uses as (
 select u.resource_id,min(t.term) as first_term
 from public.demo_effective_school_book_uses(p_year,p_workspace) u
 left join lateral unnest(u.terms) t(term) on true group by u.resource_id
 )
 select f.resource_id,f.format_id,f.purchase_purpose,
 case when f.unit_price_cents is null then null else f.unit_price_cents::bigint*coalesce(f.quantity,1) end,
 case when f.paid then 'spent' when task.progress='in-cart' then 'cart' else 'remaining' end,
 case when f.purchase_purpose='school' then s.first_term else null end
 from public.plan_book_formats f
 join public.plan_book_resources r on r.year_plan_id=f.year_plan_id and r.resource_id=f.resource_id and r.workspace_id=p_workspace
 left join school_uses s on s.resource_id=f.resource_id
 left join public.plan_book_preparation_tasks task on task.year_plan_id=f.year_plan_id and task.resource_id=f.resource_id and task.format_id=f.format_id and task.action='purchase'
 where f.year_plan_id=p_year
 and (task.action='purchase' or (f.method='purchase' and not exists(select 1 from public.plan_book_preparation_tasks t where t.year_plan_id=f.year_plan_id and t.resource_id=f.resource_id and t.format_id=f.format_id)))
 and (f.paid or (f.purchase_purpose='school' and s.resource_id is not null)
 or (f.purchase_purpose='library' and exists(select 1 from public.workspace_library_resources l where l.workspace_id=p_workspace and l.resource_id=f.resource_id)));
$fn$;
revoke all on function public.demo_book_purchase_lines(uuid,uuid) from public,anon,authenticated;
grant execute on function public.demo_book_purchase_lines(uuid,uuid) to service_role;

create function public.demo_set_book_purchase_purpose(
 p_auth_user_id uuid,p_member_id text,p_workspace_id uuid,p_school_year text,
 p_resource_id text,p_format_id uuid,p_purpose text
) returns void language plpgsql security invoker set search_path=''
as $fn$
declare y uuid; old_purpose text; is_paid boolean;
begin
 perform public.demo_plan_book_decisions(p_auth_user_id,p_member_id,p_workspace_id,p_school_year,'load');
 if p_purpose is null or p_purpose not in ('school','library') or p_resource_id is null or p_format_id is null then raise exception 'invalid_purchase_purpose'; end if;
 select id into y from public.workspace_year_plans where workspace_id=p_workspace_id and school_year=p_school_year and plan_kind='demo';
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('book-plan:'||y::text,0));
 select f.purchase_purpose,f.paid into old_purpose,is_paid from public.plan_book_formats f
 join public.plan_book_resources r on r.year_plan_id=f.year_plan_id and r.resource_id=f.resource_id and r.workspace_id=p_workspace_id
 where f.year_plan_id=y and f.resource_id=p_resource_id and f.format_id=p_format_id
 and (exists(select 1 from public.plan_book_preparation_tasks t where t.year_plan_id=y and t.resource_id=f.resource_id and t.format_id=f.format_id and t.action='purchase')
 or (f.method='purchase' and not exists(select 1 from public.plan_book_preparation_tasks t where t.year_plan_id=y and t.resource_id=f.resource_id and t.format_id=f.format_id))) for update of f;
 if not found then raise exception 'purchase_not_found'; end if;
 if old_purpose=p_purpose then return; end if;
 if is_paid then raise exception 'paid_purchase_purpose_locked'; end if;
 if p_purpose='school' and not public.demo_book_preparation_eligible(y,p_workspace_id,p_resource_id) then raise exception 'book_not_active'; end if;
 if p_purpose='library' and not exists(select 1 from public.workspace_library_resources where workspace_id=p_workspace_id and resource_id=p_resource_id) then raise exception 'book_not_in_library'; end if;
 update public.plan_book_formats set purchase_purpose=p_purpose where year_plan_id=y and resource_id=p_resource_id and format_id=p_format_id;
 update public.plan_book_preparation set revision=revision+1 where year_plan_id=y and resource_id=p_resource_id;
end $fn$;
revoke all on function public.demo_set_book_purchase_purpose(uuid,text,uuid,text,text,uuid,text) from public,anon,authenticated;
grant execute on function public.demo_set_book_purchase_purpose(uuid,text,uuid,text,text,uuid,text) to service_role;
