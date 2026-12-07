create temporary table inline_fixture on commit drop as
select r.resource_id,r.workspace_id,m.auth_user_id,l.memberstack_member_id as member_id
from public.plan_book_resources r join public.workspace_year_plans y on y.id=r.year_plan_id and y.school_year='2027-28' and y.plan_kind='demo'
join public.workspace_memberships m on m.workspace_id=r.workspace_id and m.role='family_owner' and m.status='active'
join public.member_identity_links l on l.auth_user_id=m.auth_user_id
where public.demo_book_preparation_eligible(r.year_plan_id,r.workspace_id,r.resource_id) limit 1;
grant select on inline_fixture to service_role;
set local role service_role;
do $test$
declare f record; a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); result jsonb; denied boolean:=false;
begin
 select * into strict f from inline_fixture;
 result:=public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','add_default',f.resource_id,a);
 if not result @> jsonb_build_array(jsonb_build_object('resourceId',f.resource_id,'quickReady',false,'formats',jsonb_build_array(jsonb_build_object('id',a,'format','physical','method','purchase','tasks',jsonb_build_array(jsonb_build_object('action','purchase','progress','pending')))))) then raise exception 'default_failed'; end if;
 perform public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','set_task',f.resource_id,a,p_task=>'purchase',p_progress=>'ordered');
 perform public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','add_default',f.resource_id,b);
 perform public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','set_format',f.resource_id,b,p_format=>'pdf');
 perform public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','replace_task',f.resource_id,b,p_method=>'save',p_task=>'purchase');
 perform public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','set_task',f.resource_id,b,p_task=>'save',p_progress=>'saved');
 result:=public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','set_task',f.resource_id,b,p_task=>'print',p_progress=>'pending');
 if not result @> jsonb_build_array(jsonb_build_object('resourceId',f.resource_id,'formats',jsonb_build_array(jsonb_build_object('id',a,'tasks',jsonb_build_array(jsonb_build_object('action','purchase','progress','ordered'))),jsonb_build_object('id',b,'format','pdf','method','undecided','tasks',jsonb_build_array(jsonb_build_object('action','save','progress','saved'),jsonb_build_object('action','print','progress','pending')))))) then raise exception 'preserve_siblings_failed'; end if;
 result:=public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','replace_task',f.resource_id,b,p_method=>'save',p_task=>'print');
 if not result @> jsonb_build_array(jsonb_build_object('resourceId',f.resource_id,'formats',jsonb_build_array(jsonb_build_object('id',b,'tasks',jsonb_build_array(jsonb_build_object('action','save','progress','saved')))))) then raise exception 'existing_progress_lost'; end if;
 begin
 perform public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','replace_task',f.resource_id,b,p_method=>'borrow',p_task=>'print');
 exception when raise_exception then denied:=sqlerrm='task_not_found'; end;
 if not denied then raise exception 'stale_task_accepted'; end if;
 denied:=false;
 begin
 perform public.demo_plan_book_preparation(f.auth_user_id,f.member_id,gen_random_uuid(),'2027-28','add_default',f.resource_id,gen_random_uuid());
 exception when raise_exception then denied:=sqlerrm='workspace_access_denied'; end;
 if not denied then raise exception 'workspace_denial_failed'; end if;
end;$test$;
reset role;
select not has_function_privilege('authenticated','public.demo_plan_book_preparation(uuid,text,uuid,text,text,text,uuid,text,text,text,text,boolean)','EXECUTE') as browser_access_denied;
rollback;
