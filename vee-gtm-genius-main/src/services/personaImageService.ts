
import { supabase } from "@/integrations/supabase/client";

export interface PersonaForImageGeneration {
  id?: string;
  name: string;
  role_title: string;
  buyer_type: string;
  industry?: string;
  company_size?: string;
  years_experience?: number;
}

export interface PersonaImageResult {
  personaId?: string;
  personaName: string;
  imageUrl: string | null;
  success: boolean;
  error?: string;
}

export async function generatePersonaImages(personas: PersonaForImageGeneration[]): Promise<PersonaImageResult[]> {
  try {
    const { data, error } = await supabase.functions.invoke('generate-persona-images', {
      body: { personas }
    });

    if (error) {
      throw error;
    }

    return data.results;
  } catch (error) {
    console.error('Error generating persona images:', error);
    throw error;
  }
}

export async function uploadPersonaImage(file: File, personaName: string): Promise<string | null> {
  try {
    // Create unique filename
    const timestamp = Date.now();
    const personaSlug = personaName.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    const fileExtension = file.name.split('.').pop() || 'jpg';
    const fileName = `${personaSlug}-uploaded-${timestamp}.${fileExtension}`;
    
    // Upload to Supabase storage
    const { data, error } = await supabase.storage
      .from('persona-images')
      .upload(fileName, file, {
        upsert: false
      });

    if (error) {
      throw error;
    }

    // Get public URL
    const { data: { publicUrl } } = supabase.storage
      .from('persona-images')
      .getPublicUrl(fileName);

    return publicUrl;
  } catch (error) {
    console.error('Error uploading persona image:', error);
    return null;
  }
}

export async function downloadAndStoreImage(imageUrl: string, fileName: string): Promise<string | null> {
  try {
    // Download the image
    const response = await fetch(imageUrl);
    if (!response.ok) {
      throw new Error('Failed to download image');
    }

    const blob = await response.blob();
    
    // Upload to Supabase storage
    const { data, error } = await supabase.storage
      .from('persona-images')
      .upload(fileName, blob, {
        contentType: 'image/png',
        upsert: false
      });

    if (error) {
      throw error;
    }

    // Get public URL
    const { data: { publicUrl } } = supabase.storage
      .from('persona-images')
      .getPublicUrl(fileName);

    return publicUrl;
  } catch (error) {
    console.error('Error storing image:', error);
    return null;
  }
}
