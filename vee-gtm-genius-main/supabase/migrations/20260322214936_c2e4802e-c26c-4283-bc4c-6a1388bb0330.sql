-- Drop 21 superfluous tables identified in the database audit
-- All tables have zero references in frontend or edge function code

DROP TABLE IF EXISTS public.ad_assets CASCADE;
DROP TABLE IF EXISTS public.data_ontology CASCADE;
DROP TABLE IF EXISTS public.digest_feedback CASCADE;
DROP TABLE IF EXISTS public.digest_recipients CASCADE;
DROP TABLE IF EXISTS public.gtm_roadmap CASCADE;
DROP TABLE IF EXISTS public.heygen_settings CASCADE;
DROP TABLE IF EXISTS public.metrics_timeseries CASCADE;
DROP TABLE IF EXISTS public.missions CASCADE;
DROP TABLE IF EXISTS public.pillars CASCADE;
DROP TABLE IF EXISTS public.value_pillars CASCADE;
DROP TABLE IF EXISTS public.prompt_logs CASCADE;
DROP TABLE IF EXISTS public.prompts CASCADE;
DROP TABLE IF EXISTS public.utm_definitions CASCADE;
DROP TABLE IF EXISTS public.post_edit_history CASCADE;
DROP TABLE IF EXISTS public.comp_asset_embeddings CASCADE;
DROP TABLE IF EXISTS public.comp_objection_events CASCADE;
DROP TABLE IF EXISTS public.comp_objections CASCADE;
DROP TABLE IF EXISTS public.comp_rebuttals CASCADE;
DROP TABLE IF EXISTS public.comp_vee_feature_scores CASCADE;
DROP TABLE IF EXISTS public.comp_feature_catalog CASCADE;
DROP TABLE IF EXISTS public.comp_competitor_feature_scores CASCADE;