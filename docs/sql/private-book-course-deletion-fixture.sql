do $test$
declare w uuid; y uuid; c uuid; rid text;
begin
 select pc.workspace_id,pc.year_plan_id,pc.id into w,y,c from public.plan_course_choices pc where not pc.is_catalog_choice limit 1;
 if c is null then raise exception 'missing custom course fixture'; end if;
 insert into public.workspace_custom_resources(workspace_id,title) values(w,'Rollback deletion fixture') returning resource_id into rid;
 insert into public.workspace_library_resources(workspace_id,resource_id) values(w,rid);
 insert into public.plan_book_resources(year_plan_id,workspace_id,resource_id,status) values(y,w,rid,'have');
 insert into public.plan_book_preparation(year_plan_id,resource_id) values(y,rid);
 insert into public.plan_book_formats(year_plan_id,resource_id,format_id,format,method,paid,unit_price_cents) values(y,rid,gen_random_uuid(),'physical','purchase',true,2000);
 insert into public.plan_private_book_uses(year_plan_id,workspace_id,course_choice_id,resource_id) values(y,w,c,rid);
 delete from public.plan_course_choices where id=c;
 if exists(select 1 from public.plan_private_book_uses where course_choice_id=c) then raise exception 'course usage not removed'; end if;
 if not exists(select 1 from public.plan_book_formats where year_plan_id=y and resource_id=rid and paid) then raise exception 'paid record lost'; end if;
 if not exists(select 1 from public.workspace_custom_resources where workspace_id=w and resource_id=rid) or not exists(select 1 from public.workspace_library_resources where workspace_id=w and resource_id=rid) then raise exception 'library lost'; end if;
end $test$;
select 'course deletion removes uses and retains paid acquisition and library' as result;
