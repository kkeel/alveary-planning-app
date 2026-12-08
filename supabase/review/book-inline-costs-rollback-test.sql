create temporary table polish_fixture on commit drop as
select r.resource_id,r.workspace_id,m.auth_user_id,l.memberstack_member_id as member_id
from public.plan_book_resources r join public.workspace_year_plans y on y.id=r.year_plan_id and y.school_year='2027-28' and y.plan_kind='demo'
join public.workspace_memberships m on m.workspace_id=r.workspace_id and m.role='family_owner' and m.status='active'
join public.member_identity_links l on l.auth_user_id=m.auth_user_id
where public.demo_book_preparation_eligible(r.year_plan_id,r.workspace_id,r.resource_id) limit 1;
grant select on polish_fixture to service_role;
set local role service_role;
do $test$
declare f record; a uuid:=gen_random_uuid(); x jsonb; denied boolean:=false;
begin
 select * into strict f from polish_fixture;
 perform public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','add_default',f.resource_id,a);
 perform public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','format_ready',f.resource_id,a,p_ready=>true);
 x:=public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','set_cost',f.resource_id,a,'2','1850');
 if not x @> jsonb_build_array(jsonb_build_object('resourceId',f.resource_id,'formats',jsonb_build_array(jsonb_build_object('id',a,'quantity',2,'unitPriceCents',1850,'ready',true,'tasks',jsonb_build_array(jsonb_build_object('action','purchase','progress','pending')))))) then raise exception 'cost_save_failed'; end if;
 x:=public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','set_cost',f.resource_id,a,'1','0');
 if not x @> jsonb_build_array(jsonb_build_object('resourceId',f.resource_id,'formats',jsonb_build_array(jsonb_build_object('id',a,'quantity',1,'unitPriceCents',0,'ready',true)))) then raise exception 'zero_failed'; end if;
 x:=public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','set_cost',f.resource_id,a,'1',null);
 if not x @> jsonb_build_array(jsonb_build_object('resourceId',f.resource_id,'formats',jsonb_build_array(jsonb_build_object('id',a,'quantity',1,'unitPriceCents',null,'ready',true)))) then raise exception 'clear_failed'; end if;
 begin perform public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','set_cost',f.resource_id,a,'0','100'); exception when raise_exception then denied:=sqlerrm='invalid_cost'; end;
 if not denied then raise exception 'invalid_qty_accepted'; end if;
 denied:=false;
 begin perform public.demo_plan_book_preparation(f.auth_user_id,f.member_id,f.workspace_id,'2027-28','set_cost',f.resource_id,a,'1','-1'); exception when raise_exception then denied:=sqlerrm='invalid_cost'; end;
 if not denied then raise exception 'negative_cost_accepted'; end if;
end;$test$;
reset role;
select true as cost_tests_passed,not has_function_privilege('authenticated','public.demo_plan_book_preparation(uuid,text,uuid,text,text,text,uuid,text,text,text,text,boolean)','EXECUTE') as browser_access_denied;
rollback;