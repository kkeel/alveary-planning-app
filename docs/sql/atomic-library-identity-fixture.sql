set local role service_role;
do $test$
declare a uuid;m text;w uuid;r uuid:=gen_random_uuid();bad uuid:=gen_random_uuid();s jsonb;t text; rel uuid; book record;
begin
 select wm.auth_user_id,l.memberstack_member_id,wm.workspace_id,yp.catalog_release_id into a,m,w,rel
 from public.workspace_memberships wm join public.member_identity_links l on l.auth_user_id=wm.auth_user_id
 join public.workspace_year_plans yp on yp.workspace_id=wm.workspace_id
 where wm.role='family_owner' and wm.status='active' and yp.school_year='2027-28' and yp.plan_kind='demo' limit 1;
 if w is null then raise exception 'missing fixture'; end if;
 t:='Fixture library '||r::text;
 s:=public.demo_create_library_book(a,m,w,'2027-28',r,t,'Test author',null,null,null,null,'{}'::smallint[],true,'borrowed');
 if not exists(select 1 from public.workspace_library_resources where workspace_id=w and resource_id='custom-'||r::text and collection_status='borrowed') then raise exception 'status failure'; end if;
 perform public.demo_plan_private_books(a,m,w,'2027-28','library_status','custom-'||r::text,'owned');
 perform public.demo_create_library_book(a,m,w,'2027-28',r,t,'Test author',null,null,null,null,'{}'::smallint[],true,'borrowed');
 if not exists(select 1 from public.workspace_library_resources where workspace_id=w and resource_id='custom-'||r::text and collection_status='owned') then raise exception 'retry overwrote status'; end if;
 begin
 perform public.demo_create_library_book(a,m,w,'2027-28',bad,t,'Test author',null,null,null,null,'{}'::smallint[],true,'wish');
 raise exception 'duplicate accepted';
 exception when raise_exception then if sqlerrm<>'duplicate_book_identity' then raise; end if; end;
 select title,author_creator,isbn_asin into book from public.catalog_resources where release_id=rel and title is not null limit 1;
 begin
 perform public.demo_create_library_book(a,m,w,'2027-28',bad,book.title,book.author_creator,book.isbn_asin,null,null,null,'{}'::smallint[],true,'wish');
 raise exception 'catalog duplicate accepted';
 exception when raise_exception then if sqlerrm<>'duplicate_book_identity' then raise; end if; end;
 if exists(select 1 from public.workspace_custom_resources where id=bad) then raise exception 'partial record'; end if;
end $test$;
reset role;
select 'atomic library creation, private/catalog duplicate protection and retry retention passed' as result;