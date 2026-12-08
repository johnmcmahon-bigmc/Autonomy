
-- 1) Create a dedicated public bucket for persona images
insert into storage.buckets (id, name, public)
values ('persona-images', 'persona-images', true)
on conflict (id) do nothing;

-- 2) Public read access for this bucket
create policy "Public read for persona images"
on storage.objects
for select
to public
using (bucket_id = 'persona-images');

-- 3) Allow uploads (INSERT only) from the client to this bucket
-- We will avoid upserts in code and use unique filenames per upload.
create policy "Allow uploads to persona images bucket (anon+auth)"
on storage.objects
for insert
to public
with check (bucket_id = 'persona-images');

-- 4) Do NOT grant update/delete to public (keeps objects immutable from the client).
-- Service role (used by edge functions) can always manage objects, so no policy is needed for it.
