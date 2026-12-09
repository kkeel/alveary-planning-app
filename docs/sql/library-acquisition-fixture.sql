set local role service_role;
do $test$
declare a uuid;m text;w uuid;y uuid;c uuid;r uuid:=gen_random_uuid();f uuid:=gen_random_uuid();rid text;s jsonb;
begin
 select wm.auth_user_id,l.memberstack_member_id,wm.workspace_id,yp.id,pc.id into a,m,w,y,c from public.workspace_memberships wm join public.member_identity_links l on l.auth_user_id=wm.auth_user_id join public.workspace_year_plans yp on yp.workspace_id=wm.workspace_id join public.plan_course_choices pc on pc.year_plan_id=yp.id where wm.role='family_owner' and wm.status='active' and yp.school_year='2027-28' and yp.plan_kind='demo' and pc.stage='planned' and not pc.is_catalog_choice and exists(select 1 from public.plan_course_students ps where ps.course_choice_id=pc.id) limit 1;
 if c is null then raise exception 'missing fixture'; end if;
 rid:='custom-'||r::text;
 perform public.demo_create_library_book(a,m,w,'2027-28',r,'Acquisition fixture '||r::text,null,null,null,null,null,'{}'::smallint[],true,'wish');
 perform public.demo_plan_book_preparation(a,m,w,'2027-28','add_default',rid,f);
 perform public.demo_plan_book_preparation(a,m,w,'2027-28','set_cost',rid,f,'1','2300');
 if not exists(select 1 from public.demo_book_purchase_lines(y,w) b where b.resource_id=rid and b.purpose='library' and b.estimated_cents=2300) then raise exception 'missing library purchase'; end if;
 begin
 perform public.demo_set_book_purchase_purpose(a,m,w,'2027-28',rid,f,'school');
 raise exception 'library only school purpose accepted';
 exception when raise_exception then if sqlerrm<>'book_not_active' then raise; end if; end;
 perform public.demo_plan_book_preparation(a,m,w,'2027-28','set_task',rid,f,p_task=>'purchase',p_progress=>'received');
 if not exists(select 1 from public.workspace_library_resources where workspace_id=w and resource_id=rid and collection_status='owned') then raise exception 'not promoted'; end if;
 perform public.demo_plan_private_books(a,m,w,'2027-28','connect',rid,p_course_choice_id=>c);
 if not exists(select 1 from public.demo_book_purchase_lines(y,w) b where b.resource_id=rid and b.purpose='library' and b.financial_state='spent') or exists(select 1 from public.demo_book_purchase_lines(y,w) b where b.resource_id=rid and b.purpose='school') then raise exception 'purchase purpose changed'; end if;
end $test$;
reset role;
select 'library acquisition, receipt ownership and school budget isolation passed' as result;