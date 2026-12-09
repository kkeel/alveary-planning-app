-- Atomic, retry-safe creation with at least one destination.
create function public.demo_create_connected_book(
 p_auth_user_id uuid,p_member_id text,p_workspace_id uuid,p_school_year text,
 p_request_id uuid,p_title text,p_author text,p_isbn text,p_notes text,
 p_course_choice_id uuid,p_topic_id text,p_terms smallint[],p_library boolean
) returns jsonb language plpgsql security invoker set search_path=''
as $fn$
declare y uuid; rid text; existing record;
begin
 perform public.demo_plan_private_books(p_auth_user_id,p_member_id,p_workspace_id,p_school_year,'load');
 if p_request_id is null or p_title is null or length(btrim(p_title)) not between 1 and 300
 or length(p_author)>300 or length(p_isbn)>80 or length(p_notes)>20000
 or p_library is null or (p_course_choice_id is null and not p_library)
 or (p_course_choice_id is null and p_topic_id is not null)
 then raise exception 'invalid_connected_book'; end if;
 select id into y from public.workspace_year_plans where workspace_id=p_workspace_id and school_year=p_school_year and plan_kind='demo';
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('book-plan:'||y::text,0));
 rid:='custom-'||p_request_id::text;
 insert into public.workspace_custom_resources(id,workspace_id,title,author,isbn,notes)
 values(p_request_id,p_workspace_id,btrim(p_title),p_author,p_isbn,p_notes) on conflict(id) do nothing;
 if not found then
   select * into existing from public.workspace_custom_resources where id=p_request_id and workspace_id=p_workspace_id;
   if not found then raise exception 'resource_not_found'; end if;
   if existing.title is distinct from btrim(p_title) or existing.author is distinct from p_author or existing.isbn is distinct from p_isbn or existing.notes is distinct from p_notes then raise exception 'creation_request_conflict'; end if;
 end if;
 if p_course_choice_id is not null then
   perform public.demo_plan_private_books(p_auth_user_id,p_member_id,p_workspace_id,p_school_year,'connect',rid,p_course_choice_id=>p_course_choice_id,p_topic_id=>p_topic_id,p_terms=>p_terms);
 end if;
 if p_library then
   perform public.demo_plan_private_books(p_auth_user_id,p_member_id,p_workspace_id,p_school_year,'library_add',rid);
 end if;
 return public.demo_plan_private_books(p_auth_user_id,p_member_id,p_workspace_id,p_school_year,'load');
end $fn$;
revoke all on function public.demo_create_connected_book(uuid,text,uuid,text,uuid,text,text,text,text,uuid,text,smallint[],boolean) from public,anon,authenticated;
grant execute on function public.demo_create_connected_book(uuid,text,uuid,text,uuid,text,text,text,text,uuid,text,smallint[],boolean) to service_role;
