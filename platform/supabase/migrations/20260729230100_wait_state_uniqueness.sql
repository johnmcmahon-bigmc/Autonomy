-- A procedure can revisit the same node over time. Preserve every satisfied or
-- expired wait event, while allowing only one active waiting row for a node.

ALTER TABLE public.procedure_wait_states
  DROP CONSTRAINT IF EXISTS procedure_wait_states_execution_id_node_id_status_key;

CREATE UNIQUE INDEX IF NOT EXISTS idx_procedure_wait_states_one_active
  ON public.procedure_wait_states(execution_id, node_id)
  WHERE status = 'waiting';
