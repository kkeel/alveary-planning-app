create temporary table prep_fixture on commit drop as
select r.resource_id,r.workspace_id,m.auth_user_id,l.memberstack_member_id as member_id
from public.plan_book_resources r
join public.workspace_year_plans y on y.id=r.year_plan_id and y.school_year='2027-28' and y.plan_kind='demo'
join public.workspace_memberships m on m.workspace_id=r.workspace_id and m.role='family_owner' and m.status='active'
join public.member_identity_links l on l.auth_user_id=m.auth_user_id where public.demo_book_preparation_eligible(r.year_plan_id,r.workspace_id,r.resource_id) limit 1;
grant select on prep_fixture to service_role;
set local role service_role;
do $test$
declare f record; a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); result jsonb; denied boolean;
begin
 select * into f from prep_fixture;
 if not found then raise exception 'fixture_missing'; end if;
 result:=public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','resource_ready',f.resource_id,p_ready=>true);
 if not result @> jsonb_build_array(jsonb_build_object('resourceId',f.resource_id,'quickReady',true,'formats','[]'::jsonb)) then raise exception 'quick_ready_failed'; end if;
 perform public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','add_format',f.resource_id,a,'physical');
 perform public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','set_method',f.resource_id,a,p_method=>'purchase');
 perform public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','set_task',f.resource_id,a,p_task=>'purchase',p_progress=>'ordered');
 perform public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','add_format',f.resource_id,b,'audio');
 perform public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','set_method',f.resource_id,b,p_method=>'borrow');
 perform public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','set_task',f.resource_id,b,p_task=>'request',p_progress=>'requested');
 result:=public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','load');
 if not result @> jsonb_build_array(jsonb_build_object('resourceId',f.resource_id,'quickReady',false,'formats',jsonb_build_array(jsonb_build_object('id',a,'method','purchase','tasks',jsonb_build_array(jsonb_build_object('action','purchase','progress','ordered'))),jsonb_build_object('id',b,'method','borrow','tasks',jsonb_build_array(jsonb_build_object('action','request','progress','requested')))))) then raise exception 'independent_formats_failed'; end if;
 denied:=false;
 begin
 perform public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','set_task',f.resource_id,b,p_task=>'print',p_progress=>'ordered');
 exception when check_violation then denied:=true; end;
 if not denied then raise exception 'invalid_progress_allowed'; end if;
 denied:=false;
 begin
 perform public.demo_plan_book_preparation(f.auth_user_id,f.member_id,gen_random_uuid(),'2027-28','load');
 exception when raise_exception then denied:=sqlerrm='workspace_access_denied'; end;
 if not denied then raise exception 'workspace_check_failed'; end if;
 denied:=false;
 begin
 perform public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','add_format','not_confirmed',gen_random_uuid(),'pdf');
 exception when raise_exception then denied:=sqlerrm='book_not_confirmed'; end;
 if not denied then raise exception 'unconfirmed_book_allowed'; end if;
 perform public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','resource_ready',f.resource_id,p_ready=>true);
 result:=public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','set_task',f.resource_id,b,p_task=>'request',p_progress=>'received');
 if not result @> jsonb_build_array(jsonb_build_object('resourceId',f.resource_id,'quickReady',false,'formats',jsonb_build_array(jsonb_build_object('id',a,'ready',true),jsonb_build_object('id',b,'ready',false)))) then raise exception 'reopen_failed'; end if;
end;$test$;
reset role;
select not has_table_privilege('anon','public.plan_book_formats','SELECT') and not has_table_privilege('authenticated','public.plan_book_preparation_tasks','SELECT') and not has_function_privilege('authenticated','public.demo_plan_book_preparation(uuid,text,uuid,text,text,text,uuid,text,text,text,text,boolean)','EXECUTE') as browser_access_denied;
rollback;
