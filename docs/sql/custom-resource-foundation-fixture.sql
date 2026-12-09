-- Run inside candidate transaction before rollback. Uses existing development course choices without changing them.
do $test$
declare w uuid; y uuid; c1 uuid; c2 uuid; other_w uuid; rid text; n int;
begin
 select c.workspace_id,c.year_plan_id,c.id into w,y,c1 from public.plan_course_choices c where not c.is_catalog_choice and exists(select 1 from public.plan_course_choices a where a.year_plan_id=c.year_plan_id and a.is_catalog_choice) limit 1;
 if c1 is null then raise exception 'no mixed course fixture'; end if;
 select id into c2 from public.plan_course_choices where year_plan_id=y and is_catalog_choice limit 1;
 select id into other_w from public.workspaces where id<>w limit 1;
 insert into public.workspace_custom_resources(workspace_id,title) values(w,'Rollback test book') returning resource_id into rid;
 insert into public.plan_book_resources(year_plan_id,workspace_id,resource_id,status) values(y,w,rid,'need');
 insert into public.plan_private_book_uses(year_plan_id,workspace_id,course_choice_id,resource_id) values(y,w,c1,rid),(y,w,c2,rid);
 insert into public.plan_book_preparation(year_plan_id,resource_id) values(y,rid);
 insert into public.plan_book_formats(year_plan_id,resource_id,format_id,format,method,quantity,unit_price_cents,purchase_purpose) values(y,rid,gen_random_uuid(),'physical','purchase',1,2000,'school');
 select count(*) into n from public.plan_private_book_uses where resource_id=rid;
 if n<>2 then raise exception 'expected two uses'; end if;
 select count(*) into n from public.plan_book_formats where year_plan_id=y and resource_id=rid;
 if n<>1 then raise exception 'duplicate acquisition'; end if;
 begin
 insert into public.plan_private_book_uses(year_plan_id,workspace_id,course_choice_id,resource_id) values(y,w,c1,rid);
 raise exception 'duplicate use accepted'; exception when unique_violation then null; end;
 if other_w is null then raise exception 'no second workspace'; end if;
 begin
 insert into public.workspace_library_resources(workspace_id,resource_id) values(other_w,rid);
 raise exception 'cross-workspace custom book accepted'; exception when foreign_key_violation then null; end;
 insert into public.workspace_library_resources(workspace_id,resource_id) values(w,rid);
 delete from public.plan_private_book_uses where resource_id=rid;
 if not exists(select 1 from public.plan_book_formats where year_plan_id=y and resource_id=rid and unit_price_cents=2000) then raise exception 'acquisition lost'; end if;
 if not exists(select 1 from public.workspace_custom_resources where resource_id=rid) then raise exception 'book lost'; end if;
end $test$;
select 'mixed uses, duplicate rejection, shared acquisition, workspace isolation, removal retention passed' as result;
