alter table public.workspace_custom_resources add column primary_subject text;
grant select on public.catalog_plan_subjects, public.catalog_subjects to service_role;
create function public.demo_book_primary_subject(p_choice uuid,p_workspace uuid,p_topic text) returns text language sql stable security invoker set search_path='' as $fn$
 select coalesce(cc.subject,(select s.title from public.catalog_plan_subjects ps join public.catalog_subjects s using(release_id,source_subject_id) where ps.release_id=c.catalog_release_id and ps.source_plan_id=coalesce(nullif(p_topic,''),c.source_plan_id) order by s.subject_sort nulls last,s.title limit 1),(select s.title from public.catalog_plan_subjects ps join public.catalog_subjects s using(release_id,source_subject_id) where ps.release_id=c.catalog_release_id and ps.source_plan_id=c.source_plan_id order by s.subject_sort nulls last,s.title limit 1))
 from public.plan_course_choices c left join public.plan_custom_courses cc on cc.id=c.custom_course_id and cc.workspace_id=c.workspace_id where c.id=p_choice and c.workspace_id=p_workspace
$fn$;
revoke all on function public.demo_book_primary_subject(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.demo_book_primary_subject(uuid,uuid,text) to service_role;
update public.workspace_custom_resources r set primary_subject=(select public.demo_book_primary_subject(u.course_choice_id,u.workspace_id,u.topic_id) from public.plan_private_book_uses u where u.workspace_id=r.workspace_id and u.resource_id=r.resource_id and public.demo_book_primary_subject(u.course_choice_id,u.workspace_id,u.topic_id) is not null order by u.id limit 1);
create function public.demo_persist_book_primary_subject() returns trigger language plpgsql security invoker set search_path='' as $fn$
begin
 if new.resource_id like 'custom-%' then
 update public.workspace_custom_resources r set primary_subject=public.demo_book_primary_subject(new.course_choice_id,new.workspace_id,new.topic_id) where r.workspace_id=new.workspace_id and r.resource_id=new.resource_id and r.primary_subject is null;
 end if;
 return new;
end $fn$;
revoke all on function public.demo_persist_book_primary_subject() from public,anon,authenticated;
grant execute on function public.demo_persist_book_primary_subject() to service_role;
create trigger persist_book_primary_subject after insert or update of resource_id on public.plan_private_book_uses for each row execute function public.demo_persist_book_primary_subject();
CREATE OR REPLACE FUNCTION public.demo_plan_private_books(p_auth_user_id uuid, p_member_id text, p_workspace_id uuid, p_school_year text, p_action text, p_resource_id text DEFAULT NULL::text, p_title text DEFAULT NULL::text, p_author text DEFAULT NULL::text, p_isbn text DEFAULT NULL::text, p_notes text DEFAULT NULL::text, p_course_choice_id uuid DEFAULT NULL::uuid, p_topic_id text DEFAULT NULL::text, p_terms smallint[] DEFAULT '{}'::smallint[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
 if iscat and not exists(select 1 from public.plan_private_book_uses u where u.course_choice_id=cid and u.topic_id=coalesce(p_topic_id,'') and u.resource_id=rid and u.replaces_resource_id is null) then raise exception 'catalog_book_requires_substitution'; end if;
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
 'definitions',coalesce((select jsonb_agg(jsonb_build_object('id',resource_id,'title',title,'author',author,'isbn',isbn,'notes',notes,'links',links,'primarySubject',primary_subject) order by title,resource_id) from public.workspace_custom_resources where workspace_id=p_workspace_id),'[]'::jsonb),
 'uses',coalesce((select jsonb_agg(jsonb_build_object('id',u.id,'courseChoiceId',u.course_choice_id,'courseId',coalesce(c.source_plan_id,'custom:'||c.custom_course_id::text),'topicId',nullif(u.topic_id,''),'resourceId',u.resource_id,'terms',u.terms,'replacesResourceId',u.replaces_resource_id)) from public.plan_private_book_uses u join public.plan_course_choices c on c.id=u.course_choice_id where u.workspace_id=p_workspace_id and u.year_plan_id=y),'[]'::jsonb),
 'libraryStatuses',coalesce((select jsonb_agg(jsonb_build_object('resourceId',resource_id,'status',collection_status) order by resource_id) from public.workspace_library_resources where workspace_id=p_workspace_id),'[]'::jsonb),
 'library',coalesce((select jsonb_agg(resource_id order by resource_id) from public.workspace_library_resources where workspace_id=p_workspace_id),'[]'::jsonb));
end $function$
;
