import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { generatePersonaImages } from '@/services/personaImageService';

export function usePersonaGeneration() {
  const [generatingPersonas, setGeneratingPersonas] = useState(false);
  const [generatingImages, setGeneratingImages] = useState<Set<string>>(new Set());
  const { toast } = useToast();

  const generatePersonas = useCallback(async (
    productId: string,
    icpData: any,
    user: any,
    setRLSContext: () => Promise<boolean>,
    onSuccess: () => void
  ) => {
    if (!productId || !user) return;
    
    setGeneratingPersonas(true);
    try {
      // Call the edge function with proper error handling
      const { data, error } = await supabase.functions.invoke('ai-persona-generator', {
        body: { 
          productId,
          icpData,
          count: 3
        }
      });

      if (error) {
        console.error('Edge function error:', error);
        throw new Error(error.message || 'Failed to generate personas');
      }

      if (!data?.personas || !Array.isArray(data.personas)) {
        throw new Error('Invalid response from AI service');
      }

      // Set RLS context before database operations
      const contextSet = await setRLSContext();
      if (!contextSet) {
        throw new Error('Authentication failed');
      }
      
      // Save generated personas to database
      const personasToSave = data.personas.map((persona: any) => ({
        ...persona,
        product_id: productId
      }));
      
      const { error: saveError } = await supabase
        .from('personas')
        .insert(personasToSave);
        
      if (saveError) {
        console.error('Database save error:', saveError);
        throw new Error('Failed to save personas to database');
      }
      
      // Trigger success callback to refresh data
      onSuccess();
      
      toast({
        title: "Success",
        description: `Generated ${data.personas.length} AI personas based on your ICP data`,
      });
    } catch (error: any) {
      console.error('Error generating personas:', error);
      toast({
        title: "Generation Failed",
        description: error.message || "Failed to generate AI personas. Please try again.",
        variant: "destructive",
      });
    } finally {
      setGeneratingPersonas(false);
    }
  }, [toast]);

  const generatePersonaImage = useCallback(async (
    persona: any,
    user: any,
    setRLSContext: () => Promise<boolean>,
    onSuccess: (personaId: string, imageUrl: string) => void
  ) => {
    if (!user) return;
    
    try {
      setGeneratingImages(prev => new Set([...prev, persona.id]));
      
      const personaData = {
        id: persona.id,
        name: persona.name,
        role_title: persona.role_title,
        buyer_type: persona.buyer_type,
        industry: persona.industry,
        company_size: persona.company_size,
        years_experience: persona.experience_years
      };
      
      // Generate image using AI service
      const results = await generatePersonaImages([personaData]);
      
      if (!results[0]?.success || !results[0]?.imageUrl) {
        throw new Error(results[0]?.error || 'Failed to generate image');
      }

      // Set RLS context before database update
      const contextSet = await setRLSContext();
      if (!contextSet) {
        throw new Error('Authentication failed');
      }
      
      // Update persona with new image in database
      const { error: updateError } = await supabase
        .from('personas')
        .update({ image_url: results[0].imageUrl })
        .eq('id', persona.id);
        
      if (updateError) {
        console.error('Database update error:', updateError);
        throw new Error('Failed to save image to database');
      }
      
      // Trigger success callback
      onSuccess(persona.id, results[0].imageUrl);
      
      toast({
        title: "Success",
        description: `Generated AI image for ${persona.name}`,
      });
    } catch (error: any) {
      console.error('Error generating image:', error);
      toast({
        title: "Image Generation Failed",
        description: error.message || "Failed to generate persona image. Please try again.",
        variant: "destructive",
      });
    } finally {
      setGeneratingImages(prev => {
        const newSet = new Set(prev);
        newSet.delete(persona.id);
        return newSet;
      });
    }
  }, [toast]);

  return {
    generatingPersonas,
    generatingImages,
    generatePersonas,
    generatePersonaImage
  };
}