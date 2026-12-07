create temporary table polish_fixture on commit drop as
select r.resource_id,r.workspace_id,m.auth_user_id,l.memberstack_member_id as member_id
from public.plan_book_resources r join public.workspace_year_plans y on y.id=r.year_plan_id and y.school_year='2027-28' and y.plan_kind='demo'
join public.workspace_memberships m on m.workspace_id=r.workspace_id and m.role='family_owner' and m.status='active'
join public.member_identity_links l on l.auth_user_id=m.auth_user_id
where public.demo_book_preparation_eligible(r.year_plan_id,r.workspace_id,r.resource_id) limit 1;
grant select on polish_fixture to service_role;
set local role service_role;
do $test$
declare f record; a uuid:='ffffffff-ffff-4fff-8fff-ffffffffffff'; b uuid:='00000000-0000-4000-8000-000000000001'; c uuid:=gen_random_uuid(); result jsonb; ids jsonb; denied boolean:=false;
begin
 select * into strict f from polish_fixture;
 perform public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','add_default',f.resource_id,a);
 perform public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','add_default',f.resource_id,b);
 perform public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','set_task',f.resource_id,a,p_task=>'purchase',p_progress=>'backordered');
 result:=public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','set_task',f.resource_id,a,p_task=>'purchase',p_progress=>'unavailable');
 if not result @> jsonb_build_array(jsonb_build_object('resourceId',f.resource_id,'formats',jsonb_build_array(jsonb_build_object('id',a,'tasks',jsonb_build_array(jsonb_build_object('action','purchase','progress','unavailable')))))) then raise exception 'unavailable_failed'; end if;
 perform public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','replace_task',f.resource_id,b,p_method=>'free',p_task=>'purchase');
 result:=public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','set_task',f.resource_id,b,p_task=>'free',p_progress=>'unavailable');
 if not result @> jsonb_build_array(jsonb_build_object('resourceId',f.resource_id,'formats',jsonb_build_array(jsonb_build_object('id',b,'tasks',jsonb_build_array(jsonb_build_object('action','free','progress','unavailable')))))) then raise exception 'free_unavailable_failed'; end if;
 perform public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','set_format',f.resource_id,a,p_format=>'audio');
 result:=public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','load');
 select jsonb_agg(x->>'id' order by n) into ids from jsonb_array_elements(result) r cross join lateral jsonb_array_elements(r->'formats') with ordinality as t(x,n) where r->>'resourceId'=f.resource_id and x->>'id' in (a::text,b::text);
 if ids<>jsonb_build_array(a::text,b::text) then raise exception 'insertion_order_failed'; end if;
 begin
 perform public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','set_task',f.resource_id,a,p_task=>'print',p_progress=>'pending');
 exception when raise_exception then denied:=sqlerrm='one_task_per_format'; end;
 if not denied then raise exception 'second_task_allowed'; end if;
 perform public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','replace_task',f.resource_id,a,p_method=>'borrow',p_task=>'purchase');
 perform public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','remove_format',f.resource_id,b);
 result:=public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','add_default',f.resource_id,c);
 select jsonb_agg(x->>'id' order by n) into ids from jsonb_array_elements(result) r cross join lateral jsonb_array_elements(r->'formats') with ordinality as t(x,n) where r->>'resourceId'=f.resource_id and x->>'id' in (a::text,b::text,c::text);
 if ids<>jsonb_build_array(a::text,c::text) then raise exception 'remove_append_order_failed'; end if;
 if not result @> jsonb_build_array(jsonb_build_object('resourceId',f.resource_id,'formats',jsonb_build_array(jsonb_build_object('id',a,'format','audio','method','borrow','tasks',jsonb_build_array(jsonb_build_object('action','request','progress','pending')))))) then raise exception 'replacement_failed'; end if;
end;$test$;
reset role;
select not has_function_privilege('authenticated','public.demo_plan_book_preparation(uuid,text,uuid,text,text,text,uuid,text,text,text,text,boolean)','EXECUTE') as browser_access_denied;
rollback;
