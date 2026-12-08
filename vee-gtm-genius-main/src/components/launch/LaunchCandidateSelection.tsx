import { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Calendar, Target, Users, ExternalLink, RefreshCw, GitBranch, Package, Filter } from "@/components/icons/ds";
import { useCurrentProduct } from "@/hooks/useCurrentProduct";
import { useLaunchCandidates } from "@/hooks/useLaunchCandidates";
import PageHeader from "@/components/layout/PageHeader";
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@clerk/clerk-react';
import { useToast } from '@/hooks/use-toast';
import { getIntegrationIcon } from '@/lib/integrationIcons';

interface Candidate {
  id: string;
  name: string;
  source: 'linear' | 'productboard' | 'prodpad';
  date: string;
  status: string;
  completionPercent?: number;
  tags?: string[];
  owner?: {
    id: string;
    name: string;
  };
}

interface LaunchCandidateSelectionProps {
  onCandidateSelected: (candidate: Candidate | null) => void;
  onBack: () => void;
}

export default function LaunchCandidateSelection({ onCandidateSelected, onBack }: LaunchCandidateSelectionProps) {
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);
  const [createFromScratch, setCreateFromScratch] = useState(false);
  const [integrations, setIntegrations] = useState<{linear: boolean, productboard: boolean, prodpad: boolean}>({linear: false, productboard: false, prodpad: false});
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [activeFilters, setActiveFilters] = useState<Set<string>>(new Set(['linear', 'productboard', 'prodpad']));
  const { product } = useCurrentProduct();
  const { candidates, isLoading, isScanning, refetch } = useLaunchCandidates(product?.id);
  const { user } = useUser();
  const { toast } = useToast();

  useEffect(() => {
    checkIntegrations();
  }, [product?.id, user]);

  const checkIntegrations = async () => {
    if (!product?.id || !user) return;

    try {
      const { data, error } = await supabase.rpc('get_product_integrations' as any, {
        p_user_id: user.id,
        p_product_id: product.id,
        p_types: ['linear', 'productboard', 'prodpad']
      });

      if (error) throw error;

      const rows = (data as any[]) || [];
      const hasLinear = rows.some(i => i.integration_type === 'linear');
      const hasProductboard = rows.some(i => i.integration_type === 'productboard');
      const hasProdPad = rows.some(i => i.integration_type === 'prodpad');
      
      setIntegrations({
        linear: hasLinear,
        productboard: hasProductboard,
        prodpad: hasProdPad
      });
    } catch (err) {
      console.error('Error checking integrations:', err);
    }
  };

  const handleRescan = async () => {
    if (!product?.id || !user) return;
    
    setIsRefreshing(true);
    try {
      // Get integration IDs for Linear, Productboard, and ProdPad
      const { data: allIntegrations, error } = await supabase.rpc('get_product_integrations' as any, {
        p_user_id: user.id,
        p_product_id: product.id,
        p_types: ['linear', 'productboard', 'prodpad']
      });

      if (error) throw error;

      const promises = [];
      
      if (integrations.linear) {
        const linearIntegration = allIntegrations?.find(i => i.integration_type === 'linear');
        if (linearIntegration) {
          promises.push(
            supabase.functions.invoke('linear-sync', {
              body: { integration_id: linearIntegration.id }
            })
          );
        }
      }
      
      if (integrations.productboard) {
        const productboardIntegration = allIntegrations?.find(i => i.integration_type === 'productboard');
        if (productboardIntegration) {
          promises.push(
            supabase.functions.invoke('productboard-sync', {
              body: { integration_id: productboardIntegration.id }
            })
          );
        }
      }
      
      if (integrations.prodpad) {
        const prodpadIntegration = allIntegrations?.find(i => i.integration_type === 'prodpad');
        if (prodpadIntegration) {
          promises.push(
            supabase.functions.invoke('prodpad-sync', {
              body: { integrationId: prodpadIntegration.id }
            })
          );
        }
      }
      
      const results = await Promise.allSettled(promises);
      const errors = results.filter(r => r.status === 'rejected');
      
      if (errors.length > 0) {
        throw new Error(`${errors.length} sync(s) failed`);
      }
      
      // Refetch candidates in place instead of reloading
      await refetch();
      
      toast({
        title: "Rescan complete",
        description: "Latest releases have been synced from your connected tools."
      });
    } catch (err) {
      console.error('Error rescanning:', err);
      toast({
        title: "Rescan failed", 
        description: "There was an error syncing your releases. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleCandidateClick = (candidate: Candidate) => {
    if (createFromScratch) {
      setCreateFromScratch(false);
    }
    setSelectedCandidate(selectedCandidate?.id === candidate.id ? null : candidate);
  };

  const handleCreateFromScratchChange = (checked: boolean) => {
    setCreateFromScratch(checked);
    if (checked) {
      setSelectedCandidate(null);
    }
  };

  const handleContinue = () => {
    onCandidateSelected(createFromScratch ? null : selectedCandidate);
  };

  const toggleFilter = (source: string) => {
    const newFilters = new Set(activeFilters);
    if (newFilters.has(source)) {
      newFilters.delete(source);
    } else {
      newFilters.add(source);
    }
    setActiveFilters(newFilters);
    
    // Clear selection if the selected candidate's source is now filtered out
    if (selectedCandidate && !newFilters.has(selectedCandidate.source)) {
      setSelectedCandidate(null);
    }
  };

  const filteredCandidates = candidates.filter(candidate => 
    activeFilters.has(candidate.source)
  );

  const getFilterButtonStyle = (source: string, isActive: boolean) => {
    const baseClasses = "w-full min-w-0 justify-center h-12 px-3 border-2 rounded-ds-12 transition-all duration-200 flex items-center gap-3";
    if (isActive) {
      return `${baseClasses} bg-primary/10 border-primary text-primary hover:bg-primary/20`;
    }
    return `${baseClasses} bg-background border-muted hover:border-muted-foreground/50 text-muted-foreground hover:text-foreground`;
  };

  const getSourceBadge = (source: string) => {
    const colors = {
      linear: "bg-[#F5F3FF] text-[#594CE8] dark:bg-[#594CE8] dark:text-[#E1DBFF]",
      productboard: "bg-[#594CE8] text-[#F8F8FF]",
      prodpad: "bg-[#52c49d] text-[#F8F8FF]"
    };
    
    return (
      <Badge variant="outline" className={colors[source as keyof typeof colors]}>
        {source === 'linear' ? 'Linear' : source === 'productboard' ? 'Productboard' : 'ProdPad'}
      </Badge>
    );
  };

  const renderScanningState = () => (
    <div className="flex flex-col items-center justify-center min-h-[40vh]">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mb-4"></div>
      <p className="text-lg font-medium mb-2">Scanning Linear, Productboard, and ProdPad for upcoming launches…</p>
      <p className="text-muted-foreground">This may take a few moments</p>
    </div>
  );

  const renderCandidateCard = (candidate: Candidate) => {
    const isSelected = selectedCandidate?.id === candidate.id;
    
    return (
      <Card 
        key={candidate.id}
        className={`cursor-pointer transition-all duration-200 hover:shadow-card relative ${
          isSelected 
            ? 'ring-2 ring-primary shadow-card shadow-primary/20' 
            : 'hover:border-primary/50'
        }`}
        onClick={() => handleCandidateClick(candidate)}
      >
        {/* Selection Circle */}
        <div className="absolute top-3 right-3 z-10">
          <div 
            className={`w-6 h-6 rounded-full border-2 transition-colors ${
              isSelected 
                ? 'bg-primary border-primary' 
                : 'border-muted-foreground/30 bg-background'
            }`}
          >
            {isSelected && (
              <svg 
                className="w-4 h-4 text-primary-foreground absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2" 
                fill="currentColor" 
                viewBox="0 0 20 20"
              >
                <path 
                  fillRule="evenodd" 
                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" 
                  clipRule="evenodd" 
                />
              </svg>
            )}
          </div>
        </div>
        
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between">
            <div className="flex-1 pr-10"> {/* Add right padding to avoid overlap with selection circle */}
              <CardTitle className="text-lg mb-2 line-clamp-2">
                {candidate.name}
              </CardTitle>
              <div className="flex items-center gap-2 flex-wrap">
                {getSourceBadge(candidate.source)}
                <Badge variant="outline" className="text-xs">
                  {candidate.status}
                </Badge>
              </div>
            </div>
            {candidate.completionPercent !== undefined && (
              <div className="text-right ml-2">
                <div className="text-sm font-medium">{candidate.completionPercent}%</div>
                <div className="text-xs text-muted-foreground">complete</div>
              </div>
            )}
          </div>
        </CardHeader>
        
        <CardContent className="pt-0">
          <div className="flex items-center gap-4 text-sm text-muted-foreground mb-3">
            <div className="flex items-center gap-1">
              <Calendar className="w-4 h-4" />
              <span>{new Date(candidate.date).toLocaleDateString()}</span>
            </div>
            {candidate.owner && (
              <div className="flex items-center gap-1">
                <Users className="w-4 h-4" />
                <span>{candidate.owner.name}</span>
              </div>
            )}
          </div>
          
          {candidate.tags && candidate.tags.length > 0 && (
            <div className="flex gap-1 flex-wrap">
              {candidate.tags.map((tag, index) => (
                <Badge key={index} variant="secondary" className="text-xs">
                  {tag}
                </Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="mx-auto w-full max-w-screen-md px-4 sm:px-6 overflow-x-hidden space-y-6">
      <PageHeader 
        title="Choose what you'd like to launch"
        actions={
          <Button variant="outline" onClick={onBack}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
        }
      />

      {isScanning ? (
        renderScanningState()
      ) : (
        <div className="space-y-6">
          {/* Integration Source Filter */}
          {(integrations.linear || integrations.productboard || integrations.prodpad) && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Filter className="w-4 h-4" />
                Filter by source
              </div>
              <div className="grid grid-cols-3 gap-3 sm:flex sm:gap-3 sm:justify-start">
                {integrations.linear && (
                  <Button
                    variant="ghost"
                    className={getFilterButtonStyle('linear', activeFilters.has('linear'))}
                    onClick={() => toggleFilter('linear')}
                  >
                    <img 
                      src={getIntegrationIcon('Linear')} 
                      alt="Linear" 
                      className="w-5 h-5"
                    />
                    <span className="font-medium hidden sm:inline">Linear</span>
                    <Badge variant="secondary" className="text-xs">
                      {candidates.filter(c => c.source === 'linear').length}
                    </Badge>
                  </Button>
                )}
                {integrations.productboard && (
                  <Button
                    variant="ghost"
                    className={getFilterButtonStyle('productboard', activeFilters.has('productboard'))}
                    onClick={() => toggleFilter('productboard')}
                  >
                    <img 
                      src={getIntegrationIcon('Productboard')} 
                      alt="Productboard" 
                      className="w-5 h-5"
                    />
                    <span className="font-medium hidden sm:inline">Productboard</span>
                    <Badge variant="secondary" className="text-xs">
                      {candidates.filter(c => c.source === 'productboard').length}
                    </Badge>
                  </Button>
                )}
                {integrations.prodpad && (
                  <Button
                    variant="ghost"
                    className={getFilterButtonStyle('prodpad', activeFilters.has('prodpad'))}
                    onClick={() => toggleFilter('prodpad')}
                  >
                    <img 
                      src={getIntegrationIcon('ProdPad')} 
                      alt="ProdPad" 
                      className="w-5 h-5"
                    />
                    <span className="font-medium hidden sm:inline">ProdPad</span>
                    <Badge variant="secondary" className="text-xs">
                      {candidates.filter(c => c.source === 'prodpad').length}
                    </Badge>
                  </Button>
                )}
              </div>
              {activeFilters.size === 0 && (
                <div className="text-sm text-[#594CE8] bg-[#F5F3FF] dark:bg-[#594CE8]/20 p-3 rounded-ds-8">
                  No sources selected. Click on a source above to show its candidates.
                </div>
              )}
            </div>
          )}

          {filteredCandidates.length > 0 ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 min-w-0">
                {filteredCandidates.map(renderCandidateCard)}
              </div>
              {(integrations.linear || integrations.productboard || integrations.prodpad) && (
                <div className="flex justify-center">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleRescan}
                    disabled={isRefreshing}
                    className="gap-2"
                  >
                    <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                    {isRefreshing ? 'Rescanning...' : 'Rescan for updates'}
                  </Button>
                </div>
              )}
            </div>
          ) : candidates.length > 0 ? (
            <div className="text-center py-12">
              <Filter className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">No releases match your filter</h3>
              <p className="text-muted-foreground mb-4">
                Try selecting different sources or clear your filters to see all available releases.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setActiveFilters(new Set(['linear', 'productboard', 'prodpad']))}
                className="gap-2"
              >
                <Filter className="h-4 w-4" />
                Show all sources
              </Button>
            </div>
          ) : !integrations.linear && !integrations.productboard && !integrations.prodpad ? (
            <div className="text-center py-12">
              <Package className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">Connect your tools to find releases</h3>
              <p className="text-muted-foreground mb-4">
                Connect Linear, Productboard, or ProdPad to automatically detect upcoming releases and create launch plans.
              </p>
              <div className="flex gap-2 justify-center">
                <Button variant="outline" className="gap-2" asChild>
                  <a href="/integrations" target="_blank">
                    <GitBranch className="h-4 w-4" />
                    Connect Linear
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </Button>
                <Button variant="outline" className="gap-2" asChild>
                  <a href="/integrations" target="_blank">
                    <Package className="h-4 w-4" />
                    Connect Productboard
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </Button>
                <Button variant="outline" className="gap-2" asChild>
                  <a href="/integrations" target="_blank">
                    <Target className="h-4 w-4" />
                    Connect ProdPad
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </Button>
              </div>
            </div>
          ) : (
            <div className="text-center py-12">
              <Target className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">No upcoming releases found</h3>
              <p className="text-muted-foreground mb-4">
                No future-dated projects or releases were found in your connected tools.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={handleRescan}
                disabled={isRefreshing}
                className="gap-2"
              >
                <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                {isRefreshing ? 'Rescanning...' : 'Rescan for updates'}
              </Button>
            </div>
          )}

          {/* Create from scratch option */}
          <Card className={`cursor-pointer transition-all duration-200 hover:shadow-card relative ${
            createFromScratch 
              ? 'ring-2 ring-primary shadow-card shadow-primary/20' 
              : 'hover:border-primary/50'
          }`}
          onClick={() => handleCreateFromScratchChange(!createFromScratch)}>
            {/* Selection Circle */}
            <div className="absolute top-3 right-3 z-10">
              <div 
                className={`w-6 h-6 rounded-full border-2 transition-colors ${
                  createFromScratch 
                    ? 'bg-primary border-primary' 
                    : 'border-muted-foreground/30 bg-background'
                }`}
              >
                {createFromScratch && (
                  <svg 
                    className="w-4 h-4 text-primary-foreground absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2" 
                    fill="currentColor" 
                    viewBox="0 0 20 20"
                  >
                    <path 
                      fillRule="evenodd" 
                      d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" 
                      clipRule="evenodd" 
                    />
                  </svg>
                )}
              </div>
            </div>
            <CardHeader className="pb-3">
              <div className="pr-10"> {/* Add right padding to avoid overlap with selection circle */}
                <CardTitle className="text-lg mb-1">Create from scratch</CardTitle>
                <p className="text-sm text-muted-foreground">Build a custom launch plan without importing from external tools</p>
              </div>
            </CardHeader>
          </Card>

          <div className="w-full">
            <Button 
              size="lg" 
              onClick={handleContinue}
              disabled={!createFromScratch && !selectedCandidate}
              className="w-full bg-gradient-to-r from-primary to-[#0D4BA8] hover:from-primary/90 hover:to-[#0D4BA8]/90"
            >
              Continue with this Launch
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}