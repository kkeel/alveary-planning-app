begin;
alter table public.plan_book_formats add column if not exists unit_price_cents integer check (unit_price_cents between 0 and 99999999);
create or replace function public.demo_plan_book_preparation(
 p_auth_user_id uuid,p_member_id text,p_workspace_id uuid,p_school_year text,
 p_action text,p_resource_id text default null,p_format_id uuid default null,
 p_format text default null,p_method text default null,p_task text default null,
 p_progress text default null,p_ready boolean default null
) returns jsonb language plpgsql security invoker set search_path=''
as $function$
declare
 v_year uuid;
 v_task text;
 v_method text;
begin
 -- Reuse the existing identity, owner, year, and service-role checks.
 perform public.demo_plan_book_decisions(p_auth_user_id,p_member_id,p_workspace_id,p_school_year,'load');
 select y.id into v_year from public.workspace_year_plans y
 where y.workspace_id=p_workspace_id and y.school_year=p_school_year and y.plan_kind='demo';
 if v_year is null or p_action is null or p_action not in ('load','set_cost','ensure_smart','add_smart','add_format','add_default','set_format','replace_task','remove_format','set_method','set_task','remove_task','format_ready','resource_ready') then raise exception 'invalid_preparation_action'; end if;
 if p_action<>'load' then
   perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('book-plan:'||v_year::text,0));
   if not exists(select 1 from public.plan_book_resources r where r.year_plan_id=v_year and r.workspace_id=p_workspace_id and r.resource_id=p_resource_id)
   then raise exception 'book_not_confirmed'; end if;
   if not public.demo_book_preparation_eligible(v_year,p_workspace_id,p_resource_id) then raise exception 'book_not_active'; end if;
   if p_action in ('format_ready','resource_ready') and p_ready is null then raise exception 'ready_required'; end if;
   insert into public.plan_book_preparation(year_plan_id,resource_id) values(v_year,p_resource_id) on conflict do nothing;
   if p_action in ('ensure_smart','add_smart') then
     if p_format_id is null or p_format is null or p_format not in ('physical','ebook','audio','pdf','unspecified') or p_method is null or p_method not in ('purchase','have','borrow','save','print','free') then raise exception 'invalid_smart_default'; end if;
     if p_action='ensure_smart' and (exists(select 1 from public.plan_book_formats where year_plan_id=v_year and resource_id=p_resource_id) or exists(select 1 from public.plan_book_preparation where year_plan_id=v_year and resource_id=p_resource_id and quick_ready)) then
       return public.demo_plan_book_preparation(p_auth_user_id,p_member_id,p_workspace_id,p_school_year,'load');
     end if;
     v_method:=case when p_method in ('save','print') then 'undecided' else p_method end;
     v_task:=case when p_method='borrow' then 'request' when p_method='have' then null else p_method end;
     insert into public.plan_book_formats(year_plan_id,resource_id,format_id,format,method) values(v_year,p_resource_id,p_format_id,p_format,v_method);
     if v_task is not null then
       insert into public.plan_book_preparation_tasks(year_plan_id,resource_id,format_id,action,progress) values(v_year,p_resource_id,p_format_id,v_task,'pending');
     end if;
   elsif p_action='add_default' then
     insert into public.plan_book_formats(year_plan_id,resource_id,format_id,format,method) values(v_year,p_resource_id,p_format_id,'physical','purchase');
     insert into public.plan_book_preparation_tasks(year_plan_id,resource_id,format_id,action,progress) values(v_year,p_resource_id,p_format_id,'purchase','pending');
   elsif p_action='add_format' then
     if p_format_id is null or p_format is null or p_format not in ('physical','ebook','audio','pdf','unspecified') then raise exception 'invalid_format'; end if;
     insert into public.plan_book_formats(year_plan_id,resource_id,format_id,format) values(v_year,p_resource_id,p_format_id,p_format);
   elsif p_action='resource_ready' then
     update public.plan_book_formats set ready=p_ready where year_plan_id=v_year and resource_id=p_resource_id;
   else
     if not exists(select 1 from public.plan_book_formats f where f.year_plan_id=v_year and f.resource_id=p_resource_id and f.format_id=p_format_id) then raise exception 'format_not_found'; end if;
     if p_action='remove_format' then
       delete from public.plan_book_formats where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
     elsif p_action='set_cost' then
       if p_format is null or p_format !~ '^[0-9]{1,3}
       if p_format is null or p_format not in ('physical','ebook','audio','pdf','unspecified') then raise exception 'invalid_format'; end if;
       update public.plan_book_formats set format=p_format,ready=false where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
     elsif p_action='replace_task' then
       -- p_task is the previous task, or null for a method-only line.
       if p_method is null or p_method not in ('purchase','borrow','request','save','print','have','free','undecided') then raise exception 'invalid_method'; end if;
       if p_task is not null and not exists(select 1 from public.plan_book_preparation_tasks where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id and action=p_task) then raise exception 'task_not_found'; end if;
       v_task:=case when p_method='borrow' then 'request' when p_method in ('purchase','request','save','print','free') then p_method else null end;
       select method into v_method from public.plan_book_formats where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
       v_method:=case when p_method in ('borrow','purchase','have','free','undecided') then p_method when p_method='request' then 'borrow' when p_task='purchase' or (p_task='request' and v_method='borrow') then 'undecided' else v_method end;
       if v_task is distinct from p_task then
         delete from public.plan_book_preparation_tasks where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id and action=p_task;
         if v_task is not null then
           insert into public.plan_book_preparation_tasks(year_plan_id,resource_id,format_id,action,progress) values(v_year,p_resource_id,p_format_id,v_task,'pending') on conflict do nothing;
         end if;
       end if;
       update public.plan_book_formats set method=v_method,ready=false where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
     elsif p_action='set_method' then
       if p_method is null or p_method not in ('undecided','have','purchase','borrow','free') then raise exception 'invalid_method'; end if;
       update public.plan_book_formats set method=p_method,ready=false where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
     elsif p_action='set_task' then
       if exists(select 1 from public.plan_book_preparation_tasks where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id and action<>p_task) then raise exception 'one_task_per_format'; end if;
       insert into public.plan_book_preparation_tasks(year_plan_id,resource_id,format_id,action,progress) values(v_year,p_resource_id,p_format_id,p_task,p_progress)
       on conflict(year_plan_id,resource_id,format_id,action) do update set progress=excluded.progress;
       update public.plan_book_formats set ready=false where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
     elsif p_action='remove_task' then
       delete from public.plan_book_preparation_tasks where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id and action=p_task;
       update public.plan_book_formats set ready=false where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
     elsif p_action='format_ready' then
       update public.plan_book_formats set ready=p_ready where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
     end if;
   end if;
   -- Explicit Ready can bypass task tracking without inventing completed tasks.
   -- Any subsequent edit reopens readiness; existing other-format readiness stays.
   update public.plan_book_preparation set quick_ready=case when p_action='set_cost' then quick_ready else (p_action='resource_ready' and p_ready is true) end,revision=revision+1
    where year_plan_id=v_year and resource_id=p_resource_id;
 end if;
 return coalesce((select jsonb_agg(jsonb_build_object(
 'resourceId',r.resource_id,'quickReady',r.quick_ready,'revision',r.revision,
 'formats',coalesce((select jsonb_agg(jsonb_build_object('id',f.format_id,'format',f.format,'method',f.method,'ready',f.ready,'quantity',f.quantity,'unitPriceCents',f.unit_price_cents,
 'tasks',coalesce((select jsonb_agg(jsonb_build_object('action',t.action,'progress',t.progress) order by t.action) from public.plan_book_preparation_tasks t where t.year_plan_id=f.year_plan_id and t.resource_id=f.resource_id and t.format_id=f.format_id),'[]'::jsonb)) order by f.insertion_order,f.format_id) from public.plan_book_formats f where f.year_plan_id=r.year_plan_id and f.resource_id=r.resource_id),'[]'::jsonb)
 ) order by r.resource_id) from public.plan_book_preparation r where r.year_plan_id=v_year and public.demo_book_preparation_eligible(v_year,p_workspace_id,r.resource_id)),'[]'::jsonb);
end;
$function$;
revoke all on function public.demo_plan_book_preparation(uuid,text,uuid,text,text,text,uuid,text,text,text,text,boolean) from public,anon,authenticated;
grant execute on function public.demo_plan_book_preparation(uuid,text,uuid,text,text,text,uuid,text,text,text,text,boolean) to service_role;
commit;
 or p_format::integer not between 1 and 999 or (p_method is not null and p_method !~ '^[0-9]{1,8}
       if p_format is null or p_format not in ('physical','ebook','audio','pdf','unspecified') then raise exception 'invalid_format'; end if;
       update public.plan_book_formats set format=p_format,ready=false where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
     elsif p_action='replace_task' then
       -- p_task is the previous task, or null for a method-only line.
       if p_method is null or p_method not in ('purchase','borrow','request','save','print','have','free','undecided') then raise exception 'invalid_method'; end if;
       if p_task is not null and not exists(select 1 from public.plan_book_preparation_tasks where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id and action=p_task) then raise exception 'task_not_found'; end if;
       v_task:=case when p_method='borrow' then 'request' when p_method in ('purchase','request','save','print','free') then p_method else null end;
       select method into v_method from public.plan_book_formats where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
       v_method:=case when p_method in ('borrow','purchase','have','free','undecided') then p_method when p_method='request' then 'borrow' when p_task='purchase' or (p_task='request' and v_method='borrow') then 'undecided' else v_method end;
       if v_task is distinct from p_task then
         delete from public.plan_book_preparation_tasks where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id and action=p_task;
         if v_task is not null then
           insert into public.plan_book_preparation_tasks(year_plan_id,resource_id,format_id,action,progress) values(v_year,p_resource_id,p_format_id,v_task,'pending') on conflict do nothing;
         end if;
       end if;
       update public.plan_book_formats set method=v_method,ready=false where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
     elsif p_action='set_method' then
       if p_method is null or p_method not in ('undecided','have','purchase','borrow','free') then raise exception 'invalid_method'; end if;
       update public.plan_book_formats set method=p_method,ready=false where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
     elsif p_action='set_task' then
       if exists(select 1 from public.plan_book_preparation_tasks where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id and action<>p_task) then raise exception 'one_task_per_format'; end if;
       insert into public.plan_book_preparation_tasks(year_plan_id,resource_id,format_id,action,progress) values(v_year,p_resource_id,p_format_id,p_task,p_progress)
       on conflict(year_plan_id,resource_id,format_id,action) do update set progress=excluded.progress;
       update public.plan_book_formats set ready=false where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
     elsif p_action='remove_task' then
       delete from public.plan_book_preparation_tasks where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id and action=p_task;
       update public.plan_book_formats set ready=false where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
     elsif p_action='format_ready' then
       update public.plan_book_formats set ready=p_ready where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
     end if;
   end if;
   -- Explicit Ready can bypass task tracking without inventing completed tasks.
   -- Any subsequent edit reopens readiness; existing other-format readiness stays.
   update public.plan_book_preparation set quick_ready=(p_action='resource_ready' and p_ready is true),revision=revision+1
    where year_plan_id=v_year and resource_id=p_resource_id;
 end if;
 return coalesce((select jsonb_agg(jsonb_build_object(
 'resourceId',r.resource_id,'quickReady',r.quick_ready,'revision',r.revision,
 'formats',coalesce((select jsonb_agg(jsonb_build_object('id',f.format_id,'format',f.format,'method',f.method,'ready',f.ready,'quantity',f.quantity,
 'tasks',coalesce((select jsonb_agg(jsonb_build_object('action',t.action,'progress',t.progress) order by t.action) from public.plan_book_preparation_tasks t where t.year_plan_id=f.year_plan_id and t.resource_id=f.resource_id and t.format_id=f.format_id),'[]'::jsonb)) order by f.insertion_order,f.format_id) from public.plan_book_formats f where f.year_plan_id=r.year_plan_id and f.resource_id=r.resource_id),'[]'::jsonb)
 ) order by r.resource_id) from public.plan_book_preparation r where r.year_plan_id=v_year and public.demo_book_preparation_eligible(v_year,p_workspace_id,r.resource_id)),'[]'::jsonb);
end;
$function$;
revoke all on function public.demo_plan_book_preparation(uuid,text,uuid,text,text,text,uuid,text,text,text,text,boolean) from public,anon,authenticated;
grant execute on function public.demo_plan_book_preparation(uuid,text,uuid,text,text,text,uuid,text,text,text,text,boolean) to service_role;
commit;
) then raise exception 'invalid_cost'; end if;
       update public.plan_book_formats set quantity=p_format::integer,unit_price_cents=p_method::integer where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
     elsif p_action='set_format' then
       if p_format is null or p_format not in ('physical','ebook','audio','pdf','unspecified') then raise exception 'invalid_format'; end if;
       update public.plan_book_formats set format=p_format,ready=false where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
     elsif p_action='replace_task' then
       -- p_task is the previous task, or null for a method-only line.
       if p_method is null or p_method not in ('purchase','borrow','request','save','print','have','free','undecided') then raise exception 'invalid_method'; end if;
       if p_task is not null and not exists(select 1 from public.plan_book_preparation_tasks where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id and action=p_task) then raise exception 'task_not_found'; end if;
       v_task:=case when p_method='borrow' then 'request' when p_method in ('purchase','request','save','print','free') then p_method else null end;
       select method into v_method from public.plan_book_formats where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
       v_method:=case when p_method in ('borrow','purchase','have','free','undecided') then p_method when p_method='request' then 'borrow' when p_task='purchase' or (p_task='request' and v_method='borrow') then 'undecided' else v_method end;
       if v_task is distinct from p_task then
         delete from public.plan_book_preparation_tasks where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id and action=p_task;
         if v_task is not null then
           insert into public.plan_book_preparation_tasks(year_plan_id,resource_id,format_id,action,progress) values(v_year,p_resource_id,p_format_id,v_task,'pending') on conflict do nothing;
         end if;
       end if;
       update public.plan_book_formats set method=v_method,ready=false where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
     elsif p_action='set_method' then
       if p_method is null or p_method not in ('undecided','have','purchase','borrow','free') then raise exception 'invalid_method'; end if;
       update public.plan_book_formats set method=p_method,ready=false where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
     elsif p_action='set_task' then
       if exists(select 1 from public.plan_book_preparation_tasks where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id and action<>p_task) then raise exception 'one_task_per_format'; end if;
       insert into public.plan_book_preparation_tasks(year_plan_id,resource_id,format_id,action,progress) values(v_year,p_resource_id,p_format_id,p_task,p_progress)
       on conflict(year_plan_id,resource_id,format_id,action) do update set progress=excluded.progress;
       update public.plan_book_formats set ready=false where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
     elsif p_action='remove_task' then
       delete from public.plan_book_preparation_tasks where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id and action=p_task;
       update public.plan_book_formats set ready=false where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
     elsif p_action='format_ready' then
       update public.plan_book_formats set ready=p_ready where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
     end if;
   end if;
   -- Explicit Ready can bypass task tracking without inventing completed tasks.
   -- Any subsequent edit reopens readiness; existing other-format readiness stays.
   update public.plan_book_preparation set quick_ready=(p_action='resource_ready' and p_ready is true),revision=revision+1
    where year_plan_id=v_year and resource_id=p_resource_id;
 end if;
 return coalesce((select jsonb_agg(jsonb_build_object(
 'resourceId',r.resource_id,'quickReady',r.quick_ready,'revision',r.revision,
 'formats',coalesce((select jsonb_agg(jsonb_build_object('id',f.format_id,'format',f.format,'method',f.method,'ready',f.ready,'quantity',f.quantity,
 'tasks',coalesce((select jsonb_agg(jsonb_build_object('action',t.action,'progress',t.progress) order by t.action) from public.plan_book_preparation_tasks t where t.year_plan_id=f.year_plan_id and t.resource_id=f.resource_id and t.format_id=f.format_id),'[]'::jsonb)) order by f.insertion_order,f.format_id) from public.plan_book_formats f where f.year_plan_id=r.year_plan_id and f.resource_id=r.resource_id),'[]'::jsonb)
 ) order by r.resource_id) from public.plan_book_preparation r where r.year_plan_id=v_year and public.demo_book_preparation_eligible(v_year,p_workspace_id,r.resource_id)),'[]'::jsonb);
end;
$function$;
revoke all on function public.demo_plan_book_preparation(uuid,text,uuid,text,text,text,uuid,text,text,text,text,boolean) from public,anon,authenticated;
grant execute on function public.demo_plan_book_preparation(uuid,text,uuid,text,text,text,uuid,text,text,text,text,boolean) to service_role;
commit;
