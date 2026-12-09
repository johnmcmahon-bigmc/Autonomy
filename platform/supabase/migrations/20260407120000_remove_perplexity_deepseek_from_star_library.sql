-- ── Remove Perplexity and DeepSeek from star_library ────────────────────────
-- Historical seed migrations (20250721..., 20260330..., 20260403...) inserted
-- star templates that reference "Perplexity" in their descriptions, required
-- tools, and canvas action_chain payloads. The app no longer supports
-- Perplexity or DeepSeek as intelligence providers (we now use the Lovable
-- gateway with Claude/OpenAI/Gemini), so this migration cleans the residual
-- references out of the live star_library rows.
--
-- Strategy:
--   1. Swap Perplexity/DeepSeek tokens in human-readable text columns with
--      "market intelligence" so descriptions still read naturally.
--   2. Replace "Perplexity"/"DeepSeek" with "Claude" inside the JSONB
--      required_tools array (so the library card badges fall back to a
--      supported provider).
--   3. Replace the Perplexity/DeepSeek system ids inside the
--      action_chain->nodes->data->source fields with "Claude" so the canvas
--      renders a valid integration icon on load.

BEGIN;

-- 1. Text columns: description + anywhere else that embeds the product name
UPDATE public.star_library
SET description = regexp_replace(description, '(?i)perplexity(\.ai)?', 'market intelligence', 'g')
WHERE description ~* 'perplexity';

UPDATE public.star_library
SET description = regexp_replace(description, '(?i)deepseek', 'market intelligence', 'g')
WHERE description ~* 'deepseek';

UPDATE public.star_library
SET name = regexp_replace(name, '(?i)perplexity', 'Market Intel', 'g')
WHERE name ~* 'perplexity';

UPDATE public.star_library
SET name = regexp_replace(name, '(?i)deepseek', 'Market Intel', 'g')
WHERE name ~* 'deepseek';

-- 2. required_tools jsonb arrays: replace "Perplexity"/"DeepSeek" with "Claude"
UPDATE public.star_library
SET required_tools = (
  SELECT COALESCE(jsonb_agg(DISTINCT
    CASE
      WHEN LOWER(elem #>> '{}') IN ('perplexity', 'deepseek') THEN to_jsonb('Claude'::text)
      ELSE elem
    END
  ), '[]'::jsonb)
  FROM jsonb_array_elements(COALESCE(required_tools, '[]'::jsonb)) AS elem
)
WHERE required_tools::text ~* '(perplexity|deepseek)';

-- 3. action_chain jsonb: rewrite any embedded "Perplexity"/"DeepSeek" strings
--    to "Claude". We do this via text replace because the structure varies
--    (sources, nodes, edges, canonical refs).
UPDATE public.star_library
SET action_chain = replace(
      replace(
        replace(
          replace(action_chain::text,
            '"Perplexity"',  '"Claude"'),
          '"perplexity"',  '"claude"'),
        '"DeepSeek"',   '"Claude"'),
      '"deepseek"',   '"claude"')::jsonb
WHERE action_chain::text ~* '(perplexity|deepseek)';

COMMIT;
