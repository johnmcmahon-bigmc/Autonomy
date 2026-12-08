-- Backfills cover_image_url for the 42 agents that fell through the original
-- 20260513000002 seed. Sources the artwork from /public/agent-covers/ so the
-- images ship with the build and resolve against the app origin in both dev
-- and prod. Each row is gated on cover_image_url IS NULL so a database that
-- has been edited via the canvas builder is left untouched.

-- ── Numeric-ID agents from the original star_library seed ──
UPDATE public.star_library SET cover_image_url = '/agent-covers/ast_016.png' WHERE agent_id = 'ast_016' AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/cs_011.png'  WHERE agent_id = 'cs_011'  AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/exe_011.png' WHERE agent_id = 'exe_011' AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/exe_012.png' WHERE agent_id = 'exe_012' AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/exe_013.png' WHERE agent_id = 'exe_013' AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/mkt_002.png' WHERE agent_id = 'mkt_002' AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/mkt_003.png' WHERE agent_id = 'mkt_003' AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/mkt_004.png' WHERE agent_id = 'mkt_004' AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/mkt_006.png' WHERE agent_id = 'mkt_006' AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/mkt_007.png' WHERE agent_id = 'mkt_007' AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/mkt_008.png' WHERE agent_id = 'mkt_008' AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/mkt_009.png' WHERE agent_id = 'mkt_009' AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/mkt_010.png' WHERE agent_id = 'mkt_010' AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/mkt_015.png' WHERE agent_id = 'mkt_015' AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/mkt_018.png' WHERE agent_id = 'mkt_018' AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/prd_003.png' WHERE agent_id = 'prd_003' AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/prd_006.png' WHERE agent_id = 'prd_006' AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/prd_008.png' WHERE agent_id = 'prd_008' AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/sls_010.png' WHERE agent_id = 'sls_010' AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/sls_011.png' WHERE agent_id = 'sls_011' AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/sls_012.png' WHERE agent_id = 'sls_012' AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/sls_013.png' WHERE agent_id = 'sls_013' AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/sls_014.png' WHERE agent_id = 'sls_014' AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/sls_015.png' WHERE agent_id = 'sls_015' AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/sls_016.png' WHERE agent_id = 'sls_016' AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/sls_017.png' WHERE agent_id = 'sls_017' AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/sls_018.png' WHERE agent_id = 'sls_018' AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/sls_019.png' WHERE agent_id = 'sls_019' AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/sls_020.png' WHERE agent_id = 'sls_020' AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/sls_021.png' WHERE agent_id = 'sls_021' AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/sls_022.png' WHERE agent_id = 'sls_022' AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/vee_023.png' WHERE agent_id = 'vee_023' AND cover_image_url IS NULL;

-- ── Slug-ID agents from the GTM Playbooks collection ──
UPDATE public.star_library SET cover_image_url = '/agent-covers/abm-account-builder.png'              WHERE agent_id = 'abm-account-builder'              AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/account-tiering-scoring-agent.png'   WHERE agent_id = 'account-tiering-scoring-agent'   AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/cold-email-message-coach.png'        WHERE agent_id = 'cold-email-message-coach'        AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/competitor-movement-sentinel.png'    WHERE agent_id = 'competitor-movement-sentinel'    AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/content-engagement-revenue-tracker.png' WHERE agent_id = 'content-engagement-revenue-tracker' AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/dark-funnel-signal-miner.png'        WHERE agent_id = 'dark-funnel-signal-miner'        AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/founder-voice-content-engine.png'    WHERE agent_id = 'founder-voice-content-engine'    AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/inbound-red-carpet-pro.png'          WHERE agent_id = 'inbound-red-carpet-pro'          AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/launch-command-agent.png'            WHERE agent_id = 'launch-command-agent'            AND cover_image_url IS NULL;
UPDATE public.star_library SET cover_image_url = '/agent-covers/linkedin-to-blog-publisher.png'      WHERE agent_id = 'linkedin-to-blog-publisher'      AND cover_image_url IS NULL;
