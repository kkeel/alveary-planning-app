CREATE OR REPLACE FUNCTION public.demo_plan_book_decisions(p_auth_user_id uuid, p_member_id text, p_workspace_id uuid, p_school_year text, p_action text, p_course_id text DEFAULT NULL::text, p_topic_id text DEFAULT NULL::text, p_resource_id text DEFAULT NULL::text, p_status text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 v_year uuid; v_release uuid; v_choice uuid; v_edition text;
 v_count int;
 v_prior text; v_format uuid; v_method text; v_task text;
begin
 if current_user <> 'service_role' or p_auth_user_id is null or p_workspace_id is null
   or p_member_id is null or p_member_id !~ '^([0-9a-f]{24}|mem_[A-Za-z0-9]{25})$'
   or p_school_year is distinct from '2027-28'
   or p_action is null or p_action not in ('load','set')
 then raise exception 'request_invalid'; end if;
 if not exists(select 1 from public.member_identity_links l
   where l.auth_user_id=p_auth_user_id and l.memberstack_member_id=p_member_id)
 or not exists(select 1 from public.workspace_memberships m
   where m.auth_user_id=p_auth_user_id and m.workspace_id=p_workspace_id
   and m.role='family_owner' and m.status='active')
 then raise exception 'workspace_access_denied'; end if;
 select y.id,y.catalog_release_id into v_year,v_release
 from public.workspace_year_plans y
 where y.workspace_id=p_workspace_id and y.school_year=p_school_year and y.plan_kind='demo';
 if v_year is null then raise exception 'year_plan_missing'; end if;
 if p_action='set' then
   if p_course_id is null or p_resource_id is null or p_status is null
     or p_status not in ('use','have','need','borrow','not_using','unreviewed')
   then raise exception 'invalid_book_decision'; end if;
   -- Serialize book writes without granting UPDATE on the year table.
   perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('book-plan:'||v_year::text,0));
   select c.id into v_choice from public.plan_course_choices c
   where c.workspace_id=p_workspace_id and c.year_plan_id=v_year
     and ((c.is_catalog_choice and c.catalog_release_id=v_release and c.source_plan_id=p_course_id) or (not c.is_catalog_choice and 'custom:'||c.custom_course_id::text=p_course_id)) and c.stage='planned'
   for update;
   if v_choice is null then raise exception 'course_not_planned'; end if;
   if exists(select 1 from public.plan_private_book_uses u
     where u.workspace_id=p_workspace_id and u.year_plan_id=v_year and u.course_choice_id=v_choice
       and u.topic_id=coalesce(p_topic_id,'') and u.resource_id=p_resource_id) then
     if p_topic_id is null then
       if not exists(select 1 from public.plan_course_students s join public.student_year_placements sp
       on sp.student_id=s.student_id and sp.year_plan_id=v_year and sp.workspace_id=p_workspace_id and sp.enrollment_status='active'
       where s.course_choice_id=v_choice and s.workspace_id=p_workspace_id) then raise exception 'book_context_not_assigned'; end if;
     elsif not exists(select 1 from public.plan_effective_student_topics t where t.workspace_id=p_workspace_id and t.year_plan_id=v_year and t.course_choice_id=v_choice and t.topic_source_plan_id=p_topic_id) then
       raise exception 'book_context_not_assigned';
     end if;
   else
   if p_topic_id is null then
     select count(*),min(e.source_edition_id) into v_count,v_edition
     from public.catalog_editions e where e.release_id=v_release and e.source_plan_id=p_course_id;
   else
     select count(distinct t.topic_source_edition_id),min(t.topic_source_edition_id)
       into v_count,v_edition
     from public.plan_effective_student_topics t
     where t.workspace_id=p_workspace_id and t.year_plan_id=v_year
       and t.course_choice_id=v_choice and t.catalog_release_id=v_release
       and t.topic_source_plan_id=p_topic_id;
   end if;
   if v_count<>1 then raise exception 'book_context_not_assigned'; end if;
   select count(*) into v_count
   from public.catalog_resource_assignments a
   join public.catalog_resource_assignment_items i using(release_id,source_assignment_id)
   where a.release_id=v_release and a.source_edition_id=v_edition and i.source_resource_id=p_resource_id;
   if v_count=0 then raise exception 'resource_not_in_context'; end if;
   end if;
   if p_status in ('use','have','need','borrow') then
     select status into v_prior from public.plan_book_resources where year_plan_id=v_year and resource_id=p_resource_id;
     insert into public.plan_book_resources(year_plan_id,workspace_id,resource_id,status)
     values(v_year,p_workspace_id,p_resource_id,p_status)
     on conflict(year_plan_id,resource_id) do update set status=excluded.status,updated_at=now();
   end if;
   if p_status in ('need','have','borrow') and v_prior is distinct from p_status then
     select f.format_id into v_format from public.plan_book_formats f
       where f.year_plan_id=v_year and f.resource_id=p_resource_id and not f.paid
       and (select count(*) from public.plan_book_formats x where x.year_plan_id=v_year and x.resource_id=p_resource_id)=1
       and not exists(select 1 from public.plan_book_preparation_tasks t where t.year_plan_id=v_year and t.resource_id=p_resource_id and t.format_id=f.format_id and t.action='purchase' and t.progress in ('ordered','received','backordered'));
     if v_format is not null then
       -- The release preview's smart acquisition hints are not yet stored in catalog_resources.
       -- Keep these release-specific print/save overrides aligned with book-smart-preparation.mjs.
       v_method:=case when p_status='have' then 'have' when p_status='borrow' then 'borrow'
         when p_resource_id in ('recaZX90J9bRIknvR','recbyQcu8CYQ478SF','rec9HMflB0EfvAPJA','recKwdPDUbF5uuOwJ','recVJmQVOA1fYbt86','rec0qYKNI6DXkMJsG','recklJ3E625hEdMpe','recyBtBWL6kS56Kj0','recVEPr0FnpBusDze','recHonPUUmiY4XWoX','rec4NBgKFSvbvQ6Fg','reczCuhchgXf2UEhq','recVZNv0SeFynKvfp','recWrXqdNGmfw5LSH','recz0tUwnuLzQIQwd','rec2uAkqcHxN2DrJo','recBxwOUejG2SFQvW','rec7JqjM91FOjaznM','recb6h0hzQI8qJzm0','rec5m12uZ8m2iPxC9','rec2j5Pf6M6HO8bJO','recB72tmRrLd89iqM','rechZXxHanjqW6dca','rec9sc0v5Jgme9BMc','recVBHkGlhz1Ar8CD','recLwUsRLZHUWFAyH','recyCN0r9PZJhHWi2','recDOMFvZmiMcopIr','rec1kRg5gNKaaCWx4','recuVOGrtRbGeTGXb','recPGaS9FvcmXpmXm','recoHdgBM4sIsv4Vu','recB0cs4ucnpjkHdZ') then 'print'
         when p_resource_id in ('recmpOJOxKQySUFSn','rec3jEEhC5onxLKac','rec8QqULFA3oJ4kNj','recYRK2gnDRLYmjFB','recYW2odR1bwcpfNU','receYc7NvsnpspzY1','recrDjwdQKmiCTep9','reck6tcBGSx95l5xm','reclGP6zUu7FK89A3','recfRaPiaOj8vRb60') then 'save'
         when p_resource_id in ('recU3NyN1GltNtnQa','recXcCKh36GPJN1CU','recziQr7wbmjLKj4y') then 'free'
         else 'purchase' end;
       v_task:=case v_method when 'have' then null when 'borrow' then 'request' else v_method end;
       delete from public.plan_book_preparation_tasks where year_plan_id=v_year and resource_id=p_resource_id and format_id=v_format;
       update public.plan_book_formats set method=case when v_method in ('print','save') then 'undecided' else v_method end,ready=false where year_plan_id=v_year and resource_id=p_resource_id and format_id=v_format;
       if v_task is not null then
         insert into public.plan_book_preparation_tasks(year_plan_id,resource_id,format_id,action,progress) values(v_year,p_resource_id,v_format,v_task,'pending');
       end if;
       update public.plan_book_preparation set quick_ready=false,revision=revision+1 where year_plan_id=v_year and resource_id=p_resource_id;
     elsif not exists(select 1 from public.plan_book_formats where year_plan_id=v_year and resource_id=p_resource_id) then
       update public.plan_book_preparation set quick_ready=false,revision=revision+1 where year_plan_id=v_year and resource_id=p_resource_id and quick_ready;
     end if;
   end if;
   if p_status='have' then
     insert into public.workspace_library_resources(workspace_id,resource_id,collection_status)
     values(p_workspace_id,p_resource_id,'owned')
     on conflict(workspace_id,resource_id) do update set collection_status='owned';
   end if;
   -- Clear is a local explicit unreviewed override, not deletion of another
   -- course's shared acquisition decision. Optional/choice uses need include.
   insert into public.plan_book_contexts(course_choice_id,workspace_id,topic_id,resource_id,decision)
   values(v_choice,p_workspace_id,coalesce(p_topic_id,''),p_resource_id,
      case when p_status in ('not_using','unreviewed') then p_status else 'include' end)
   on conflict(course_choice_id,topic_id,resource_id) do update set decision=excluded.decision;
 end if;
 return jsonb_build_object(
 'resources',coalesce((select jsonb_agg(jsonb_build_object('resourceId',r.resource_id,'status',r.status))
   from public.plan_book_resources r where r.year_plan_id=v_year and r.workspace_id=p_workspace_id),'[]'::jsonb),
 'contexts',coalesce((select jsonb_agg(jsonb_build_object('courseId',coalesce(c.source_plan_id,'custom:'||c.custom_course_id::text),'topicId',nullif(b.topic_id,''),'resourceId',b.resource_id,'decision',b.decision))
   from public.plan_book_contexts b join public.plan_course_choices c on c.id=b.course_choice_id and c.workspace_id=b.workspace_id
   where c.year_plan_id=v_year and c.workspace_id=p_workspace_id),'[]'::jsonb));
end;
$function$;

CREATE OR REPLACE FUNCTION public.demo_plan_book_preparation(p_auth_user_id uuid, p_member_id text, p_workspace_id uuid, p_school_year text, p_action text, p_resource_id text DEFAULT NULL::text, p_format_id uuid DEFAULT NULL::uuid, p_format text DEFAULT NULL::text, p_method text DEFAULT NULL::text, p_task text DEFAULT NULL::text, p_progress text DEFAULT NULL::text, p_ready boolean DEFAULT NULL::boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 v_year uuid;
 v_task text;
 v_method text;
 v_purpose text;
 v_school boolean;
begin
 -- Reuse the existing identity, owner, year, and service-role checks.
 perform public.demo_plan_book_decisions(p_auth_user_id,p_member_id,p_workspace_id,p_school_year,'load');
 select y.id into v_year from public.workspace_year_plans y
 where y.workspace_id=p_workspace_id and y.school_year=p_school_year and y.plan_kind='demo';
 if v_year is null or p_action is null or p_action not in ('load','set_paid','set_cost','ensure_smart','add_smart','add_format','add_default','set_format','replace_task','remove_format','set_method','set_task','remove_task','format_ready','resource_ready') then raise exception 'invalid_preparation_action'; end if;
 if p_action<>'load' then
   perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('book-plan:'||v_year::text,0));
   v_school:=exists(select 1 from public.demo_effective_school_book_uses(v_year,p_workspace_id) u where u.resource_id=p_resource_id);
   v_purpose:=case when v_school then 'school' else 'library' end;
   if exists(select 1 from public.workspace_library_resources l where l.workspace_id=p_workspace_id and l.resource_id=p_resource_id) then
     insert into public.plan_book_resources(year_plan_id,workspace_id,resource_id,status) values(v_year,p_workspace_id,p_resource_id,'use') on conflict(year_plan_id,resource_id) do nothing;
   end if;
   if not exists(select 1 from public.plan_book_resources r where r.year_plan_id=v_year and r.workspace_id=p_workspace_id and r.resource_id=p_resource_id)
   then raise exception 'book_not_confirmed'; end if;
   if not public.demo_book_preparation_eligible(v_year,p_workspace_id,p_resource_id) then raise exception 'book_not_active'; end if;
   if p_action in ('set_paid','format_ready','resource_ready') and p_ready is null then raise exception 'ready_required'; end if;
   insert into public.plan_book_preparation(year_plan_id,resource_id) values(v_year,p_resource_id) on conflict do nothing;
   if p_action in ('ensure_smart','add_smart') then
     if p_format_id is null or p_format is null or p_format not in ('physical','ebook','audio','pdf','unspecified') or p_method is null or p_method not in ('purchase','have','borrow','save','print','free') then raise exception 'invalid_smart_default'; end if;
     if p_action='ensure_smart' and (exists(select 1 from public.plan_book_formats where year_plan_id=v_year and resource_id=p_resource_id) or exists(select 1 from public.plan_book_preparation where year_plan_id=v_year and resource_id=p_resource_id and quick_ready)) then
       return public.demo_plan_book_preparation(p_auth_user_id,p_member_id,p_workspace_id,p_school_year,'load');
     end if;
     v_method:=case when p_method in ('save','print') then 'undecided' else p_method end;
     v_task:=case when p_method='borrow' then 'request' when p_method='have' then null else p_method end;
     insert into public.plan_book_formats(year_plan_id,resource_id,format_id,format,method,purchase_purpose) values(v_year,p_resource_id,p_format_id,p_format,v_method,v_purpose);
     if v_task is not null then
       insert into public.plan_book_preparation_tasks(year_plan_id,resource_id,format_id,action,progress) values(v_year,p_resource_id,p_format_id,v_task,'pending');
     end if;
   elsif p_action='add_default' then
     insert into public.plan_book_formats(year_plan_id,resource_id,format_id,format,method,purchase_purpose) values(v_year,p_resource_id,p_format_id,'physical','purchase',v_purpose);
     insert into public.plan_book_preparation_tasks(year_plan_id,resource_id,format_id,action,progress) values(v_year,p_resource_id,p_format_id,'purchase','pending');
   elsif p_action='add_format' then
     if p_format_id is null or p_format is null or p_format not in ('physical','ebook','audio','pdf','unspecified') then raise exception 'invalid_format'; end if;
     insert into public.plan_book_formats(year_plan_id,resource_id,format_id,format,purchase_purpose) values(v_year,p_resource_id,p_format_id,p_format,v_purpose);
   elsif p_action='resource_ready' then
     update public.plan_book_formats set ready=p_ready where year_plan_id=v_year and resource_id=p_resource_id;
   else
     if not exists(select 1 from public.plan_book_formats f where f.year_plan_id=v_year and f.resource_id=p_resource_id and f.format_id=p_format_id) then raise exception 'format_not_found'; end if;
     if p_action='remove_format' then
       delete from public.plan_book_formats where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
     elsif p_action='set_paid' then
       if not exists(select 1 from public.plan_book_formats f where f.year_plan_id=v_year and f.resource_id=p_resource_id and f.format_id=p_format_id and (f.method='purchase' or exists(select 1 from public.plan_book_preparation_tasks t where t.year_plan_id=f.year_plan_id and t.resource_id=f.resource_id and t.format_id=f.format_id and t.action='purchase'))) then raise exception 'not_purchase'; end if;
       update public.plan_book_formats set paid=p_ready where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
     elsif p_action='set_cost' then
       if p_format is null or p_format !~ '^[0-9]{1,3}$' or p_format::integer not between 1 and 999 or (p_method is not null and (p_method !~ '^[0-9]{1,8}$' or p_method::integer not between 0 and 99999999)) then raise exception 'invalid_cost'; end if;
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
       update public.plan_book_formats set method=v_method,ready=false,paid=case when v_task='purchase' and p_task='purchase' then paid else false end where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
     elsif p_action='set_method' then
       if p_method is null or p_method not in ('undecided','have','purchase','borrow','free') then raise exception 'invalid_method'; end if;
       update public.plan_book_formats set method=p_method,ready=false,paid=case when p_method='purchase' then paid else false end where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
     elsif p_action='set_task' then
       if exists(select 1 from public.plan_book_preparation_tasks where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id and action<>p_task) then raise exception 'one_task_per_format'; end if;
       insert into public.plan_book_preparation_tasks(year_plan_id,resource_id,format_id,action,progress) values(v_year,p_resource_id,p_format_id,p_task,p_progress)
       on conflict(year_plan_id,resource_id,format_id,action) do update set progress=excluded.progress;
       update public.plan_book_formats set ready=false,paid=case when p_task<>'purchase' then false when p_progress in ('ordered','received') then true when p_progress in ('pending','in-cart') then false else paid end where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
     elsif p_action='remove_task' then
       delete from public.plan_book_preparation_tasks where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id and action=p_task;
       update public.plan_book_formats set ready=false,paid=case when p_task='purchase' then false else paid end where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
     elsif p_action='format_ready' then
       update public.plan_book_formats set ready=p_ready where year_plan_id=v_year and resource_id=p_resource_id and format_id=p_format_id;
     end if;
   end if;
   if p_action='set_task' and p_task='purchase' and p_progress='received' then
     insert into public.workspace_library_resources(workspace_id,resource_id,collection_status) values(p_workspace_id,p_resource_id,'owned')
     on conflict(workspace_id,resource_id) do update set collection_status='owned';
   elsif p_action='set_task' and p_task='request' and p_progress='received' then
     insert into public.workspace_library_resources(workspace_id,resource_id,collection_status) values(p_workspace_id,p_resource_id,'borrowed')
     on conflict(workspace_id,resource_id) do update set collection_status=case when workspace_library_resources.collection_status='owned' then 'owned' else 'borrowed' end;
   end if;
   -- Explicit Ready can bypass task tracking without inventing completed tasks.
   -- Any subsequent edit reopens readiness; existing other-format readiness stays.
   update public.plan_book_preparation set quick_ready=case when p_action in ('set_cost','set_paid') then quick_ready else (p_action='resource_ready' and p_ready is true) end,revision=revision+1
    where year_plan_id=v_year and resource_id=p_resource_id;
   if v_school and p_action in ('set_task','format_ready','resource_ready','remove_format')
     and (exists(select 1 from public.plan_book_preparation where year_plan_id=v_year and resource_id=p_resource_id and quick_ready)
       or (exists(select 1 from public.plan_book_formats where year_plan_id=v_year and resource_id=p_resource_id)
         and not exists(select 1 from public.plan_book_formats f where f.year_plan_id=v_year and f.resource_id=p_resource_id and not f.ready
           and not exists(select 1 from public.plan_book_preparation_tasks t where t.year_plan_id=f.year_plan_id and t.resource_id=f.resource_id and t.format_id=f.format_id and t.progress in ('received','saved','printed')))))
   then
     update public.plan_book_resources r set status=case when r.status='borrow' or exists(select 1 from public.plan_book_formats f where f.year_plan_id=v_year and f.resource_id=p_resource_id and (f.method='borrow' or exists(select 1 from public.plan_book_preparation_tasks t where t.year_plan_id=f.year_plan_id and t.resource_id=f.resource_id and t.format_id=f.format_id and t.action='request'))) then 'borrow' else 'have' end,updated_at=now()
       where r.year_plan_id=v_year and r.workspace_id=p_workspace_id and r.resource_id=p_resource_id and r.status in ('use','need','have','borrow');
   end if;
 end if;
 return coalesce((select jsonb_agg(jsonb_build_object(
 'resourceId',r.resource_id,'quickReady',r.quick_ready,'revision',r.revision,
 'formats',coalesce((select jsonb_agg(jsonb_build_object('id',f.format_id,'format',f.format,'method',f.method,'ready',f.ready,'quantity',f.quantity,'unitPriceCents',f.unit_price_cents,'paid',f.paid,
 'tasks',coalesce((select jsonb_agg(jsonb_build_object('action',t.action,'progress',t.progress) order by t.action) from public.plan_book_preparation_tasks t where t.year_plan_id=f.year_plan_id and t.resource_id=f.resource_id and t.format_id=f.format_id),'[]'::jsonb)) order by f.insertion_order,f.format_id) from public.plan_book_formats f where f.year_plan_id=r.year_plan_id and f.resource_id=r.resource_id),'[]'::jsonb)
 ) order by r.resource_id) from public.plan_book_preparation r where r.year_plan_id=v_year and public.demo_book_preparation_eligible(v_year,p_workspace_id,r.resource_id)),'[]'::jsonb);
end;
$function$;
