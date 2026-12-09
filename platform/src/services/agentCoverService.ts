import { supabase } from '@/integrations/supabase/client';

const BUCKET = 'agent-covers';

/** Max upload size in bytes — 8 MB. The card cover renders at ~600x400, so
 *  anything larger is wasted bandwidth and a sign the user picked the wrong
 *  asset. Validation is client-side only; storage policies don't enforce it. */
export const MAX_COVER_BYTES = 8 * 1024 * 1024;

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']);

export interface UploadAgentCoverError {
  message: string;
  code: 'too_large' | 'bad_mime' | 'upload_failed';
}

export interface UploadAgentCoverResult {
  url: string | null;
  error?: UploadAgentCoverError;
}

/** Upload an agent cover image to the `agent-covers` storage bucket and
 *  return its public URL. Mirrors `uploadPersonaImage` from
 *  src/services/personaImageService.ts. */
export async function uploadAgentCover(file: File, agentName: string): Promise<UploadAgentCoverResult> {
  if (file.size > MAX_COVER_BYTES) {
    return { url: null, error: { code: 'too_large', message: `Image must be under ${MAX_COVER_BYTES / 1024 / 1024} MB.` } };
  }
  if (!ALLOWED_MIME.has(file.type)) {
    return { url: null, error: { code: 'bad_mime', message: 'Only JPEG, PNG, WebP, AVIF, or GIF images are supported.' } };
  }

  try {
    const timestamp = Date.now();
    const slug = agentName.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '') || 'agent';
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const fileName = `${slug}-${timestamp}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(fileName, file, { upsert: false });

    if (uploadError) throw uploadError;

    const { data } = supabase.storage.from(BUCKET).getPublicUrl(fileName);
    return { url: data.publicUrl };
  } catch (err) {
    console.error('Agent cover upload failed:', err);
    return {
      url: null,
      error: { code: 'upload_failed', message: err instanceof Error ? err.message : 'Upload failed.' },
    };
  }
}
