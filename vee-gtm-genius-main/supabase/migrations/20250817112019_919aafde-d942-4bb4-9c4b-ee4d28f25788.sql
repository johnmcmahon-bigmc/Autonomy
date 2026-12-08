
-- 1) Create slack_users cache table
create table if not exists public.slack_users (
  id uuid primary key default gen_random_uuid(),
  integration_id uuid not null references public.integrations(id) on delete cascade,
  slack_user_id text not null,
  display_name text,
  email text,
  avatar_url text,
  is_bot boolean not null default false,
  is_deleted boolean not null default false,
  timezone text,
  profile jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint slack_users_unique_integration_user unique (integration_id, slack_user_id)
);

-- 2) Indexes for common lookups and typeahead
create index if not exists idx_slack_users_integration on public.slack_users(integration_id);
create index if not exists idx_slack_users_display_name on public.slack_users(display_name);
create index if not exists idx_slack_users_email on public.slack_users(email);

-- 3) RLS
alter table public.slack_users enable row level security;

-- Service role can fully manage (used by edge functions)
drop policy if exists "Service role can manage slack_users" on public.slack_users;
create policy "Service role can manage slack_users"
  on public.slack_users
  for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

-- Team members can view Slack users for their integrations
drop policy if exists "Users can view slack_users for their integrations" on public.slack_users;
create policy "Users can view slack_users for their integrations"
  on public.slack_users
  for select
  using (
    exists (
      select 1
      from (
        (public.integrations i
          join public.products pr on pr.id = i.product_id)
          join public.portfolios p on p.id = pr.portfolio_id
        )
        join public.team_members tm on tm.team_id = p.team_id
      where
        i.id = slack_users.integration_id
        and tm.user_id = public.get_current_clerk_user_id()
    )
  );

-- 4) updated_at trigger
drop trigger if exists trg_slack_users_set_updated_at on public.slack_users;
create trigger trg_slack_users_set_updated_at
before update on public.slack_users
for each row
execute function public.set_updated_at();
