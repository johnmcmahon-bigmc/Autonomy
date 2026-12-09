import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Search } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";

export function CompetitorTestButton({ productId }: { productId: string }) {
  const [testing, setTesting] = useState(false);
  const { toast } = useToast();

  const testDiscovery = async () => {
    if (!productId) {
      toast({
        title: "No Product ID",
        description: "Product ID is required for testing",
        variant: "destructive",
      });
      return;
    }

    setTesting(true);
    try {
      console.log('Testing competitor discovery for product:', productId);
      
      const { data, error } = await supabase.functions.invoke('competitor-discovery', {
        body: { 
          productId: productId, 
          forceRescan: true 
        }
      });

      console.log('Test discovery response:', { data, error });

      if (error) {
        throw new Error(error.message || 'Edge function error');
      }
      
      if (!data?.success) {
        throw new Error(data?.error || 'Discovery failed');
      }
      
      toast({
        title: "✅ Discovery Test Complete",
        description: `Found ${data.competitors_found} competitors, ${data.competitors_inserted} processed`,
      });
      
    } catch (error: any) {
      console.error('Discovery test error:', error);
      toast({
        title: "❌ Discovery Test Failed",
        description: error.message || "Check console for details",
        variant: "destructive",
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <Button 
      onClick={testDiscovery}
      disabled={testing}
      variant="outline"
      className="gap-2"
    >
      {testing ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Search className="h-4 w-4" />
      )}
      Test Discovery
    </Button>
  );
}