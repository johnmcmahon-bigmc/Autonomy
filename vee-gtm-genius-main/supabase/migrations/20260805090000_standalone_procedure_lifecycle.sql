-- Standalone and Service-linked Procedure authoring model.
-- Keeps Procedure execution in the existing STAR / service_area_procedures model,
-- while adding the authoring context needed by Procedure Studio.

create table if not exists public.procedure_authoring_profiles (
  procedure_id uuid primary key references public.service_area_procedures(id) on delete cascade,
  service_area_id uuid not null references public.service_areas(id) on delete cascade,
  service_id uuid null references public.autonomy_services(id) on delete set null,
  relationship text not null default 'standalone' check (relationship in ('standalone', 'service_linked')),
  trigger_type text not null default 'manual' check (trigger_type in ('manual', 'schedule', 'system_event', 'invoked')),
  trigger_config jsonb not null default '{}'::jsonb,
  created_by text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint procedure_relationship_service_check check (
    (relationship = 'standalone' and service_id is null)
    or (relationship = 'service_linked' and service_id is not null)
  ),
  constraint procedure_schedule_config_check check (
    trigger_type <> 'schedule'
    or (
      nullif(trigger_config->>'cadence', '') is not null
      and nullif(trigger_config->>'time', '') is not null
      and nullif(trigger_config->>'timezone', '') is not null
    )
  ),
  constraint procedure_event_config_check check (
    trigger_type <> 'system_event'
    or nullif(trigger_config->>'event', '') is not null
  )
);

create index if not exists procedure_authoring_profiles_area_idx
  on public.procedure_authoring_profiles(service_area_id);
create index if not exists procedure_authoring_profiles_service_idx
  on public.procedure_authoring_profiles(service_id)
  where service_id is not null;

alter table public.procedure_authoring_profiles enable row level security;
revoke all on public.procedure_authoring_profiles from anon, authenticated;

create or replace function public.create_configured_service_area_procedure(
  p_service_area_id uuid,
  p_organization_id uuid,
  p_name text,
  p_intent text,
  p_user_id text,
  p_relationship text default 'standalone',
  p_service_id uuid default null,
  p_trigger_type text default 'manual',
  p_trigger_config jsonb default '{}'::jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_created jsonb;
  v_procedure_id uuid;
begin
  if p_relationship not in ('standalone', 'service_linked') then
    raise exception 'Unsupported Procedure relationship';
  end if;
  if p_trigger_type not in ('manual', 'schedule', 'system_event', 'invoked') then
    raise exception 'Unsupported Procedure trigger';
  end if;
  if p_relationship = 'standalone' and p_service_id is not null then
    raise exception 'A standalone Procedure cannot be linked to a Service';
  end if;
  if p_relationship = 'service_linked' and p_service_id is null then
    raise exception 'Choose the Service this Procedure supports';
  end if;
  if p_trigger_type = 'schedule' and (
    nullif(p_trigger_config->>'cadence', '') is null
    or nullif(p_trigger_config->>'time', '') is null
    or nullif(p_trigger_config->>'timezone', '') is null
  ) then
    raise exception 'Complete the Procedure schedule';
  end if;
  if p_trigger_type = 'system_event' and nullif(p_trigger_config->>'event', '') is null then
    raise exception 'Describe the system event that starts the Procedure';
  end if;
  if p_service_id is not null and not exists (
    select 1 from public.autonomy_services s
    where s.id = p_service_id
      and s.service_area_id = p_service_area_id
      and s.organization_id = p_organization_id
      and public.is_autonomy_service_member(s.organization_id, p_user_id)
  ) then
    raise exception 'The selected Service is unavailable in this Service Area';
  end if;

  -- Reuse the established single-call Procedure creation path. The nested call,
  -- profile insert and optional Service link share one database transaction.
  select to_jsonb(public.create_service_area_procedure(
    p_service_area_id => p_service_area_id,
    p_organization_id => p_organization_id,
    p_name => p_name,
    p_intent => p_intent,
    p_user_id => p_user_id
  )) into v_created;

  v_procedure_id := (v_created->>'id')::uuid;
  if v_procedure_id is null then
    raise exception 'The Procedure was created without an identifier';
  end if;

  insert into public.procedure_authoring_profiles (
    procedure_id, service_area_id, service_id, relationship,
    trigger_type, trigger_config, created_by
  ) values (
    v_procedure_id, p_service_area_id, p_service_id, p_relationship,
    p_trigger_type, coalesce(p_trigger_config, '{}'::jsonb), p_user_id
  );

  if p_relationship = 'service_linked' then
    insert into public.autonomy_service_procedures (
      service_id, procedure_id, purpose, is_primary, display_order
    ) values (
      p_service_id, v_procedure_id, coalesce(p_intent, ''), false,
      coalesce((select max(display_order) + 1 from public.autonomy_service_procedures where service_id = p_service_id), 0)
    );
  end if;

  return v_created || jsonb_build_object(
    'relationship', p_relationship,
    'service_id', p_service_id,
    'trigger_type', p_trigger_type,
    'trigger_config', coalesce(p_trigger_config, '{}'::jsonb)
  );
end;
$$;

grant execute on function public.create_configured_service_area_procedure(
  uuid, uuid, text, text, text, text, uuid, text, jsonb
) to authenticated, anon;

create or replace function public.list_procedure_authoring_profiles(
  p_service_area_id uuid,
  p_user_id text
) returns table (
  procedure_id uuid,
  service_id uuid,
  relationship text,
  trigger_type text,
  trigger_config jsonb,
  service_name text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_organization_id uuid;
begin
  select sa.organization_id into v_organization_id
  from public.service_areas sa
  where sa.id = p_service_area_id;

  if v_organization_id is null
     or not public.is_autonomy_service_member(v_organization_id, p_user_id) then
    raise exception 'Not authorised for this Service Area';
  end if;

  return query
  select
    p.procedure_id,
    p.service_id,
    p.relationship,
    p.trigger_type,
    p.trigger_config,
    s.name as service_name
  from public.procedure_authoring_profiles p
  left join public.autonomy_services s on s.id = p.service_id
  where p.service_area_id = p_service_area_id;
end;
$$;

grant execute on function public.list_procedure_authoring_profiles(uuid, text)
  to authenticated, anon;

-- Existing Procedures pre-date this model. Infer their current Service link where
-- one exists; otherwise preserve them as standalone manual Procedures. No
-- schedule or event is invented during migration.
insert into public.procedure_authoring_profiles (
  procedure_id, service_area_id, service_id, relationship,
  trigger_type, trigger_config, created_by
)
select
  sap.id,
  sap.service_area_id,
  asp.service_id,
  case when asp.service_id is null then 'standalone' else 'service_linked' end,
  'manual',
  '{}'::jsonb,
  'migration'
from public.service_area_procedures sap
left join lateral (
  select service_id
  from public.autonomy_service_procedures
  where procedure_id = sap.id
  order by is_primary desc, display_order asc
  limit 1
) asp on true
on conflict (procedure_id) do nothing;
