-- Storage bucket for per-agent cover images (Phase 2 of My Agents redesign).
-- Mirrors the persona-images pattern: public read, authenticated insert, no
-- update/delete from the client (immutable filenames via timestamp + slug).

INSERT INTO storage.buckets (id, name, public)
VALUES ('agent-covers', 'agent-covers', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read for agent covers"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'agent-covers');

CREATE POLICY "Allow uploads to agent covers bucket (anon+auth)"
ON storage.objects
FOR INSERT
TO public
WITH CHECK (bucket_id = 'agent-covers');
