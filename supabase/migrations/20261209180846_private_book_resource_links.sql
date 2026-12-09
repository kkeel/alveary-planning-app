alter table public.workspace_custom_resources add column links jsonb not null default '[]'::jsonb check(jsonb_typeof(links)='array');
create or replace function public.demo_plan_private_books(
 p_auth_user_id uuid,p_member_id text,p_workspace_id uuid,p_school_year text,
 p_action text,p_resource_id text default null,p_title text default null,
 p_author text default null,p_isbn text default null,p_notes text default null,
 p_course_choice_id uuid default null,p_topic_id text default null,
 p_terms smallint[] default '{}'
) returns jsonb language plpgsql security invoker set search_path=''
as $fn$
declare y uuid; rel uuid; rid text; cid uuid; iscat boolean;
begin
 if current_user <> 'service_role' or p_auth_user_id is null or p_workspace_id is null
 or p_member_id is null or p_member_id !~ '^[0-9a-f]{24}$'
 or p_school_year is distinct from '2027-28' or p_action is null
 or p_action not in ('load','create','edit','connect','disconnect','library_add','library_remove','library_status')
 then raise exception 'request_invalid'; end if;
 if not exists(select 1 from public.member_identity_links l where l.auth_user_id=p_auth_user_id and l.memberstack_member_id=p_member_id)
 or not exists(select 1 from public.workspace_memberships m where m.auth_user_id=p_auth_user_id and m.workspace_id=p_workspace_id and m.role='family_owner' and m.status='active')
 then raise exception 'workspace_access_denied'; end if;
 select id,catalog_release_id into y,rel from public.workspace_year_plans where workspace_id=p_workspace_id and school_year=p_school_year and plan_kind='demo';
 if y is null then raise exception 'year_plan_missing'; end if;
 if p_action<>'load' then
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('book-plan:'||y::text,0));
 if p_action in ('create','edit') then
 if p_title is null or length(btrim(p_title)) not between 1 and 300
 or length(p_author)>300 or length(p_isbn)>80 or length(p_notes)>20000 then raise exception 'invalid_book_metadata'; end if;
 if p_action='create' then
 insert into public.workspace_custom_resources(workspace_id,title,author,isbn,notes)
 values(p_workspace_id,btrim(p_title),p_author,p_isbn,p_notes) returning resource_id into rid;
 else
 update public.workspace_custom_resources set title=btrim(p_title),author=p_author,isbn=p_isbn,notes=p_notes,updated_at=now()
 where workspace_id=p_workspace_id and resource_id=p_resource_id returning resource_id into rid;
 if rid is null then raise exception 'resource_not_found'; end if;
 end if;
 else
 rid:=p_resource_id;
 if rid is null or not (
 exists(select 1 from public.workspace_custom_resources where workspace_id=p_workspace_id and resource_id=rid)
 or (rid not like 'custom-%' and exists(select 1 from public.catalog_resources where release_id=rel and source_resource_id=rid)))
 then raise exception 'resource_not_found'; end if;
 if p_action in ('connect','disconnect') then
 select id,is_catalog_choice into cid,iscat from public.plan_course_choices where id=p_course_choice_id and workspace_id=p_workspace_id and year_plan_id=y for update;
 if cid is null then raise exception 'course_not_found'; end if;
 if p_action='connect' then
 if not exists(select 1 from public.plan_course_choices where id=cid and stage='planned') then raise exception 'course_not_planned'; end if;
 if coalesce(p_topic_id,'')<>'' then
 if not iscat or not exists(select 1 from public.plan_effective_student_topics t where t.course_choice_id=cid and t.workspace_id=p_workspace_id and t.year_plan_id=y and t.topic_source_plan_id=p_topic_id)
 then raise exception 'book_context_not_assigned'; end if;
 else
 if not exists(select 1 from public.plan_course_students s where s.course_choice_id=cid and s.workspace_id=p_workspace_id)
 and not exists(select 1 from public.plan_effective_student_topics t where t.course_choice_id=cid and t.workspace_id=p_workspace_id and t.year_plan_id=y)
 then raise exception 'book_context_not_assigned'; end if;
 end if;
 if p_terms is null or cardinality(p_terms)>3 or array_position(p_terms,null) is not null or not(p_terms <@ array[1,2,3]::smallint[]) then raise exception 'invalid_terms'; end if;
 insert into public.plan_book_resources(year_plan_id,workspace_id,resource_id,status) values(y,p_workspace_id,rid,'use') on conflict(year_plan_id,resource_id) do nothing;
 insert into public.plan_private_book_uses(year_plan_id,workspace_id,course_choice_id,topic_id,resource_id,terms)
 values(y,p_workspace_id,cid,coalesce(p_topic_id,''),rid,p_terms)
 on conflict(course_choice_id,topic_id,resource_id) where replaces_resource_id is null do update set terms=excluded.terms;
 else
 delete from public.plan_private_book_uses where year_plan_id=y and workspace_id=p_workspace_id and course_choice_id=cid and topic_id=coalesce(p_topic_id,'') and resource_id=rid and replaces_resource_id is null;
 end if;
 elsif p_action='library_add' then
 insert into public.workspace_library_resources(workspace_id,resource_id) values(p_workspace_id,rid) on conflict do nothing;
 elsif p_action='library_status' then
 if p_title is null or p_title not in ('owned','borrowed','wish') then raise exception 'invalid_library_status'; end if;
 insert into public.workspace_library_resources(workspace_id,resource_id,collection_status) values(p_workspace_id,rid,p_title)
 on conflict(workspace_id,resource_id) do update set collection_status=excluded.collection_status;
 elsif p_action='library_remove' then
 delete from public.workspace_library_resources where workspace_id=p_workspace_id and resource_id=rid;
 end if;
 end if;
 end if;
 return jsonb_build_object('resourceId',rid,
 'definitions',coalesce((select jsonb_agg(jsonb_build_object('id',resource_id,'title',title,'author',author,'isbn',isbn,'notes',notes,'links',links) order by title,resource_id) from public.workspace_custom_resources where workspace_id=p_workspace_id),'[]'::jsonb),
 'uses',coalesce((select jsonb_agg(jsonb_build_object('id',u.id,'courseChoiceId',u.course_choice_id,'courseId',coalesce(c.source_plan_id,'custom:'||c.custom_course_id::text),'topicId',nullif(u.topic_id,''),'resourceId',u.resource_id,'terms',u.terms,'replacesResourceId',u.replaces_resource_id)) from public.plan_private_book_uses u join public.plan_course_choices c on c.id=u.course_choice_id where u.workspace_id=p_workspace_id and u.year_plan_id=y),'[]'::jsonb),
 'libraryStatuses',coalesce((select jsonb_agg(jsonb_build_object('resourceId',resource_id,'status',collection_status) order by resource_id) from public.workspace_library_resources where workspace_id=p_workspace_id),'[]'::jsonb),
 'library',coalesce((select jsonb_agg(resource_id order by resource_id) from public.workspace_library_resources where workspace_id=p_workspace_id),'[]'::jsonb));
end $fn$;
revoke all on function public.demo_plan_private_books(uuid,text,uuid,text,text,text,text,text,text,text,uuid,text,smallint[]) from public,anon,authenticated;
grant execute on function public.demo_plan_private_books(uuid,text,uuid,text,text,text,text,text,text,text,uuid,text,smallint[]) to service_role;


create function public.demo_validate_private_book_links(p_links jsonb)
returns void language plpgsql security invoker set search_path='' as $$
begin
 if p_links is null or jsonb_typeof(p_links)<>'array' then raise exception 'invalid_book_links'; end if;
 if jsonb_array_length(p_links)>10 or exists(select 1 from jsonb_array_elements(p_links) v where jsonb_typeof(v)<>'object' or jsonb_typeof(v->'label') is distinct from 'string' or jsonb_typeof(v->'url') is distinct from 'string' or length(btrim(v->>'label')) not between 1 and 100 or length(v->>'url')>2048 or (v->>'url') !~ '^https?://[^[:space:]/?#]+[^[:space:]]*$') then raise exception 'invalid_book_links'; end if;
end $$;
revoke all on function public.demo_validate_private_book_links(jsonb) from public,anon,authenticated;
grant execute on function public.demo_validate_private_book_links(jsonb) to service_role;
create function public.demo_edit_private_book_details(p_auth_user_id uuid,p_member_id text,p_workspace_id uuid,p_school_year text,p_resource_id text,p_title text,p_author text,p_isbn text,p_notes text,p_links jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare rel uuid; prior record;
begin
 perform public.demo_plan_private_books(p_auth_user_id,p_member_id,p_workspace_id,p_school_year,'load');
 perform public.demo_validate_private_book_links(p_links);
 select catalog_release_id into rel from public.workspace_year_plans where workspace_id=p_workspace_id and school_year=p_school_year and plan_kind='demo';
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('book-plan:'||(select id::text from public.workspace_year_plans where workspace_id=p_workspace_id and school_year=p_school_year and plan_kind='demo'),0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('private-book-identity:'||p_workspace_id::text,0));
 select * into prior from public.workspace_custom_resources where workspace_id=p_workspace_id and resource_id=p_resource_id;
 if not found then raise exception 'resource_not_found'; end if;
 if (prior.title is distinct from btrim(p_title) or prior.author is distinct from p_author or prior.isbn is distinct from p_isbn) and (
 exists(select 1 from public.catalog_resources r where r.release_id=rel and public.demo_book_identity_matches(p_title,p_author,p_isbn,r.title,r.author_creator,r.isbn_asin))
 or exists(select 1 from public.workspace_custom_resources r where r.workspace_id=p_workspace_id and r.resource_id<>p_resource_id and public.demo_book_identity_matches(p_title,p_author,p_isbn,r.title,r.author,r.isbn))) then raise exception 'duplicate_book_identity'; end if;
 perform public.demo_plan_private_books(p_auth_user_id,p_member_id,p_workspace_id,p_school_year,'edit',p_resource_id,p_title,p_author,p_isbn,p_notes);
 update public.workspace_custom_resources set links=p_links where workspace_id=p_workspace_id and resource_id=p_resource_id;
 return public.demo_plan_private_books(p_auth_user_id,p_member_id,p_workspace_id,p_school_year,'load');
end $$;
revoke all on function public.demo_edit_private_book_details(uuid,text,uuid,text,text,text,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.demo_edit_private_book_details(uuid,text,uuid,text,text,text,text,text,text,jsonb) to service_role;
create function public.demo_create_book_with_links(p_auth_user_id uuid,p_member_id text,p_workspace_id uuid,p_school_year text,p_request_id uuid,p_title text,p_author text,p_isbn text,p_notes text,p_course_choice_id uuid,p_topic_id text,p_terms smallint[],p_library boolean,p_collection_status text,p_links jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare existed boolean;
begin
 perform public.demo_plan_private_books(p_auth_user_id,p_member_id,p_workspace_id,p_school_year,'load');
 perform public.demo_validate_private_book_links(p_links);
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('book-plan:'||(select id::text from public.workspace_year_plans where workspace_id=p_workspace_id and school_year=p_school_year and plan_kind='demo'),0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('private-book-identity:'||p_workspace_id::text,0));
 select exists(select 1 from public.workspace_custom_resources where id=p_request_id and workspace_id=p_workspace_id) into existed;
 perform public.demo_create_library_book(p_auth_user_id,p_member_id,p_workspace_id,p_school_year,p_request_id,p_title,p_author,p_isbn,p_notes,p_course_choice_id,p_topic_id,p_terms,p_library,p_collection_status);
 if not existed then update public.workspace_custom_resources set links=p_links where id=p_request_id and workspace_id=p_workspace_id; end if;
 return public.demo_plan_private_books(p_auth_user_id,p_member_id,p_workspace_id,p_school_year,'load');
end $$;
revoke all on function public.demo_create_book_with_links(uuid,text,uuid,text,uuid,text,text,text,text,uuid,text,smallint[],boolean,text,jsonb) from public,anon,authenticated;
grant execute on function public.demo_create_book_with_links(uuid,text,uuid,text,uuid,text,text,text,text,uuid,text,smallint[],boolean,text,jsonb) to service_role;
