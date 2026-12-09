set local role service_role;
do $test$
declare a uuid;m text;w uuid;c uuid;r uuid:=gen_random_uuid();bad uuid:=gen_random_uuid();s jsonb;course text;
begin
 select wm.auth_user_id,l.memberstack_member_id,wm.workspace_id,pc.id into a,m,w,c
 from public.workspace_memberships wm join public.member_identity_links l on l.auth_user_id=wm.auth_user_id
 join public.workspace_year_plans yp on yp.workspace_id=wm.workspace_id join public.plan_course_choices pc on pc.year_plan_id=yp.id
 where wm.role='family_owner' and wm.status='active' and yp.school_year='2027-28' and yp.plan_kind='demo' and pc.stage='planned' and not pc.is_catalog_choice
 and exists(select 1 from public.plan_course_students ps where ps.course_choice_id=pc.id) limit 1;
 select 'custom:'||custom_course_id::text into course from public.plan_course_choices where id=c;
 if c is null then raise exception 'missing fixture'; end if;
 s:=public.demo_create_connected_book(a,m,w,'2027-28',r,'Atomic book',null,null,null,c,null,array[2]::smallint[],true);
 perform public.demo_create_connected_book(a,m,w,'2027-28',r,'Atomic book',null,null,null,c,null,array[2]::smallint[],true);
 if (select count(*) from public.plan_private_book_uses where resource_id='custom-'||r::text)<>1 then raise exception 'duplicate use'; end if;
 if not exists(select 1 from public.workspace_library_resources where workspace_id=w and resource_id='custom-'||r::text) then raise exception 'library missing'; end if;
 perform public.demo_plan_private_books(a,m,w,'2027-28','library_status','custom-'||r::text,'borrowed');
 if not exists(select 1 from public.workspace_library_resources where workspace_id=w and resource_id='custom-'||r::text and collection_status='borrowed') then raise exception 'borrow failed'; end if;
 perform public.demo_plan_book_decisions(a,m,w,'2027-28','set',course,null,'custom-'||r::text,'have');
 perform public.demo_plan_book_decisions(a,m,w,'2027-28','set',course,null,'custom-'||r::text,'not_using');
 if not exists(select 1 from public.workspace_library_resources where workspace_id=w and resource_id='custom-'||r::text and collection_status='owned') then raise exception 'ownership failed'; end if;
 s:=public.demo_plan_private_books(a,m,w,'2027-28','load');
 if not (s->'libraryStatuses' @> jsonb_build_array(jsonb_build_object('resourceId','custom-'||r::text,'status','owned'))) then raise exception 'snapshot failed'; end if;
 begin
 perform public.demo_create_connected_book(a,m,w,'2027-28',bad,'Invalid course',null,null,null,gen_random_uuid(),null,'{}'::smallint[],false);
 raise exception 'bad course accepted';
 exception when raise_exception then if sqlerrm<>'course_not_found' then raise; end if; end;
 if exists(select 1 from public.workspace_custom_resources where id=bad) then raise exception 'partial creation'; end if;
end $test$;
reset role;
select 'library status, automatic have, retained ownership, atomic creation and rollback passed' as result;