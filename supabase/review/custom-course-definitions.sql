create table public.plan_custom_courses (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null,
 year_plan_id uuid not null,
 title text not null check (length(btrim(title)) between 1 and 300),
 subject text not null check (subject in ('Literature','Math','Architecture','Modern Language','Music','Physical Education','Science','Art','Bible','Citizenship','English','Geography','History','Latin','Life Skills','Other')),
 grades integer[] not null default '{}' check (array_position(grades,null) is null and grades <@ array[0,1,2,3,4,5,6,7,8,9,10,11,12] and cardinality(grades)<=13 and coalesce(array_ndims(grades),1)=1),
 description text check (length(description)<=20000),
 tips text check (length(tips)<=20000),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(id,year_plan_id,workspace_id),
 foreign key(year_plan_id,workspace_id) references public.workspace_year_plans(id,workspace_id) on delete cascade
);
create index plan_custom_courses_year_workspace_idx on public.plan_custom_courses(year_plan_id,workspace_id);
create table public.plan_custom_course_schedules (
 id uuid primary key default gen_random_uuid(),
 custom_course_id uuid not null,
 year_plan_id uuid not null,
 workspace_id uuid not null,
 display_order integer not null default 0 check (display_order>=0),
 sessions_per_week integer check (sessions_per_week>0),
 weekly_plus boolean not null default false check (not weekly_plus or sessions_per_week is not null),
 minutes_per_session integer check (minutes_per_session>0),
 minutes_plus boolean not null default false check (not minutes_plus or minutes_per_session is not null),
 lesson_period text check (lesson_period in ('*','_','*or_')),
 teacher_attention text check (teacher_attention in ('🅃','⬔','☐')),
 grade_band text check (length(grade_band)<=100),
 extra_note text check (length(extra_note)<=2000),
 foreign key(custom_course_id,year_plan_id,workspace_id) references public.plan_custom_courses(id,year_plan_id,workspace_id) on delete cascade
);
create index plan_custom_course_schedules_parent_idx on public.plan_custom_course_schedules(custom_course_id,year_plan_id,workspace_id);
alter table public.plan_custom_courses enable row level security;
alter table public.plan_custom_course_schedules enable row level security;
revoke all on public.plan_custom_courses,public.plan_custom_course_schedules from public,anon,authenticated,service_role;
grant select,insert,update,delete on public.plan_custom_courses,public.plan_custom_course_schedules to service_role;
