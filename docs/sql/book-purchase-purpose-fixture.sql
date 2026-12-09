-- Run after foundation, operations, and effective school projection in one rollback transaction.
set local role service_role;
do $test$
declare a uuid; m text; w uuid; y uuid; c uuid; rid text; fid uuid:=gen_random_uuid(); lib text; lid uuid:=gen_random_uuid(); s jsonb;
begin
 select wm.auth_user_id,l.memberstack_member_id,wm.workspace_id,yp.id,pc.id into a,m,w,y,c
 from public.workspace_memberships wm join public.member_identity_links l on l.auth_user_id=wm.auth_user_id
 join public.workspace_year_plans yp on yp.workspace_id=wm.workspace_id
 join public.plan_course_choices pc on pc.year_plan_id=yp.id
 where wm.role='family_owner' and wm.status='active' and yp.school_year='2027-28' and yp.plan_kind='demo' and pc.stage='planned' and not pc.is_catalog_choice
 and exists(select 1 from public.plan_course_students ps join public.student_year_placements sp on sp.student_id=ps.student_id and sp.year_plan_id=yp.id and sp.workspace_id=wm.workspace_id and sp.enrollment_status='active' where ps.course_choice_id=pc.id) limit 1;
 if c is null then raise exception 'no active course fixture'; end if;
 s:=public.demo_plan_private_books(a,m,w,'2027-28','create',p_title=>'Shared purchase fixture'); rid:=s->>'resourceId';
 perform public.demo_plan_private_books(a,m,w,'2027-28','connect',rid,p_course_choice_id=>c,p_terms=>array[2]::smallint[]);
 perform public.demo_plan_private_books(a,m,w,'2027-28','library_add',rid);
 insert into public.plan_book_preparation(year_plan_id,resource_id) values(y,rid);
 insert into public.plan_book_formats(year_plan_id,resource_id,format_id,format,method,quantity,unit_price_cents,paid) values(y,rid,fid,'physical','purchase',2,1500,false);
 if (select count(*) from public.demo_book_purchase_lines(y,w) x where x.resource_id=rid and x.purpose='school' and x.estimated_cents=3000 and x.first_term=2)<>1 then raise exception 'school shared acquisition wrong'; end if;
 perform public.demo_set_book_purchase_purpose(a,m,w,'2027-28',rid,fid,'library');
 if (select count(*) from public.demo_book_purchase_lines(y,w) x where x.resource_id=rid and x.purpose='library' and x.estimated_cents=3000 and x.first_term is null)<>1 then raise exception 'library classification wrong'; end if;
 if exists(select 1 from public.demo_book_purchase_lines(y,w) x where x.resource_id=rid and x.purpose='school') then raise exception 'double count'; end if;
 perform public.demo_set_book_purchase_purpose(a,m,w,'2027-28',rid,fid,'school');
 update public.plan_book_formats set paid=true where year_plan_id=y and resource_id=rid and format_id=fid;
 begin
 perform public.demo_set_book_purchase_purpose(a,m,w,'2027-28',rid,fid,'library');
 raise exception 'paid reclassification allowed';
 exception when raise_exception then if sqlerrm<>'paid_purchase_purpose_locked' then raise; end if; end;
 perform public.demo_plan_private_books(a,m,w,'2027-28','disconnect',rid,p_course_choice_id=>c);
 if not exists(select 1 from public.demo_book_purchase_lines(y,w) x where x.resource_id=rid and x.purpose='school' and x.financial_state='spent' and x.estimated_cents=3000) then raise exception 'paid history lost'; end if;
 s:=public.demo_plan_private_books(a,m,w,'2027-28','create',p_title=>'Library purchase fixture'); lib:=s->>'resourceId';
 perform public.demo_plan_private_books(a,m,w,'2027-28','library_add',lib);
 -- Storage fixture only: library-only preparation creation RPC is not implemented yet.
 insert into public.plan_book_resources(year_plan_id,workspace_id,resource_id,status) values(y,w,lib,'need');
 insert into public.plan_book_preparation(year_plan_id,resource_id) values(y,lib);
 insert into public.plan_book_formats(year_plan_id,resource_id,format_id,format,method,quantity,unit_price_cents,paid,purchase_purpose) values(y,lib,lid,'physical','purchase',1,1800,false,'library');
 if not exists(select 1 from public.demo_book_purchase_lines(y,w) x where x.resource_id=lib and x.purpose='library' and x.estimated_cents=1800) then raise exception 'library-only line missing'; end if;
 if exists(select 1 from public.demo_book_purchase_lines(y,w) x where x.resource_id=lib and x.purpose='school') then raise exception 'library-only school count'; end if;
 perform public.demo_plan_private_books(a,m,w,'2027-28','connect',lib,p_course_choice_id=>c);
 if (select count(*) from public.demo_book_purchase_lines(y,w) x where x.resource_id=lib)<>1 then raise exception 'connection duplicated purchase'; end if;
 if exists(select 1 from public.demo_book_purchase_lines(y,gen_random_uuid()) x) then raise exception 'cross workspace read'; end if;
end $test$;
reset role;
do $test$ begin
 if has_function_privilege('anon','public.demo_book_purchase_lines(uuid,uuid)','EXECUTE') or has_function_privilege('authenticated','public.demo_book_purchase_lines(uuid,uuid)','EXECUTE') or has_function_privilege('anon','public.demo_set_book_purchase_purpose(uuid,text,uuid,text,text,uuid,text)','EXECUTE') or has_function_privilege('authenticated','public.demo_set_book_purchase_purpose(uuid,text,uuid,text,text,uuid,text)','EXECUTE') then raise exception 'browser grant'; end if;
end $test$;
select 'purchase purpose, quantity, first term, deduplication, paid retention and access tests passed' as result;
