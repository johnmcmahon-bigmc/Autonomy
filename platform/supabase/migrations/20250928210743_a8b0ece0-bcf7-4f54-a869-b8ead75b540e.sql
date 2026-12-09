-- Create storage buckets for enablement assets and buyer room templates
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES 
  ('enablement-assets', 'enablement-assets', false, 52428800, ARRAY['image/*', 'video/*', 'audio/*', 'application/pdf', 'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']),
  ('buyer-room-templates', 'buyer-room-templates', false, 52428800, ARRAY['image/*', 'video/*', 'audio/*', 'application/pdf', 'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation']);

-- RLS policies for enablement-assets bucket
CREATE POLICY "Org members can view enablement assets" 
ON storage.objects 
FOR SELECT 
USING (
  bucket_id = 'enablement-assets' 
  AND EXISTS (
    SELECT 1 
    FROM enablement_assets ea
    JOIN team_members tm ON EXISTS (
      SELECT 1 FROM teams t WHERE t.id = tm.team_id AND t.organization_id = ea.organization_id
    )
    WHERE ea.file_url = CONCAT('enablement-assets/', (storage.foldername(name))[1], '/', (storage.filename(name)))
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Org members can upload enablement assets" 
ON storage.objects 
FOR INSERT 
WITH CHECK (
  bucket_id = 'enablement-assets' 
  AND get_current_clerk_user_id()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Org members can update their enablement assets" 
ON storage.objects 
FOR UPDATE 
USING (
  bucket_id = 'enablement-assets' 
  AND get_current_clerk_user_id()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Org members can delete their enablement assets" 
ON storage.objects 
FOR DELETE 
USING (
  bucket_id = 'enablement-assets' 
  AND get_current_clerk_user_id()::text = (storage.foldername(name))[1]
);

-- RLS policies for buyer-room-templates bucket
CREATE POLICY "Org members can view buyer room templates" 
ON storage.objects 
FOR SELECT 
USING (
  bucket_id = 'buyer-room-templates' 
  AND EXISTS (
    SELECT 1 
    FROM buyer_rooms br
    JOIN team_members tm ON EXISTS (
      SELECT 1 FROM teams t WHERE t.id = tm.team_id AND t.organization_id = br.organization_id
    )
    WHERE tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Org members can upload buyer room templates" 
ON storage.objects 
FOR INSERT 
WITH CHECK (
  bucket_id = 'buyer-room-templates' 
  AND get_current_clerk_user_id()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Org members can update buyer room templates" 
ON storage.objects 
FOR UPDATE 
USING (
  bucket_id = 'buyer-room-templates' 
  AND get_current_clerk_user_id()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Org members can delete buyer room templates" 
ON storage.objects 
FOR DELETE 
USING (
  bucket_id = 'buyer-room-templates' 
  AND get_current_clerk_user_id()::text = (storage.foldername(name))[1]
);