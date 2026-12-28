-- Reviewed source for the CLI-generated working-schedule migration. Do not apply until approved.
-- One mutable draft per existing family year plan, separate from curriculum/sample/tracker data.
create table public.plan_working_schedules (
  year_plan_id uuid primary key,
  workspace_id uuid not null,
  revision integer not null check (revision > 0),
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object' and snapshot @> '{"version":1}'::jsonb and octet_length(snapshot::text) <= 2000000),
  last_write_id uuid not null,
  updated_at timestamptz not null default now(),
  foreign key (year_plan_id, workspace_id) references public.workspace_year_plans(id, workspace_id) on delete restrict
);
alter table public.plan_working_schedules enable row level security;
revoke all on table public.plan_working_schedules from public, anon, authenticated;
grant select, insert, update on table public.plan_working_schedules to service_role;
-- No client policies/grants. The Edge Function verifies membership and derives workspace/year
-- server-side. The revision predicate on UPDATE and unique primary key on INSERT are atomic.

