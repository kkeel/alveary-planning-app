set local role service_role;
do $test$
declare a uuid; m text; w uuid; y uuid; s jsonb;
begin
 select wm.auth_user_id,l.memberstack_member_id,wm.workspace_id,yp.id into a,m,w,y
 from public.workspace_memberships wm join public.member_identity_links l on l.auth_user_id=wm.auth_user_id
 join public.workspace_year_plans yp on yp.workspace_id=wm.workspace_id
 where wm.role='family_owner' and wm.status='active' and yp.school_year='2027-28' and yp.plan_kind='demo' limit 1;
 if w is null then raise exception 'missing fixture'; end if;
 s:=public.demo_private_book_financial_snapshot(a,m,w,'2027-28');
 if jsonb_array_length(s->'courseChoices')<>(select count(*) from public.plan_course_choices where year_plan_id=y and workspace_id=w) then raise exception 'choice mapping mismatch'; end if;
 if jsonb_array_length(s->'purchaseLines')<>(select count(*) from public.demo_book_purchase_lines(y,w)) then raise exception 'purchase projection mismatch'; end if;
 begin
 perform public.demo_private_book_financial_snapshot(a,m,gen_random_uuid(),'2027-28');
 raise exception 'unauthorized snapshot accepted';
 exception when raise_exception then if sqlerrm<>'workspace_access_denied' then raise; end if; end;
end $test$;
reset role;
do $test$ begin
 if has_function_privilege('anon','public.demo_private_book_financial_snapshot(uuid,text,uuid,text)','EXECUTE') or has_function_privilege('authenticated','public.demo_private_book_financial_snapshot(uuid,text,uuid,text)','EXECUTE') then raise exception 'browser grant'; end if;
end $test$;
select 'financial snapshot and choice mapping passed' as result;
