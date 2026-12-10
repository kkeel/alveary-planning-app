create table public.plan_overview_preferences (
  workspace_id uuid not null,
  year_plan_id uuid not null,
  member_id text not null check (member_id ~ '^([0-9a-f]{24}|mem_[A-Za-z0-9]{25})$'),
  show_checklist boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (year_plan_id, member_id),
  foreign key (year_plan_id, workspace_id) references public.workspace_year_plans(id, workspace_id) on delete cascade
);
create table public.plan_overview_checklist_items (
  workspace_id uuid not null,
  year_plan_id uuid not null,
  member_id text not null,
  task_key text not null check (task_key ~ '^[a-z][a-z0-9-]{0,39}:[a-z][a-z0-9-]{0,39}$'),
  accomplished boolean not null,
  updated_at timestamptz not null default now(),
  primary key (year_plan_id, member_id, task_key),
  foreign key (year_plan_id, member_id) references public.plan_overview_preferences(year_plan_id, member_id) on delete cascade,
  foreign key (year_plan_id, workspace_id) references public.workspace_year_plans(id, workspace_id) on delete cascade
);
alter table public.plan_overview_preferences enable row level security;
alter table public.plan_overview_checklist_items enable row level security;
revoke all on public.plan_overview_preferences, public.plan_overview_checklist_items from public, anon, authenticated;
grant select, insert, update on public.plan_overview_preferences, public.plan_overview_checklist_items to service_role;

create function public.demo_plan_overview(p_auth_user_id uuid, p_member_id text, p_workspace_id uuid, p_school_year text, p_action text, p_task_key text default null, p_value boolean default null)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_plan uuid;
  v_show boolean;
  v_done jsonb;
begin
  if current_user <> 'service_role' or p_auth_user_id is null or p_workspace_id is null or
     p_member_id is null or p_member_id !~ '^([0-9a-f]{24}|mem_[A-Za-z0-9]{25})$' or
     p_school_year is distinct from '2027-28' or p_action is null or
     p_action not in ('load','set_tracking','set_task') then raise exception 'invalid_request'; end if;
  if not exists (select 1 from public.member_identity_links where auth_user_id=p_auth_user_id and memberstack_member_id=p_member_id)
     or not exists (select 1 from public.workspace_memberships where workspace_id=p_workspace_id and auth_user_id=p_auth_user_id and role='family_owner' and status='active')
     or not exists (select 1 from public.workspaces where id=p_workspace_id and workspace_type='family') then raise exception 'workspace_denied'; end if;
  select id into v_plan from public.workspace_year_plans where workspace_id=p_workspace_id and school_year=p_school_year and plan_kind='demo';
  if v_plan is null then raise exception 'year_missing'; end if;
  if p_action <> 'load' then
    if p_value is null then raise exception 'invalid_value'; end if;
    insert into public.plan_overview_preferences(workspace_id,year_plan_id,member_id) values(p_workspace_id,v_plan,p_member_id) on conflict do nothing;
    if p_action='set_tracking' then
      update public.plan_overview_preferences set show_checklist=p_value,updated_at=now() where year_plan_id=v_plan and member_id=p_member_id;
    else
      if p_task_key is null or p_task_key !~ '^[a-z][a-z0-9-]{0,39}:[a-z][a-z0-9-]{0,39}$' then raise exception 'invalid_task'; end if;
      insert into public.plan_overview_checklist_items(workspace_id,year_plan_id,member_id,task_key,accomplished)
      values(p_workspace_id,v_plan,p_member_id,p_task_key,p_value)
      on conflict(year_plan_id,member_id,task_key) do update set accomplished=excluded.accomplished,updated_at=now();
    end if;
  end if;
  select show_checklist into v_show from public.plan_overview_preferences where year_plan_id=v_plan and member_id=p_member_id;
  select coalesce(jsonb_agg(task_key order by task_key),'[]'::jsonb) into v_done from public.plan_overview_checklist_items where year_plan_id=v_plan and member_id=p_member_id and accomplished;
  return jsonb_build_object('tracking',coalesce(v_show,false),'done',v_done);
end; $$;
revoke all on function public.demo_plan_overview(uuid,text,uuid,text,text,text,boolean) from public,anon,authenticated;
grant execute on function public.demo_plan_overview(uuid,text,uuid,text,text,text,boolean) to service_role;
