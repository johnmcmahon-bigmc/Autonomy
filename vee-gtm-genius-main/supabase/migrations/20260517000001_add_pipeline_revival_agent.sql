-- Migration: Add the Pipeline Revival Agent to star_library.
-- Distinct from Loss-to-Launch Recapture (product-release triggered) — this one
-- is signal-triggered: continuously monitors closed-lost accounts for stacked
-- re-engagement signals (new leadership, hiring intent, funding, technographic
-- shifts) and surfaces the original lost objection to draft a relevant re-engagement.

INSERT INTO public.star_library
  (agent_id, name, description, category, direction, trigger_type, primary_beneficiary,
   context_scope, delivery_channels, is_featured, value_score,
   target_roles, target_metrics, semantic_synonyms, cost_of_inaction,
   jtbd_intent, jtbd_role, canvas_data)
VALUES
  ('vee_023', 'Pipeline Revival Agent',
   'Continuously monitors closed-lost accounts for stacked re-engagement signals — new leadership, hiring intent, funding events — then retrieves the original lost objection and drafts a relevant re-engagement angle for rep approval or safe auto-send.',
   'Sales Orchestration & Pipeline Velocity', 'External -> Sales', 'schedule', 'Account Executive',
   '["OpenAI","HubSpot","Apollo","Clay"]'::jsonb,
   ARRAY['Apollo','Slack'], true, 144,
   ARRAY['AE', 'Sales Manager', 'RevOps'],
   ARRAY['Pipeline Revival', 'Closed-Lost Recovery'],
   ARRAY['closed-lost', 'win-back', 'recapture', 'revive', 'reactivate', 'reengagement', 'signal-based', 'monitor', 'leadership change', 'hiring intent', 'funding'],
   'Revive closed-lost deals the moment buying signals say it is time to revisit',
   'Grow Revenue & Pipeline', 'Sales & Revenue',
   jsonb_build_object(
     'nodes', jsonb_build_array(
       jsonb_build_object('id','trigger-0','type','triggerNode',
         'position', jsonb_build_object('x',0,'y',200),
         'data', jsonb_build_object('triggerType','schedule','label','Daily signal check')),
       jsonb_build_object('id','data-0','type','dataSourceNode',
         'position', jsonb_build_object('x',280,'y',200),
         'data', jsonb_build_object('label','HubSpot','source','HubSpot','filter','Closed-Lost (eligible)')),
       jsonb_build_object('id','loop-0','type','loopNode',
         'position', jsonb_build_object('x',560,'y',200),
         'data', jsonb_build_object('label','Loop accounts')),
       jsonb_build_object('id','data-1','type','dataSourceNode',
         'position', jsonb_build_object('x',840,'y',200),
         'data', jsonb_build_object('label','Apollo + Clay','source','Apollo','filter','Leadership, hiring, funding signals')),
       jsonb_build_object('id','agg-0','type','aggregatorNode',
         'position', jsonb_build_object('x',1120,'y',200),
         'data', jsonb_build_object('label','Score signal stack')),
       jsonb_build_object('id','think-0','type','thinkNode',
         'position', jsonb_build_object('x',1400,'y',200),
         'data', jsonb_build_object('label','Extract objection + draft angle','platform','OpenAI')),
       jsonb_build_object('id','update-0','type','systemUpdateNode',
         'position', jsonb_build_object('x',1680,'y',200),
         'data', jsonb_build_object('label','Apollo Sequence + HubSpot','tool','apollo')),
       jsonb_build_object('id','delivery-0','type','deliveryNode',
         'position', jsonb_build_object('x',1960,'y',200),
         'data', jsonb_build_object('label','Slack rep brief','tool','slack'))
     ),
     'edges', jsonb_build_array(
       jsonb_build_object('id','e-trigger-0-data-0','source','trigger-0','target','data-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-0-loop-0','source','data-0','target','loop-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-loop-0-data-1','source','loop-0','target','data-1','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-1-agg-0','source','data-1','target','agg-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-agg-0-think-0','source','agg-0','target','think-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-think-0-update-0','source','think-0','target','update-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-update-0-delivery-0','source','update-0','target','delivery-0','markerEnd', jsonb_build_object('type','arrowclosed'))
     )
   ));
