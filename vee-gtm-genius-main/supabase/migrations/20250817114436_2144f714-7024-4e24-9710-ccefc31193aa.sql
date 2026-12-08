
-- 1) Launch owner: add a place to store the owner (Slack user id string)
alter table public.launches
  add column if not exists launch_owner_id text;

create index if not exists idx_launches_launch_owner_id
  on public.launches(launch_owner_id);

-- 2) Task owner: add a dedicated column and backfill from existing owner_id
alter table public.launch_tasks
  add column if not exists task_owner_id text;

create index if not exists idx_launch_tasks_task_owner_id
  on public.launch_tasks(task_owner_id);

update public.launch_tasks
set task_owner_id = owner_id
where task_owner_id is null
  and owner_id is not null;

-- 3) Stage owner: create launch_stages table with stage owner support
create table if not exists public.launch_stages (
  id uuid primary key default gen_random_uuid(),
  launch_id uuid not null references public.launches(id) on delete cascade,
  stage_key text not null check (stage_key in ('pre_launch','launch','post_launch')),
  name text not null,
  stage_owner_id text null, -- Slack user id
  sort_order integer null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(launch_id, stage_key)
);

create index if not exists idx_launch_stages_launch_id_stage_key
  on public.launch_stages(launch_id, stage_key);

-- 3a) Keep updated_at current
drop trigger if exists set_updated_at_launch_stages on public.launch_stages;
create trigger set_updated_at_launch_stages
before update on public.launch_stages
for each row execute function public.update_updated_at_column();

-- 3b) Enable RLS and policies consistent with existing pattern
alter table public.launch_stages enable row level security;

do $$
begin
  -- SELECT
  if not exists (
    select 1 from pg_policies where schemaname='public' and tablename='launch_stages' and policyname='Users can view launch_stages for their products'
  ) then
    create policy "Users can view launch_stages for their products"
    on public.launch_stages
    for select
    using (
      exists (
        select 1
        from public.launches l
        join public.products pr on pr.id = l.product_id
        join public.portfolios pf on pf.id = pr.portfolio_id
        join public.team_members tm on tm.team_id = pf.team_id
        where l.id = launch_stages.launch_id
          and tm.user_id = public.get_current_clerk_user_id()
      )
    );
  end if;

  -- INSERT
  if not exists (
    select 1 from pg_policies where schemaname='public' and tablename='launch_stages' and policyname='Users can create launch_stages for their products'
  ) then
    create policy "Users can create launch_stages for their products"
    on public.launch_stages
    for insert
    with check (
      exists (
        select 1
        from public.launches l
        join public.products pr on pr.id = l.product_id
        join public.portfolios pf on pf.id = pr.portfolio_id
        join public.team_members tm on tm.team_id = pf.team_id
        where l.id = launch_stages.launch_id
          and tm.user_id = public.get_current_clerk_user_id()
      )
    );
  end if;

  -- UPDATE
  if not exists (
    select 1 from pg_policies where schemaname='public' and tablename='launch_stages' and policyname='Users can update launch_stages for their products'
  ) then
    create policy "Users can update launch_stages for their products"
    on public.launch_stages
    for update
    using (
      exists (
        select 1
        from public.launches l
        join public.products pr on pr.id = l.product_id
        join public.portfolios pf on pf.id = pr.portfolio_id
        join public.team_members tm on tm.team_id = pf.team_id
        where l.id = launch_stages.launch_id
          and tm.user_id = public.get_current_clerk_user_id()
      )
    );
  end if;

  -- DELETE
  if not exists (
    select 1 from pg_policies where schemaname='public' and tablename='launch_stages' and policyname='Users can delete launch_stages for their products'
  ) then
    create policy "Users can delete launch_stages for their products"
    on public.launch_stages
    for delete
    using (
      exists (
        select 1
        from public.launches l
        join public.products pr on pr.id = l.product_id
        join public.portfolios pf on pf.id = pr.portfolio_id
        join public.team_members tm on tm.team_id = pf.team_id
        where l.id = launch_stages.launch_id
          and tm.user_id = public.get_current_clerk_user_id()
      )
    );
  end if;
end$$;

-- 3c) Seed default stages for existing launches (idempotent)
insert into public.launch_stages (launch_id, stage_key, name, sort_order)
select l.id, s.stage_key, s.name, s.sort_order
from public.launches l
cross join (values
  ('pre_launch'::text, 'Pre Launch', 1),
  ('launch'::text, 'Launch', 2),
  ('post_launch'::text, 'Post Launch', 3)
) as s(stage_key, name, sort_order)
where not exists (
  select 1
  from public.launch_stages ls
  where ls.launch_id = l.id
    and ls.stage_key = s.stage_key
);
