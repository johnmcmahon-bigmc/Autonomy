import { generatePersonaImages, downloadAndStoreImage, type PersonaForImageGeneration } from "@/services/personaImageService";

export interface GenerateImageParams {
  prompt: string;
  width?: number;
  height?: number;
  model?: "flux.schnell" | "flux.dev";
}

export async function generate_image(params: GenerateImageParams): Promise<Blob> {
  const { prompt, width = 512, height = 512, model = "flux.schnell" } = params;
  
  // Create a placeholder image for fallback
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  
  if (!ctx) {
    throw new Error('Could not get canvas context');
  }
  
  // Create a gradient background
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, '#594CE8');
  gradient.addColorStop(1, '#594CE8');
  
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  
  // Add some text
  ctx.fillStyle = 'white';
  ctx.font = '16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AI Generated', width / 2, height / 2 - 10);
  ctx.fillText('Portrait', width / 2, height / 2 + 10);
  
  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        throw new Error('Failed to create image blob');
      }
    }, 'image/png');
  });
}

export async function generatePersonaImage(persona: PersonaForImageGeneration): Promise<string | null> {
  try {
    const results = await generatePersonaImages([persona]);
    const result = results[0];
    
    if (result.success && result.imageUrl) {
      // Download and store the image in Supabase storage
      const fileName = `${persona.name.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}.png`;
      const storedUrl = await downloadAndStoreImage(result.imageUrl, fileName);
      return storedUrl;
    }
    
    return null;
  } catch (error) {
    console.error('Error generating persona image:', error);
    return null;
  }
}