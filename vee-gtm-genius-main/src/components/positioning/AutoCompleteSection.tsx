import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Wand2 } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { VeeCircleCheck } from '@/components/icons/VeeIcons';
import { useCurrentProduct } from '@/hooks/useCurrentProduct';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface AutoCompleteSectionProps {
  productId: string;
  canvasId?: string;
  onUpdate: (data: any) => void;
}

export const AutoCompleteSection: React.FC<AutoCompleteSectionProps> = ({
  productId,
  canvasId,
  onUpdate
}) => {
  const [isGenerating, setIsGenerating] = useState(false);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const { toast } = useToast();
  const { product } = useCurrentProduct();

  const generateAutoComplete = async () => {
    if (!productId) return;
    
    setIsGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke('positioning-suggestions', {
        body: { product_id: productId }
      });

      if (error) throw error;

      if (data?.suggestions) {
        setSuggestions(data.suggestions);
        toast({
          title: "Auto-complete suggestions generated",
          description: `Generated ${data.suggestions.length} suggestions for your positioning canvas.`,
        });
      }
    } catch (error) {
      console.error('Auto-complete generation failed:', error);
      toast({
        title: "Generation failed",
        description: error instanceof Error ? error.message : "Failed to generate suggestions. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const applySuggestion = (suggestion: any) => {
    onUpdate(suggestion);
    // Remove applied suggestion from list
    setSuggestions(prev => prev.filter(s => s.id !== suggestion.id));
    toast({
      title: "Suggestion applied",
      description: "The positioning canvas has been updated with the suggested content.",
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Wand2 className="h-5 w-5" />
          Auto-Complete Canvas
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            AI-powered suggestions to help complete your positioning canvas based on your product data.
          </p>
          <Button
            onClick={generateAutoComplete}
            disabled={isGenerating}
            variant="outline"
            size="sm"
          >
            {isGenerating ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Wand2 className="h-4 w-4 mr-2" />
            )}
            Generate Suggestions
          </Button>
        </div>

        {suggestions.length > 0 && (
          <div className="space-y-3">
            <h4 className="font-medium">Suggestions</h4>
            {suggestions.map((suggestion, index) => (
              <div key={index} className="border rounded-ds-8 p-3 bg-muted/30">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge variant="secondary" className="text-xs">
                        {suggestion.target_path?.replace('.', ' → ') || 'General'}
                      </Badge>
                      {suggestion.confidence && (
                        <Badge variant="outline" className="text-xs">
                          {Math.round(suggestion.confidence * 100)}% confidence
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm mb-2">{suggestion.proposed_value}</p>
                    {suggestion.rationale && (
                      <p className="text-xs text-muted-foreground">{suggestion.rationale}</p>
                    )}
                  </div>
                  <Button
                    onClick={() => applySuggestion(suggestion)}
                    size="sm"
                    variant="outline"
                    className="ml-2"
                  >
                    <VeeCircleCheck className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {suggestions.length === 0 && !isGenerating && (
          <div className="text-center py-8 text-muted-foreground">
            <Wand2 className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">Click "Generate Suggestions" to get AI-powered recommendations for your positioning canvas.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};