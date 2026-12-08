import { useQuery } from '@tanstack/react-query';
import { useUser } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Users, Target, ExternalLink } from "@/components/icons/ds";
import { VeeTrendingUp } from '@/components/icons/VeeIcons';

interface DealAttributionCardProps {
  launchId: string;
}

interface DealAttribution {
  id: string;
  attribution_confidence: number;
  attribution_reason: string;
  utm_match_data: any;
  created_at: string;
  hubspot_deals: {
    deal_name: string;
    amount: number;
    deal_stage: string;
    utm_campaign: string;
    utm_source: string;
  };
  launch_tactics: {
    tactic_type: string;
    objective: string;
  };
}

export function DealAttributionCard({ launchId }: DealAttributionCardProps) {
  const { user } = useUser();

  const { data: attributions, isLoading } = useQuery({
    queryKey: ['deal-attributions', launchId],
    queryFn: async () => {
      if (!user?.id) return [];
      
      await ensureRLSContext(user.id);
      
      const { data, error } = await supabase
        .from('hubspot_deal_attributions')
        .select(`
          id,
          attribution_confidence,
          attribution_reason,
          utm_match_data,
          created_at,
          hubspot_deals!inner(
            deal_name,
            amount,
            deal_stage,
            utm_campaign,
            utm_source
          ),
          launch_tactics!inner(
            tactic_type,
            objective,
            launch_id
          )
        `)
        .eq('launch_tactics.launch_id', launchId)
        .gte('attribution_confidence', 0.3)
        .order('attribution_confidence', { ascending: false });

      if (error) throw error;
      return data as DealAttribution[];
    },
    enabled: !!user && !!launchId,
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="h-5 w-5" />
            Deal Attribution
          </CardTitle>
          <CardDescription>Loading attribution data...</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  if (!attributions || attributions.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="h-5 w-5" />
            Deal Attribution
          </CardTitle>
          <CardDescription>
            No attributed deals found. Connect HubSpot and sync data to see deal attribution.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const totalAttributedValue = attributions.reduce(
    (sum, attr) => sum + (attr.hubspot_deals.amount || 0), 0
  );

  const avgConfidence = attributions.reduce(
    (sum, attr) => sum + attr.attribution_confidence, 0
  ) / attributions.length;

  const getConfidenceBadge = (confidence: number) => {
    if (confidence >= 0.8) return <Badge variant="default">High Confidence</Badge>;
    if (confidence >= 0.6) return <Badge variant="secondary">Medium Confidence</Badge>;
    return <Badge variant="outline">Low Confidence</Badge>;
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Target className="h-5 w-5" />
          Deal Attribution
        </CardTitle>
        <CardDescription>
          AI-matched deals from your launch campaigns
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Summary Stats */}
        <div className="grid grid-cols-3 gap-4">
          <div className="text-center">
            <div className="text-2xl font-bold text-primary">
              {attributions.length}
            </div>
            <div className="text-sm text-muted-foreground">Attributed Deals</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-[#52c49d]">
              £{totalAttributedValue.toLocaleString()}
            </div>
            <div className="text-sm text-muted-foreground">Total Value</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-[#0D4BA8]">
              {Math.round(avgConfidence * 100)}%
            </div>
            <div className="text-sm text-muted-foreground">Avg Confidence</div>
          </div>
        </div>

        {/* Attribution List */}
        <div className="space-y-4">
          <h4 className="font-medium flex items-center gap-2">
            <Users className="h-4 w-4" />
            Recent Attributions
          </h4>
          
          <div className="space-y-3 max-h-64 overflow-y-auto">
            {attributions.slice(0, 10).map((attribution) => (
              <div 
                key={attribution.id}
                className="flex items-start justify-between p-3 border rounded-ds-8 hover:bg-muted/50 transition-colors"
              >
                <div className="space-y-1 flex-1">
                  <div className="font-medium">
                    {attribution.hubspot_deals.deal_name}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {attribution.launch_tactics.tactic_type} → {attribution.hubspot_deals.deal_stage}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {attribution.attribution_reason}
                  </div>
                  {attribution.hubspot_deals.utm_campaign && (
                    <div className="text-xs bg-muted px-2 py-1 rounded">
                      UTM: {attribution.hubspot_deals.utm_campaign}
                    </div>
                  )}
                </div>
                
                <div className="text-right space-y-2">
                  <div className="font-medium text-[#52c49d]">
                    £{(attribution.hubspot_deals.amount || 0).toLocaleString()}
                  </div>
                  {getConfidenceBadge(attribution.attribution_confidence)}
                </div>
              </div>
            ))}
          </div>

          {attributions.length > 10 && (
            <div className="text-center">
              <button className="text-sm text-primary hover:underline flex items-center gap-1 mx-auto">
                View all {attributions.length} attributions
                <ExternalLink className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>

        {/* Performance Indicator */}
        <div className="pt-4 border-t">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <VeeTrendingUp className="h-4 w-4" />
            <span>
              Attribution accuracy improves with consistent UTM tagging across campaigns
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}