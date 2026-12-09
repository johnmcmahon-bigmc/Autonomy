
-- Fix update_mission_element_with_rls to properly handle JSONB patches
-- The issue: coalesce() doesn't distinguish between "key not in patch" and "key is null"
-- Solution: Check if key exists in patch before applying value

CREATE OR REPLACE FUNCTION public.update_mission_element_with_rls(
  p_user_id text,
  p_element_id uuid,
  p_patch jsonb
)
RETURNS public.mission_elements
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  updated_row public.mission_elements;
BEGIN
  -- Set RLS context for this transaction
  PERFORM set_config('app.current_user_id', p_user_id, true);

  -- Update only fields that are present in the patch
  UPDATE public.mission_elements AS me
  SET 
    title = CASE WHEN p_patch ? 'title' THEN p_patch->>'title' ELSE me.title END,
    description = CASE WHEN p_patch ? 'description' THEN p_patch->>'description' ELSE me.description END,
    status = CASE WHEN p_patch ? 'status' THEN p_patch->>'status' ELSE me.status END,
    element_type = CASE WHEN p_patch ? 'element_type' THEN p_patch->>'element_type' ELSE me.element_type END,
    due_date = CASE WHEN p_patch ? 'due_date' THEN (p_patch->>'due_date')::date ELSE me.due_date END,
    progress_percentage = CASE WHEN p_patch ? 'progress_percentage' THEN (p_patch->>'progress_percentage')::int ELSE me.progress_percentage END,
    target_value = CASE WHEN p_patch ? 'target_value' THEN (p_patch->>'target_value')::numeric ELSE me.target_value END,
    current_value = CASE WHEN p_patch ? 'current_value' THEN (p_patch->>'current_value')::numeric ELSE me.current_value END,
    target_metric = CASE WHEN p_patch ? 'target_metric' THEN p_patch->>'target_metric' ELSE me.target_metric END,
    cost = CASE WHEN p_patch ? 'cost' THEN (p_patch->>'cost')::numeric ELSE me.cost END,
    target_audience = CASE WHEN p_patch ? 'target_audience' THEN p_patch->>'target_audience' ELSE me.target_audience END,
    event_type = CASE WHEN p_patch ? 'event_type' THEN p_patch->>'event_type' ELSE me.event_type END,
    activity_type = CASE WHEN p_patch ? 'activity_type' THEN p_patch->>'activity_type' ELSE me.activity_type END,
    date_established = CASE WHEN p_patch ? 'date_established' THEN (p_patch->>'date_established')::date ELSE me.date_established END,
    event_date = CASE WHEN p_patch ? 'event_date' THEN (p_patch->>'event_date')::timestamptz ELSE me.event_date END,
    owner_id = CASE WHEN p_patch ? 'owner_id' THEN p_patch->>'owner_id' ELSE me.owner_id END,
    updated_at = now()
  WHERE me.id = p_element_id
  RETURNING * INTO updated_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Element not found or you do not have permission to update it';
  END IF;

  RETURN updated_row;
END;
$$;
