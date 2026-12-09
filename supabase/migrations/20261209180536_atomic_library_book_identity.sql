-- Preserve old client compatibility and add an explicit collection status to the new entry flow.
create or replace function public.demo_book_identity_matches(a_title text,a_author text,a_isbn text,b_title text,b_author text,b_isbn text)
returns boolean language sql immutable security invoker set search_path='' as $$
 select (nullif(upper(regexp_replace(coalesce(a_isbn,''),'[^0-9Xx]','','g')),'') is not null
 and upper(regexp_replace(coalesce(a_isbn,''),'[^0-9Xx]','','g'))=upper(regexp_replace(coalesce(b_isbn,''),'[^0-9Xx]','','g')))
 or (nullif(lower(regexp_replace(coalesce(a_title,''),'[^[:alnum:]]','','g')),'') is not null
 and lower(regexp_replace(coalesce(a_title,''),'[^[:alnum:]]','','g'))=lower(regexp_replace(coalesce(b_title,''),'[^[:alnum:]]','','g'))
 and lower(regexp_replace(coalesce(a_author,''),'[^[:alnum:]]','','g'))=lower(regexp_replace(coalesce(b_author,''),'[^[:alnum:]]','','g'))
 and (nullif(regexp_replace(coalesce(a_isbn,''),'[^0-9Xx]','','g'),'') is null or nullif(regexp_replace(coalesce(b_isbn,''),'[^0-9Xx]','','g'),'') is null));
$$;
revoke all on function public.demo_book_identity_matches(text,text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.demo_book_identity_matches(text,text,text,text,text,text) to service_role;
-- Atomic, retry-safe creation with at least one destination.
create or replace function public.demo_create_connected_book(
 p_auth_user_id uuid,p_member_id text,p_workspace_id uuid,p_school_year text,
 p_request_id uuid,p_title text,p_author text,p_isbn text,p_notes text,
 p_course_choice_id uuid,p_topic_id text,p_terms smallint[],p_library boolean
) returns jsonb language plpgsql security invoker set search_path=''
as $fn$
declare y uuid; rel uuid; rid text; existing record;
begin
 perform public.demo_plan_private_books(p_auth_user_id,p_member_id,p_workspace_id,p_school_year,'load');
 if p_request_id is null or p_title is null or length(btrim(p_title)) not between 1 and 300
 or length(p_author)>300 or length(p_isbn)>80 or length(p_notes)>20000
 or p_library is null or (p_course_choice_id is null and not p_library)
 or (p_course_choice_id is null and p_topic_id is not null)
 then raise exception 'invalid_connected_book'; end if;
 select id,catalog_release_id into y,rel from public.workspace_year_plans where workspace_id=p_workspace_id and school_year=p_school_year and plan_kind='demo';
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('book-plan:'||y::text,0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('private-book-identity:'||p_workspace_id::text,0));
 rid:='custom-'||p_request_id::text;
 if not exists(select 1 from public.workspace_custom_resources where id=p_request_id and workspace_id=p_workspace_id) and (
 exists(select 1 from public.catalog_resources r where r.release_id=rel and public.demo_book_identity_matches(p_title,p_author,p_isbn,r.title,r.author_creator,r.isbn_asin))
 or exists(select 1 from public.workspace_custom_resources r where r.workspace_id=p_workspace_id and public.demo_book_identity_matches(p_title,p_author,p_isbn,r.title,r.author,r.isbn))) then raise exception 'duplicate_book_identity'; end if;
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

create function public.demo_create_library_book(
 p_auth_user_id uuid,p_member_id text,p_workspace_id uuid,p_school_year text,
 p_request_id uuid,p_title text,p_author text,p_isbn text,p_notes text,
 p_course_choice_id uuid,p_topic_id text,p_terms smallint[],p_library boolean,p_collection_status text
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare rid text; existed boolean;
begin
 perform public.demo_plan_private_books(p_auth_user_id,p_member_id,p_workspace_id,p_school_year,'load');
 if p_library and (p_collection_status is null or p_collection_status not in ('owned','borrowed','wish')) then raise exception 'invalid_library_status'; end if;
 -- Serialize with the legacy creation function in the same order (year, then workspace).
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('book-plan:'||(select id::text from public.workspace_year_plans where workspace_id=p_workspace_id and school_year=p_school_year and plan_kind='demo'),0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('private-book-identity:'||p_workspace_id::text,0));
 select exists(select 1 from public.workspace_custom_resources where id=p_request_id and workspace_id=p_workspace_id) into existed;
 perform public.demo_create_connected_book(p_auth_user_id,p_member_id,p_workspace_id,p_school_year,p_request_id,p_title,p_author,p_isbn,p_notes,p_course_choice_id,p_topic_id,p_terms,p_library);
 rid:='custom-'||p_request_id::text;
 if p_library and not existed then
 perform public.demo_plan_private_books(p_auth_user_id,p_member_id,p_workspace_id,p_school_year,'library_status',rid,p_collection_status);
 end if;
 return public.demo_plan_private_books(p_auth_user_id,p_member_id,p_workspace_id,p_school_year,'load');
end $$;
revoke all on function public.demo_create_library_book(uuid,text,uuid,text,uuid,text,text,text,text,uuid,text,smallint[],boolean,text) from public,anon,authenticated;
grant execute on function public.demo_create_library_book(uuid,text,uuid,text,uuid,text,text,text,text,uuid,text,smallint[],boolean,text) to service_role;
