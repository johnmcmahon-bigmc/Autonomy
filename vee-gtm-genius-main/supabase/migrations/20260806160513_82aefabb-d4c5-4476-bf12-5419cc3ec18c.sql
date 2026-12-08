-- Make Procedure relationship and trigger settings editable after creation.
--
-- The existing `invoked` trigger already models both Service and Procedure calls
-- through trigger_config.invokedBy. This migration makes that contract explicit,
-- backfills older rows and adds one transactional update RPC for Procedure Studio.

update public.procedure_authoring_profiles
set trigger_config = coalesce(trigger_config, '{}'::jsonb) || jsonb_build_object(
  'invokedBy',
  case when relationship = 'service_linked' then 'service' else 'procedure' end
),
updated_at = now()
where trigger_type = 'invoked'
  and coalesce(trigger_config->>'invokedBy', '') not in ('service', 'procedure', 'either');

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'procedure_invoked_config_check'
      and conrelid = 'public.procedure_authoring_profiles'::regclass
  ) then
    alter table public.procedure_authoring_profiles
      add constraint procedure_invoked_config_check check (
        trigger_type <> 'invoked'
        or (
          nullif(trigger_config->>'invokedBy', '') is not null
          and trigger_config->>'invokedBy' in ('service', 'procedure', 'either')
        )
      );
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'procedure_service_invocation_relationship_check'
      and conrelid = 'public.procedure_authoring_profiles'::regclass
  ) then
    alter table public.procedure_authoring_profiles
      add constraint procedure_service_invocation_relationship_check check (
        trigger_type <> 'invoked'
        or trigger_config->>'invokedBy' = 'procedure'
        or relationship = 'service_linked'
      );
  end if;
end;
$$;

create or replace function public.update_procedure_authoring_profile(
  p_procedure_id uuid,
  p_user_id text,
  p_relationship text,
  p_service_id uuid,
  p_trigger_type text,
  p_trigger_config jsonb default '{}'::jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.procedure_authoring_profiles;
  v_organization_id uuid;
  v_intent text;
  v_service_name text;
  v_changed boolean := false;
begin
  select pap.*
  into v_profile
  from public.procedure_authoring_profiles pap
  where pap.procedure_id = p_procedure_id;

  select sa.organization_id
  into v_organization_id
  from public.service_areas sa
  where sa.id = v_profile.service_area_id;

  select sap.intent
  into v_intent
  from public.service_area_procedures sap
  where sap.id = p_procedure_id;

  if v_profile.procedure_id is null
     or not public.is_autonomy_service_member(v_organization_id, p_user_id) then
    raise exception 'Procedure not found or not permitted' using errcode = '42501';
  end if;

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
  if p_trigger_type = 'system_event'
     and nullif(p_trigger_config->>'event', '') is null then
    raise exception 'Describe the system event that starts the Procedure';
  end if;
  if p_trigger_type = 'invoked' and (
    nullif(p_trigger_config->>'invokedBy', '') is null
    or p_trigger_config->>'invokedBy' not in ('service', 'procedure', 'either')
  ) then
    raise exception 'Choose what calls the Procedure';
  end if;
  if p_trigger_type = 'invoked'
     and p_trigger_config->>'invokedBy' in ('service', 'either')
     and p_relationship <> 'service_linked' then
    raise exception 'Link the Procedure to a Service before it can start from a Service submission';
  end if;

  if p_service_id is not null and not exists (
    select 1
    from public.autonomy_services s
    where s.id = p_service_id
      and s.service_area_id = v_profile.service_area_id
      and s.organization_id = v_organization_id
      and public.is_autonomy_service_member(s.organization_id, p_user_id)
  ) then
    raise exception 'The selected Service is unavailable in this Service Area';
  end if;

  v_changed :=
    v_profile.relationship is distinct from p_relationship
    or v_profile.service_id is distinct from p_service_id
    or v_profile.trigger_type is distinct from p_trigger_type
    or v_profile.trigger_config is distinct from coalesce(p_trigger_config, '{}'::jsonb);

  if v_profile.service_id is distinct from p_service_id then
    delete from public.autonomy_service_procedures
    where procedure_id = p_procedure_id;

    if p_relationship = 'service_linked' then
      insert into public.autonomy_service_procedures (
        service_id,
        procedure_id,
        purpose,
        is_primary,
        display_order
      ) values (
        p_service_id,
        p_procedure_id,
        coalesce(v_intent, ''),
        false,
        coalesce((
          select max(display_order) + 1
          from public.autonomy_service_procedures
          where service_id = p_service_id
        ), 0)
      );
    end if;
  elsif p_relationship = 'service_linked' and not exists (
    select 1
    from public.autonomy_service_procedures
    where procedure_id = p_procedure_id
      and service_id = p_service_id
  ) then
    insert into public.autonomy_service_procedures (
      service_id,
      procedure_id,
      purpose,
      is_primary,
      display_order
    ) values (
      p_service_id,
      p_procedure_id,
      coalesce(v_intent, ''),
      false,
      coalesce((
        select max(display_order) + 1
        from public.autonomy_service_procedures
        where service_id = p_service_id
      ), 0)
    );
  end if;

  update public.procedure_authoring_profiles
  set service_id = case when p_relationship = 'service_linked' then p_service_id else null end,
      relationship = p_relationship,
      trigger_type = p_trigger_type,
      trigger_config = coalesce(p_trigger_config, '{}'::jsonb),
      updated_at = now()
  where procedure_id = p_procedure_id;

  -- A changed authoring contract requires another review and publish cycle. Any
  -- immutable Service release already in use remains pinned to its old snapshot.
  if v_changed then
    update public.service_area_procedures
    set status = 'draft'
    where id = p_procedure_id
      and status <> 'draft';
  end if;

  select s.name into v_service_name
  from public.autonomy_services s
  where s.id = p_service_id;

  return jsonb_build_object(
    'procedure_id', p_procedure_id,
    'service_id', case when p_relationship = 'service_linked' then p_service_id else null end,
    'service_name', case when p_relationship = 'service_linked' then v_service_name else null end,
    'relationship', p_relationship,
    'trigger_type', p_trigger_type,
    'trigger_config', coalesce(p_trigger_config, '{}'::jsonb)
  );
end;
$$;

grant execute on function public.update_procedure_authoring_profile(
  uuid, text, text, uuid, text, jsonb
) to authenticated, anon;