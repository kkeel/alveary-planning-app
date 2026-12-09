set local role service_role;
do $test$
declare a uuid;m text;w uuid;r uuid:=gen_random_uuid();t text; s jsonb; good jsonb:='[{"label":"Publisher","url":"https://example.org/book"}]'; bad jsonb:='[{"label":"Unsafe","url":"javascript:alert(1)"}]';
begin
 select wm.auth_user_id,l.memberstack_member_id,wm.workspace_id into a,m,w from public.workspace_memberships wm join public.member_identity_links l on l.auth_user_id=wm.auth_user_id join public.workspace_year_plans yp on yp.workspace_id=wm.workspace_id where wm.role='family_owner' and wm.status='active' and yp.school_year='2027-28' and yp.plan_kind='demo' limit 1;
 if w is null then raise exception 'missing fixture'; end if;
 t:='Links fixture '||r::text;
 s:=public.demo_create_book_with_links(a,m,w,'2027-28',r,t,null,null,null,null,null,'{}'::smallint[],true,'wish',good);
 if not (s->'definitions' @> jsonb_build_array(jsonb_build_object('id','custom-'||r::text,'links',good))) then raise exception 'links missing'; end if;
 begin
 perform public.demo_edit_private_book_details(a,m,w,'2027-28','custom-'||r::text,t,null,null,'bad',bad);
 raise exception 'unsafe link accepted';
 exception when raise_exception then if sqlerrm<>'invalid_book_links' then raise; end if; end;
 if not exists(select 1 from public.workspace_custom_resources where id=r and links=good and notes is null) then raise exception 'partial edit'; end if;
 perform public.demo_edit_private_book_details(a,m,w,'2027-28','custom-'||r::text,t,null,null,null,'[]');
 perform public.demo_create_book_with_links(a,m,w,'2027-28',r,t,null,null,null,null,null,'{}'::smallint[],true,'wish',good);
 if not exists(select 1 from public.workspace_custom_resources where id=r and links='[]'::jsonb) then raise exception 'retry overwrote links'; end if;
end $test$;
reset role;
select 'private links creation, edit, unsafe URL rollback and retry retention passed' as result;