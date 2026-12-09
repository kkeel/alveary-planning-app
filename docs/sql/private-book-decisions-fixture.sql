set local role service_role;
do $test$
declare a uuid; m text; w uuid; y uuid; c uuid; cid text; rid text; s jsonb;
begin
 select wm.auth_user_id,l.memberstack_member_id,wm.workspace_id,yp.id,pc.id,'custom:'||pc.custom_course_id::text into a,m,w,y,c,cid
 from public.workspace_memberships wm join public.member_identity_links l on l.auth_user_id=wm.auth_user_id
 join public.workspace_year_plans yp on yp.workspace_id=wm.workspace_id join public.plan_course_choices pc on pc.year_plan_id=yp.id
 where wm.role='family_owner' and wm.status='active' and yp.school_year='2027-28' and yp.plan_kind='demo' and pc.stage='planned' and not pc.is_catalog_choice
 and exists(select 1 from public.plan_course_students ps join public.student_year_placements sp on sp.student_id=ps.student_id and sp.year_plan_id=yp.id and sp.workspace_id=wm.workspace_id and sp.enrollment_status='active' where ps.course_choice_id=pc.id) limit 1;
 if c is null then raise exception 'missing fixture'; end if;
 s:=public.demo_plan_private_books(a,m,w,'2027-28','create',p_title=>'Private decision fixture'); rid:=s->>'resourceId';
 perform public.demo_plan_private_books(a,m,w,'2027-28','connect',rid,p_course_choice_id=>c);
 s:=public.demo_plan_book_decisions(a,m,w,'2027-28','set',cid,null,rid,'need');
 if not exists(select 1 from jsonb_array_elements(s->'contexts') x where x->>'courseId'=cid and x->>'resourceId'=rid and x->>'decision'='include') then raise exception 'custom context missing'; end if;
 if not public.demo_book_preparation_eligible(y,w,rid) then raise exception 'need not eligible'; end if;
 perform public.demo_plan_book_decisions(a,m,w,'2027-28','set',cid,null,rid,'not_using');
 if public.demo_book_preparation_eligible(y,w,rid) then raise exception 'excluded book still eligible'; end if;
 perform public.demo_plan_book_decisions(a,m,w,'2027-28','set',cid,null,rid,'have');
 if not public.demo_book_preparation_eligible(y,w,rid) then raise exception 'restoration failed'; end if;
 begin
 perform public.demo_plan_book_decisions(a,m,w,'2027-28','set',cid,'fake-topic',rid,'need');
 raise exception 'invalid topic accepted';
 exception when raise_exception then if sqlerrm not in ('book_context_not_assigned','resource_not_in_context') then raise; end if; end;
end $test$;
reset role;
select 'custom book decisions, context identity, exclusion and restoration passed' as result;
