-- Migration: Strip auto-injected gatekeeperNode from "Weekly Sales Video Briefing"
--
-- Background:
--   workspace-chat's safety-guardrail prompt instructs the AI builder to ALWAYS
--   inject a gatekeeperNode (HITL approval) before delivery-style targets like
--   LinkedIn and Teams. For star 03cb12a4-32a3-4d12-8ae6-aa899a53efee
--   ("Weekly Sales Video Briefing") this gate was injected silently — with no
--   label and positioned off-canvas in the builder — so every scheduled run
--   was suspending at approval and the user perceived "nothing is running".
--
-- What this does:
--   1. Locates the gatekeeperNode in canvas_data.nodes
--   2. Finds the node connected to its "approved" sourceHandle (happy path)
--   3. Bridges each upstream edge directly to that approved target
--   4. Removes the gatekeeperNode and every edge that touched it
--
-- Safe to re-run: short-circuits when no gatekeeperNode is present.

DO $$
DECLARE
  v_star_id          UUID := '03cb12a4-32a3-4d12-8ae6-aa899a53efee';
  v_canvas           JSONB;
  v_gate_id          TEXT;
  v_approved_target  TEXT;
  v_new_nodes        JSONB;
  v_new_edges        JSONB;
  v_bridged_edges    JSONB := '[]'::jsonb;
  v_upstream         RECORD;
BEGIN
  SELECT canvas_data INTO v_canvas
  FROM public.star_definitions
  WHERE id = v_star_id;

  IF v_canvas IS NULL THEN
    RAISE NOTICE 'Star definition % not found, skipping', v_star_id;
    RETURN;
  END IF;

  -- 1. Locate the gatekeeperNode (single gate expected; first wins)
  SELECT (node->>'id') INTO v_gate_id
  FROM jsonb_array_elements(v_canvas->'nodes') AS node
  WHERE node->>'type' = 'gatekeeperNode'
  LIMIT 1;

  IF v_gate_id IS NULL THEN
    RAISE NOTICE 'No gatekeeperNode in star %, nothing to strip', v_star_id;
    RETURN;
  END IF;

  -- 2. Find the approved-handle downstream target
  SELECT (edge->>'target') INTO v_approved_target
  FROM jsonb_array_elements(v_canvas->'edges') AS edge
  WHERE edge->>'source' = v_gate_id
    AND edge->>'sourceHandle' = 'approved'
  LIMIT 1;

  -- 3. Build bridged edges from each upstream source to the approved target.
  --    If there's no approved target we just drop the gatekeeper (the flow
  --    will dead-end where the gate used to be — the caller can re-wire).
  IF v_approved_target IS NOT NULL THEN
    FOR v_upstream IN
      SELECT
        (edge->>'source')        AS src,
        (edge->>'sourceHandle')  AS src_handle
      FROM jsonb_array_elements(v_canvas->'edges') AS edge
      WHERE edge->>'target' = v_gate_id
    LOOP
      v_bridged_edges := v_bridged_edges || jsonb_build_array(jsonb_strip_nulls(
        jsonb_build_object(
          'id',           'bridge-' || v_upstream.src || '-' || v_approved_target,
          'source',       v_upstream.src,
          'target',       v_approved_target,
          'sourceHandle', v_upstream.src_handle
        )
      ));
    END LOOP;
  END IF;

  -- 4. Drop the gatekeeper node
  SELECT COALESCE(jsonb_agg(node), '[]'::jsonb) INTO v_new_nodes
  FROM jsonb_array_elements(v_canvas->'nodes') AS node
  WHERE node->>'id' != v_gate_id;

  -- 5. Drop every edge touching the gatekeeper (both directions, all handles)
  SELECT COALESCE(jsonb_agg(edge), '[]'::jsonb) INTO v_new_edges
  FROM jsonb_array_elements(v_canvas->'edges') AS edge
  WHERE edge->>'source' != v_gate_id
    AND edge->>'target' != v_gate_id;

  -- 6. Splice in bridged edges
  v_new_edges := v_new_edges || v_bridged_edges;

  -- 7. Persist
  UPDATE public.star_definitions
  SET canvas_data = jsonb_set(
        jsonb_set(canvas_data, '{nodes}', v_new_nodes),
        '{edges}', v_new_edges
      ),
      updated_at = now()
  WHERE id = v_star_id;

  RAISE NOTICE 'Removed gatekeeperNode % from star %; bridged upstream edges to %',
    v_gate_id, v_star_id, COALESCE(v_approved_target, '(no approved target — gate dropped without bridge)');
END $$;
