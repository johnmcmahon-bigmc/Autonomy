
-- 1) Insert mission element (and optional parent link) in a single transaction with RLS context
create or replace function public.insert_mission_element_with_link(
  p_user_id text,
  p_title text,
  p_element_type text,
  p_product_id uuid,
  p_description text default null,
  p_status text default 'on_track',
  p_due_date date default null,
  p_progress_percentage integer default 0,
  p_target_value numeric default null,
  p_current_value numeric default null,
  p_target_metric text default null,
  p_cost numeric default null,
  p_target_audience text default null,
  p_event_type text default null,
  p_activity_type text default null,
  p_date_established date default null,
  p_event_date timestamptz default null,
  p_owner_id text default null,
  p_parent_element_id uuid default null
)
returns public.mission_elements
language plpgsql
security invoker
as $$
declare
  new_row public.mission_elements;
begin
  -- Set RLS context only for the duration of this transaction
  perform set_config('app.current_user_id', p_user_id, true);

  -- Insert the mission element (RLS will enforce membership via existing policy)
  insert into public.mission_elements (
    title, element_type, product_id, description, status, due_date,
    progress_percentage, target_value, current_value, target_metric, cost,
    target_audience, event_type, activity_type, date_established, event_date, owner_id
  ) values (
    p_title, p_element_type, p_product_id, p_description, p_status, p_due_date,
    coalesce(p_progress_percentage, 0), p_target_value, p_current_value, p_target_metric, p_cost,
    p_target_audience, p_event_type, p_activity_type, p_date_established, p_event_date, p_owner_id
  )
  returning * into new_row;

  -- If a parent is provided, ensure it's within the same product and create the link
  if p_parent_element_id is not null then
    if not exists (
      select 1 from public.mission_elements me
      where me.id = p_parent_element_id
        and me.product_id = p_product_id
    ) then
      raise exception 'Parent element is not part of this product';
    end if;

    insert into public.element_links (parent_element_id, child_element_id, link_type)
    values (p_parent_element_id, new_row.id, 'related');
  end if;

  return new_row;
end;
$$;

-- 2) Update mission element within RLS context
create or replace function public.update_mission_element_with_rls(
  p_user_id text,
  p_element_id uuid,
  p_patch jsonb
)
returns public.mission_elements
language plpgsql
security invoker
as $$
declare
  updated_row public.mission_elements;
begin
  perform set_config('app.current_user_id', p_user_id, true);

  update public.mission_elements as me
  set 
    title = coalesce(p_patch->>'title', me.title),
    description = coalesce(p_patch->>'description', me.description),
    status = coalesce(p_patch->>'status', me.status),
    element_type = coalesce(p_patch->>'element_type', me.element_type),
    due_date = coalesce((p_patch->>'due_date')::date, me.due_date),
    progress_percentage = coalesce((p_patch->>'progress_percentage')::int, me.progress_percentage),
    target_value = coalesce((p_patch->>'target_value')::numeric, me.target_value),
    current_value = coalesce((p_patch->>'current_value')::numeric, me.current_value),
    target_metric = coalesce(p_patch->>'target_metric', me.target_metric),
    cost = coalesce((p_patch->>'cost')::numeric, me.cost),
    target_audience = coalesce(p_patch->>'target_audience', me.target_audience),
    event_type = coalesce(p_patch->>'event_type', me.event_type),
    activity_type = coalesce(p_patch->>'activity_type', me.activity_type),
    date_established = coalesce((p_patch->>'date_established')::date, me.date_established),
    event_date = coalesce((p_patch->>'event_date')::timestamptz, me.event_date),
    owner_id = coalesce(p_patch->>'owner_id', me.owner_id),
    updated_at = now()
  where me.id = p_element_id
  returning * into updated_row;

  if not found then
    raise exception 'Element not found or you do not have permission';
  end if;

  return updated_row;
end;
$$;

-- 3) Delete mission element within RLS context
create or replace function public.delete_mission_element_with_rls(
  p_user_id text,
  p_element_id uuid
)
returns void
language plpgsql
security invoker
as $$
begin
  perform set_config('app.current_user_id', p_user_id, true);
  delete from public.mission_elements where id = p_element_id;
end;
$$;

-- 4) Swap order (created_at) of two elements in one transaction within RLS context
create or replace function public.swap_mission_elements_order(
  p_user_id text,
  p_element_id_a uuid,
  p_element_id_b uuid
)
returns void
language plpgsql
security invoker
as $$
declare
  ts_a timestamptz;
  ts_b timestamptz;
begin
  perform set_config('app.current_user_id', p_user_id, true);

  select created_at into ts_a from public.mission_elements where id = p_element_id_a;
  select created_at into ts_b from public.mission_elements where id = p_element_id_b;

  if ts_a is null or ts_b is null then
    raise exception 'One or both elements not found';
  end if;

  update public.mission_elements set created_at = ts_b where id = p_element_id_a;
  update public.mission_elements set created_at = ts_a where id = p_element_id_b;
end;
$$;
