-- Explicitly authorized deletion of a workspace-owned custom book.
-- Restrict deletion to the development year; refuse if another year uses it.
create function public.demo_delete_custom_book(p_auth_user_id uuid,p_member_id text,p_workspace_id uuid,p_school_year text,p_resource_id text)
returns void language plpgsql security invoker set search_path='' as $fn$
declare y uuid;
begin
 perform public.demo_plan_private_books(p_auth_user_id,p_member_id,p_workspace_id,p_school_year,'load');
 if p_resource_id is null or p_resource_id !~ '^custom-[0-9a-f-]{36}$' then raise exception 'invalid_custom_book'; end if;
 select id into y from public.workspace_year_plans where workspace_id=p_workspace_id and school_year=p_school_year and plan_kind='demo';
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('book-plan:'||y::text,0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('private-book-identity:'||p_workspace_id::text,0));
 if not exists(select 1 from public.workspace_custom_resources where workspace_id=p_workspace_id and resource_id=p_resource_id) then return; end if;
 if exists(select 1 from public.plan_book_resources where workspace_id=p_workspace_id and resource_id=p_resource_id and year_plan_id<>y)
 or exists(select 1 from public.plan_private_book_uses where workspace_id=p_workspace_id and (resource_id=p_resource_id or replaces_resource_id=p_resource_id) and year_plan_id<>y)
 or exists(select 1 from public.plan_book_contexts d join public.plan_course_choices c on c.id=d.course_choice_id and c.workspace_id=d.workspace_id where d.workspace_id=p_workspace_id and d.resource_id=p_resource_id and c.year_plan_id<>y)
 then raise exception 'book_used_in_another_year'; end if;
 delete from public.plan_private_book_uses where workspace_id=p_workspace_id and year_plan_id=y and (resource_id=p_resource_id or replaces_resource_id=p_resource_id);
 delete from public.plan_book_contexts d using public.plan_course_choices c where d.course_choice_id=c.id and d.workspace_id=c.workspace_id and d.workspace_id=p_workspace_id and c.year_plan_id=y and d.resource_id=p_resource_id;
 delete from public.plan_book_formats where year_plan_id=y and resource_id=p_resource_id;
 delete from public.plan_book_resources where workspace_id=p_workspace_id and year_plan_id=y and resource_id=p_resource_id;
 delete from public.workspace_library_resources where workspace_id=p_workspace_id and resource_id=p_resource_id;
 delete from public.workspace_custom_resources where workspace_id=p_workspace_id and resource_id=p_resource_id;
end $fn$;
revoke all on function public.demo_delete_custom_book(uuid,text,uuid,text,text) from public,anon,authenticated;
grant execute on function public.demo_delete_custom_book(uuid,text,uuid,text,text) to service_role;
