set local role service_role;
do $test$
declare a uuid; m text; w uuid; c uuid; rid text; s jsonb;
begin
 select wm.auth_user_id,l.memberstack_member_id,wm.workspace_id,pc.id into a,m,w,c
 from public.workspace_memberships wm join public.member_identity_links l on l.auth_user_id=wm.auth_user_id
 join public.workspace_year_plans y on y.workspace_id=wm.workspace_id
 join public.plan_course_choices pc on pc.year_plan_id=y.id
 where wm.role='family_owner' and wm.status='active' and y.school_year='2027-28' and y.plan_kind='demo' and pc.stage='planned' and not pc.is_catalog_choice
 and exists(select 1 from public.plan_course_students ps where ps.course_choice_id=pc.id) limit 1;
 if c is null then raise exception 'no eligible test course'; end if;
 s:=public.demo_plan_private_books(a,m,w,'2027-28','create',p_title=>'Rollback RPC book');
 rid:=s->>'resourceId';
 if rid is null then raise exception 'create failed'; end if;
 s:=public.demo_plan_private_books(a,m,w,'2027-28','edit',rid,'Edited RPC book');
 if not exists(select 1 from jsonb_array_elements(s->'definitions') d where d->>'id'=rid and d->>'title'='Edited RPC book') then raise exception 'edit failed'; end if;
 s:=public.demo_plan_private_books(a,m,w,'2027-28','connect',rid,p_course_choice_id=>c,p_terms=>array[1,2]::smallint[]);
 s:=public.demo_plan_private_books(a,m,w,'2027-28','connect',rid,p_course_choice_id=>c,p_terms=>array[2]::smallint[]);
 if (select count(*) from jsonb_array_elements(s->'uses') u where u->>'resourceId'=rid)<>1 then raise exception 'duplicate use'; end if;
 s:=public.demo_plan_private_books(a,m,w,'2027-28','library_add',rid);
 if not (s->'library' ? rid) then raise exception 'library add failed'; end if;
 s:=public.demo_plan_private_books(a,m,w,'2027-28','disconnect',rid,p_course_choice_id=>c);
 if exists(select 1 from jsonb_array_elements(s->'uses') u where u->>'resourceId'=rid) then raise exception 'disconnect failed'; end if;
 if not (s->'library' ? rid) then raise exception 'library lost'; end if;
 begin
 perform public.demo_plan_private_books(a,m,gen_random_uuid(),'2027-28','load');
 raise exception 'unauthorized load accepted';
 exception when raise_exception then if sqlerrm<>'workspace_access_denied' then raise; end if; end;
end $test$;
reset role;
do $test$ begin
 if has_function_privilege('anon','public.demo_plan_private_books(uuid,text,uuid,text,text,text,text,text,text,text,uuid,text,smallint[])','EXECUTE') or has_function_privilege('authenticated','public.demo_plan_private_books(uuid,text,uuid,text,text,text,text,text,text,text,uuid,text,smallint[])','EXECUTE') then raise exception 'browser RPC privilege'; end if;
end $test$;
select 'private book RPC create/edit/connect/reconnect/library/disconnect and authorization tests passed' as result;
