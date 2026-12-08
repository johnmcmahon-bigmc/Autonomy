-- ─────────────────────────────────────────────────────────────────────────────
-- Two starter templates that exercise the Vee Data Source + Vee Strategy
-- Update bridge end-to-end. Users can clone either from AgentStore and have
-- a working flow in seconds — no canvas wiring required.
--
-- 1) `vee_024` Competitor Battlecard Auto-Refresh
--    HubSpot signals → Vee battlecard read → OpenAI synthesis → Vee patch.
--
-- 2) `vee_025` Closed-Lost → Positioning Gaps
--    HubSpot closed-lost → Vee positioning read → OpenAI gaps → Suggestions.
-- ─────────────────────────────────────────────────────────────────────────────

INSERT INTO public.star_library
  (agent_id, name, description, category, direction, trigger_type, primary_beneficiary,
   context_scope, delivery_channels, is_featured, value_score,
   canvas_data)
VALUES

-- ── Template 1: Competitor Battlecard Auto-Refresh ────────────────────────────
('vee_024', 'Competitor Battlecard Auto-Refresh',
 'Weekly: pulls HubSpot call notes and emails mentioning a specific competitor, reads the current Vee battlecard, asks OpenAI to synthesise updates, and patches the sections directly. Keep your battlecards alive without sales ops doing the work.',
 'Competitive Intelligence', 'External -> Strategy', 'schedule', 'Sales Manager',
 '["HubSpot","Vee","OpenAI"]'::jsonb,
 ARRAY['Vee'], true, 140,
 jsonb_build_object(
   'nodes', jsonb_build_array(
     jsonb_build_object('id','trigger-0','type','triggerNode',
       'position', jsonb_build_object('x',0,'y',240),
       'data', jsonb_build_object(
         'triggerType','schedule', 'label','Weekly · Monday 9am',
         'frequency','Weekly', 'day','Monday', 'time','09:00', 'timezone','GMT')),

     jsonb_build_object('id','hs-0','type','dataSourceNode',
       'position', jsonb_build_object('x',280,'y',120),
       'data', jsonb_build_object(
         'label','Call notes mentioning Gong', 'taskLabel','Competitor mentions',
         'source','hubspot',
         'nlBrief','Call notes and emails from the last 7 days mentioning Gong',
         'queryConfig', jsonb_build_object(
           'object','engagements', 'lookback','7d',
           'conditions', jsonb_build_array(
             jsonb_build_object('field','body','operator','CONTAINS_TOKEN','value','Gong'))))),

     jsonb_build_object('id','vee-0','type','dataSourceNode',
       'position', jsonb_build_object('x',280,'y',360),
       'data', jsonb_build_object(
         'label','Current Gong battlecard', 'taskLabel','Read battlecard',
         'source','vee',
         'nlBrief','Retrieve the current battlecard for competitor "Gong"',
         'veeQueryConfig', jsonb_build_object(
           'object','battlecards',
           'recordSelector', jsonb_build_object('kind','by_field','field','name','value','Gong'),
           'lookback','all', 'maxResults', 1))),

     jsonb_build_object('id','agg-0','type','aggregatorNode',
       'position', jsonb_build_object('x',560,'y',240),
       'data', jsonb_build_object('label','Merge signals + current card')),

     jsonb_build_object('id','think-0','type','thinkNode',
       'position', jsonb_build_object('x',840,'y',240),
       'data', jsonb_build_object(
         'label','Synthesise section updates', 'platform','OpenAI',
         'tool','openai', 'model','gpt-5-mini',
         'instructionSegments', jsonb_build_array(
           jsonb_build_object('type','text','value','You are a competitive intelligence analyst. Given recent buyer mentions of Gong: '),
           jsonb_build_object('type','variable','resolvedPath','{{datasource.hs-0.output}}'),
           jsonb_build_object('type','text','value','\n\nAnd the current Vee battlecard: '),
           jsonb_build_object('type','variable','resolvedPath','{{datasource.vee-0.output}}'),
           jsonb_build_object('type','text','value','\n\nReturn JSON: {"fieldPatches":{"sections.strengths.content_md":"...","sections.weaknesses.content_md":"...","battlecard.win_strategy":"..."}}.  Only include sections that need updating based on the new signals. Each section must have confidence > 0.7.')))),

     jsonb_build_object('id','update-0','type','systemUpdateNode',
       'position', jsonb_build_object('x',1120,'y',240),
       'data', jsonb_build_object(
         'label','Patch battlecard sections', 'channel','vee',
         'nodeSubType','strategy', 'primaryObject','battlecards',
         'logicalAction','update', 'dryRun', false,
         'veeWriteConfig', jsonb_build_object(
           'writeMode','patch_active',
           'recordSelector', jsonb_build_object('kind','by_field','field','name','value','Gong'),
           'validateBeforeCommit', true),
         'actionBriefSegments', jsonb_build_array(
           jsonb_build_object('type','text','value','Apply the section updates from '),
           jsonb_build_object('type','variable','resolvedPath','{{think.think-0.output}}'),
           jsonb_build_object('type','text','value',' to the Gong battlecard.'))))
   ),
   'edges', jsonb_build_array(
     jsonb_build_object('id','e-t-hs','source','trigger-0','target','hs-0','markerEnd', jsonb_build_object('type','arrowclosed')),
     jsonb_build_object('id','e-t-vee','source','trigger-0','target','vee-0','markerEnd', jsonb_build_object('type','arrowclosed')),
     jsonb_build_object('id','e-hs-agg','source','hs-0','target','agg-0','markerEnd', jsonb_build_object('type','arrowclosed')),
     jsonb_build_object('id','e-vee-agg','source','vee-0','target','agg-0','markerEnd', jsonb_build_object('type','arrowclosed')),
     jsonb_build_object('id','e-agg-think','source','agg-0','target','think-0','markerEnd', jsonb_build_object('type','arrowclosed')),
     jsonb_build_object('id','e-think-update','source','think-0','target','update-0','markerEnd', jsonb_build_object('type','arrowclosed'))
   )
 )),

-- ── Template 2: Closed-Lost → Positioning Gaps ────────────────────────────────
('vee_025', 'Closed-Lost → Positioning Gaps',
 'Weekly: scans HubSpot closed-lost deals from the last 30 days with loss reasons, compares them against your current Positioning Canvas, asks OpenAI to extract positioning gaps, and files them as suggestions in the Positioning inbox for human review. Non-destructive — your live positioning never changes without you approving it.',
 'GTM Strategy & Positioning', 'External -> Strategy', 'schedule', 'Head of Marketing',
 '["HubSpot","Vee","OpenAI"]'::jsonb,
 ARRAY['Vee'], true, 138,
 jsonb_build_object(
   'nodes', jsonb_build_array(
     jsonb_build_object('id','trigger-0','type','triggerNode',
       'position', jsonb_build_object('x',0,'y',240),
       'data', jsonb_build_object(
         'triggerType','schedule', 'label','Weekly · Sunday 8pm',
         'frequency','Weekly', 'day','Sunday', 'time','20:00', 'timezone','GMT')),

     jsonb_build_object('id','hs-0','type','dataSourceNode',
       'position', jsonb_build_object('x',280,'y',120),
       'data', jsonb_build_object(
         'label','Closed-lost deals (30d)', 'taskLabel','Loss reasons',
         'source','hubspot',
         'nlBrief','Closed-lost deals in the last 30 days with loss reasons populated',
         'queryConfig', jsonb_build_object(
           'object','deals', 'lookback','30d',
           'conditions', jsonb_build_array(
             jsonb_build_object('field','dealstage','operator','EQ','value','closedlost'),
             jsonb_build_object('field','closed_lost_reason','operator','HAS_PROPERTY','value',''))))),

     jsonb_build_object('id','vee-0','type','dataSourceNode',
       'position', jsonb_build_object('x',280,'y',360),
       'data', jsonb_build_object(
         'label','Current positioning canvas', 'taskLabel','Read positioning',
         'source','vee',
         'nlBrief','Retrieve the active positioning canvas',
         'veeQueryConfig', jsonb_build_object(
           'object','positioning',
           'recordSelector', jsonb_build_object('kind','singleton')))),

     jsonb_build_object('id','agg-0','type','aggregatorNode',
       'position', jsonb_build_object('x',560,'y',240),
       'data', jsonb_build_object('label','Merge losses + positioning')),

     jsonb_build_object('id','think-0','type','thinkNode',
       'position', jsonb_build_object('x',840,'y',240),
       'data', jsonb_build_object(
         'label','Extract positioning gaps', 'platform','OpenAI',
         'tool','openai', 'model','gpt-5-mini',
         'instructionSegments', jsonb_build_array(
           jsonb_build_object('type','text','value','You are a GTM strategist. Compare these recent losses: '),
           jsonb_build_object('type','variable','resolvedPath','{{datasource.hs-0.output}}'),
           jsonb_build_object('type','text','value','\n\nAgainst our current positioning: '),
           jsonb_build_object('type','variable','resolvedPath','{{datasource.vee-0.output}}'),
           jsonb_build_object('type','text','value','\n\nReturn JSON: {"suggestionItems":[{"targetPath":"data.anchors.primary.category","proposedValue":"...","rationale":"1 sentence","sources":[{"type":"loss_pattern","ref":"deal_id"}],"confidence":0.0-1.0}, ...]}. Focus on patterns appearing in 3+ losses.')))),

     jsonb_build_object('id','update-0','type','systemUpdateNode',
       'position', jsonb_build_object('x',1120,'y',240),
       'data', jsonb_build_object(
         'label','File suggestions for review', 'channel','vee',
         'nodeSubType','strategy', 'primaryObject','positioning',
         'logicalAction','update', 'dryRun', false,
         'veeWriteConfig', jsonb_build_object(
           'writeMode','suggest',
           'recordSelector', jsonb_build_object('kind','singleton'),
           'validateBeforeCommit', false),
         'actionBriefSegments', jsonb_build_array(
           jsonb_build_object('type','text','value','File each positioning gap from '),
           jsonb_build_object('type','variable','resolvedPath','{{think.think-0.output}}'),
           jsonb_build_object('type','text','value',' as a suggestion in the Positioning inbox.'))))
   ),
   'edges', jsonb_build_array(
     jsonb_build_object('id','e-t-hs','source','trigger-0','target','hs-0','markerEnd', jsonb_build_object('type','arrowclosed')),
     jsonb_build_object('id','e-t-vee','source','trigger-0','target','vee-0','markerEnd', jsonb_build_object('type','arrowclosed')),
     jsonb_build_object('id','e-hs-agg','source','hs-0','target','agg-0','markerEnd', jsonb_build_object('type','arrowclosed')),
     jsonb_build_object('id','e-vee-agg','source','vee-0','target','agg-0','markerEnd', jsonb_build_object('type','arrowclosed')),
     jsonb_build_object('id','e-agg-think','source','agg-0','target','think-0','markerEnd', jsonb_build_object('type','arrowclosed')),
     jsonb_build_object('id','e-think-update','source','think-0','target','update-0','markerEnd', jsonb_build_object('type','arrowclosed'))
   )
 ))
ON CONFLICT (agent_id) DO UPDATE
  SET name              = EXCLUDED.name,
      description       = EXCLUDED.description,
      category          = EXCLUDED.category,
      direction         = EXCLUDED.direction,
      trigger_type      = EXCLUDED.trigger_type,
      primary_beneficiary = EXCLUDED.primary_beneficiary,
      context_scope     = EXCLUDED.context_scope,
      delivery_channels = EXCLUDED.delivery_channels,
      is_featured       = EXCLUDED.is_featured,
      value_score       = EXCLUDED.value_score,
      canvas_data       = EXCLUDED.canvas_data;
