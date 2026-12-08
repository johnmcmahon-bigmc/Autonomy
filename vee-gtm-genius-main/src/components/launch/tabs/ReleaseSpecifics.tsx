import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { RefreshCw, ExternalLink, ChevronDown, ChevronUp, Calendar, User, Target, AlertCircle, Clock, Play, Package, GitBranch, Lightbulb } from "@/components/icons/ds";
import { Bug } from "lucide-react";
import { VeeCircleCheck } from '@/components/icons/VeeIcons';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import DOMPurify from 'dompurify';

interface ReleaseSpecificsProps {
  launchId: string;
  productboardReleaseId?: string;
  prodpadInitiativeId?: string;
}

interface ReleaseItem {
  id: string;
  source_type: 'linear' | 'productboard' | 'prodpad';
  source_id: string;
  source_identifier?: string;
  title: string;
  description?: string;
  status?: string;
  priority?: string;
  assignee_name?: string;
  assignee_email?: string;
  due_date?: string;
  estimate?: number;
  url?: string;
  team_name?: string;
  labels?: string[];
  raw_data?: any;
  synced_at?: string;
}

const ReleaseSpecifics: React.FC<ReleaseSpecificsProps> = ({ 
  launchId, 
  productboardReleaseId, 
  prodpadInitiativeId 
}) => {
  const [releaseItems, setReleaseItems] = useState<ReleaseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());
  const [dataSource, setDataSource] = useState<'productboard' | 'linear' | 'prodpad' | null>(null);
  const { user } = useAuth();
  const { toast } = useToast();

  const fetchReleaseData = useCallback(async () => {
    if (!user?.id || !launchId) return;

    try {
      setLoading(true);
      await ensureRLSContext(user.id);

      console.log('Fetching release items for launch:', launchId);

      // Fetch release items from our normalized table
      const { data: items, error } = await supabase
        .from('launch_release_items')
        .select('*')
        .eq('launch_id', launchId)
        .order('synced_at', { ascending: false });

      if (error) {
        throw error;
      }

      console.log('Fetched release items:', items?.length || 0);

      // Cast the items to match our interface
      const typedItems = (items || []).map(item => ({
        ...item,
        source_type: item.source_type as 'linear' | 'productboard' | 'prodpad'
      }));

      setReleaseItems(typedItems);

      // Determine data source from items
      if (typedItems && typedItems.length > 0) {
        setDataSource(typedItems[0].source_type);
      } else {
        // No items found, determine source from launch
        const { data: launch } = await supabase
          .from('launches')
          .select('source_system')
          .eq('id', launchId)
          .single();

        if (launch?.source_system) {
          setDataSource(launch.source_system as 'linear' | 'productboard' | 'prodpad');
        }
      }

    } catch (error) {
      console.error('Error fetching release data:', error);
      toast({
        title: "Error loading release data",
        description: error instanceof Error ? error.message : "Please try refreshing the page.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [launchId, user?.id, toast]);

  useEffect(() => {
    fetchReleaseData();
  }, [fetchReleaseData]);

  const toggleItemExpansion = (itemId: string) => {
    const newExpanded = new Set(expandedItems);
    if (newExpanded.has(itemId)) {
      newExpanded.delete(itemId);
    } else {
      newExpanded.add(itemId);
    }
    setExpandedItems(newExpanded);
  };

  const handleRefresh = async () => {
    if (!user?.id || !dataSource) return;

    try {
      setRefreshing(true);
      await ensureRLSContext(user.id);

      console.log('Refreshing data for source:', dataSource);

      // Trigger sync-release-specifics function to fetch fresh data
      const { error } = await supabase.functions.invoke('sync-release-specifics', {
        body: { launchId }
      });

      if (error) {
        console.error('Error syncing release specifics:', error);
        throw error;
      }

      // Refetch the data
      await fetchReleaseData();

      toast({
        title: "Data refreshed",
        description: "Release data has been updated from the source system.",
      });

    } catch (error) {
      console.error('Error refreshing data:', error);
      toast({
        title: "Error refreshing data",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      });
    } finally {
      setRefreshing(false);
    }
  };

  const normalizeStatus = (status?: string): string => {
    if (!status) return 'planned';
    
    const lower = status.toLowerCase();
    if (lower.includes('complete') || lower.includes('done') || lower.includes('shipped') || lower.includes('released')) {
      return 'completed';
    }
    if (lower.includes('progress') || lower.includes('development') || lower.includes('building') || lower.includes('in progress')) {
      return 'in_progress';
    }
    if (lower.includes('block') || lower.includes('hold') || lower.includes('pause')) {
      return 'blocked';
    }
    return 'planned';
  };

  const formatStatusLabel = (status: string): string => {
    // Convert underscores to spaces and capitalize each word
    return status
      .split('_')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  const getSourceIcon = (source?: 'linear' | 'productboard' | 'prodpad') => {
    switch (source) {
      case 'productboard':
        return Package;
      case 'linear':
        return GitBranch;
      case 'prodpad':
        return Lightbulb;
      default:
        return ExternalLink;
    }
  };

  const getStatusColor = (status?: string) => {
    const normalized = normalizeStatus(status);
    switch (normalized) {
      case 'completed':
        return 'bg-[#52c49d] text-[#F8F8FF]';
      case 'in_progress':
        return 'bg-[#594CE8] text-[#F8F8FF]';
      case 'planned':
        return 'bg-[#F5F3FF] text-[#323052] dark:bg-[#0c0c1d] dark:text-[#E1DBFF]';
      case 'blocked':
        return 'bg-[#F5F3FF] text-[#c9201d] dark:bg-[#c9201d] dark:text-[#E1DBFF]';
      default:
        return 'bg-[#F5F3FF] text-[#323052] dark:bg-[#0c0c1d] dark:text-[#E1DBFF]';
    }
  };

  // Calculate summary statistics
  const totalItems = releaseItems.length;
  const completedItems = releaseItems.filter(item => {
    const status = item.status?.toLowerCase() || '';
    return status.includes('done') || status.includes('completed') || 
           status.includes('shipped') || status.includes('released');
  }).length;
  const inProgressItems = releaseItems.filter(item => {
    const status = item.status?.toLowerCase() || '';
    return status.includes('progress') || status.includes('started') || 
           status.includes('development') || status.includes('building');
  }).length;

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map(i => (
          <Card key={i}>
            <CardContent className="p-6">
              <div className="animate-pulse space-y-4">
                <div className="h-4 bg-muted rounded w-1/4"></div>
                <div className="h-20 bg-muted rounded"></div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="w-full overflow-x-hidden">
      <div className="space-y-6">
        {/* Header */}
        <div className="space-y-4">
          <div>
            <h2 className="text-2xl font-bold">Release Specifics</h2>
            <p className="text-muted-foreground">
              Features and development items included in this release
              {dataSource && (
                <span className="ml-2 text-xs">
                  • Data from {dataSource === 'productboard' ? 'Productboard' : dataSource === 'prodpad' ? 'ProdPad' : 'Linear'}
                </span>
              )}
            </p>
          </div>
          <div className="flex gap-2">
            <Button 
              onClick={handleRefresh} 
              variant="outline" 
              size="sm"
              disabled={refreshing}
            >
              {refreshing ? (
                <>
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  Refreshing...
                </>
              ) : (
                <>
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Refresh Data
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Summary Stats */}
        {totalItems > 0 && (
          <div className="grid grid-cols-3 gap-4 mb-6">
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center space-x-2">
                  <Target className="h-4 w-4 text-muted-foreground" />
                  <div className="text-2xl font-bold">{totalItems}</div>
                </div>
                <p className="text-xs text-muted-foreground">Total Items</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center space-x-2">
                  <VeeCircleCheck className="h-4 w-4 text-[#52c49d]" />
                  <div className="text-2xl font-bold text-[#52c49d]">{completedItems}</div>
                </div>
                <p className="text-xs text-muted-foreground">Completed</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center space-x-2">
                  <Clock className="h-4 w-4 text-[#594CE8]" />
                  <div className="text-2xl font-bold text-[#594CE8]">{inProgressItems}</div>
                </div>
                <p className="text-xs text-muted-foreground">In Progress</p>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Release Items */}
        {totalItems > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {dataSource === 'linear' && 'Linear Issues'}
                {dataSource === 'productboard' && 'Productboard Features'}
                {dataSource === 'prodpad' && 'ProdPad Ideas'}
                <Badge variant="secondary">{totalItems}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {releaseItems.map((item) => (
                  <Collapsible
                    key={item.id}
                    open={expandedItems.has(item.id)}
                    onOpenChange={() => toggleItemExpansion(item.id)}
                  >
                    <CollapsibleTrigger asChild>
                      <div className="flex items-center justify-between p-4 bg-muted/50 rounded-ds-8 cursor-pointer hover:bg-muted transition-colors">
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <h4 className="font-medium truncate">{item.title}</h4>
                              {item.source_identifier && (
                                <Badge variant="outline" className="text-xs font-mono">
                                  {item.source_identifier}
                                </Badge>
                              )}
                              {item.status && (
                                <Badge variant="outline" className={getStatusColor(item.status)}>
                                  {formatStatusLabel(normalizeStatus(item.status))}
                                </Badge>
                              )}
                            </div>
                            {item.description && (
                              <p className="text-sm text-muted-foreground line-clamp-2">
                                {(() => {
                                  // Remove HTML tags and extract text content
                                  const cleanText = DOMPurify.sanitize(item.description, { ALLOWED_TAGS: [] });
                                  // Filter out common link text that shouldn't be in descriptions
                                  const linkPatterns = ['View in Productboard', 'View in Linear', 'View in ProdPad', 'Open in'];
                                  const hasOnlyLinkText = linkPatterns.some(pattern => 
                                    cleanText.trim().toLowerCase().startsWith(pattern.toLowerCase())
                                  );
                                  
                                  // If description is just a link text or empty, don't show it
                                  if (hasOnlyLinkText || cleanText.trim().length < 10) {
                                    return null;
                                  }
                                  
                                  return cleanText.length > 150 ? cleanText.substring(0, 150) + '...' : cleanText;
                                })()}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            {item.priority && (
                              <Badge variant="secondary" className="text-xs">
                                P{item.priority}
                              </Badge>
                            )}
                            {item.estimate && (
                              <Badge variant="secondary" className="text-xs">
                                Est: {item.estimate}
                              </Badge>
                            )}
                            {item.url && (
                              <Button variant="outline" size="sm" asChild>
                                <a 
                                  href={item.url} 
                                  target="_blank" 
                                  rel="noopener noreferrer"
                                  className="text-xs"
                                >
                                  {(() => {
                                    const SourceIcon = getSourceIcon(dataSource || undefined);
                                    return <SourceIcon className="h-3 w-3 mr-1" />;
                                  })()}
                                  View
                                </a>
                              </Button>
                            )}
                          </div>
                        </div>
                        {expandedItems.has(item.id) ? (
                          <ChevronUp className="h-4 w-4 ml-2 flex-shrink-0" />
                        ) : (
                          <ChevronDown className="h-4 w-4 ml-2 flex-shrink-0" />
                        )}
                      </div>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <div className="mt-4 p-4 bg-background border rounded-ds-8 space-y-3">
                        {item.description && (() => {
                          // Check if description is meaningful (not just a link)
                          const cleanText = DOMPurify.sanitize(item.description, { ALLOWED_TAGS: [] });
                          const linkPatterns = ['View in Productboard', 'View in Linear', 'View in ProdPad', 'Open in'];
                          const hasOnlyLinkText = linkPatterns.some(pattern => 
                            cleanText.trim().toLowerCase().startsWith(pattern.toLowerCase())
                          );
                          
                          // Only show description section if it has real content
                          if (!hasOnlyLinkText && cleanText.trim().length >= 10) {
                            return (
                              <div>
                                <h5 className="font-medium text-sm mb-1">Description</h5>
                                <div 
                                  className="text-sm text-muted-foreground whitespace-pre-wrap"
                                  dangerouslySetInnerHTML={{ 
                                    __html: DOMPurify.sanitize(item.description, { 
                                      ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'ul', 'ol', 'li', 'a'],
                                      ALLOWED_ATTR: ['href', 'target', 'rel']
                                    }) 
                                  }}
                                />
                              </div>
                            );
                          }
                          return null;
                        })()}
                        
                        <div className="grid grid-cols-2 gap-4 text-sm">
                          {item.assignee_name && (
                            <div className="flex items-center gap-2">
                              <User className="h-4 w-4 text-muted-foreground" />
                              <span className="text-muted-foreground">Assignee:</span>
                              <span>{item.assignee_name}</span>
                            </div>
                          )}
                          {item.team_name && (
                            <div className="flex items-center gap-2">
                              <Target className="h-4 w-4 text-muted-foreground" />
                              <span className="text-muted-foreground">Team:</span>
                              <span>{item.team_name}</span>
                            </div>
                          )}
                          {item.due_date && (
                            <div className="flex items-center gap-2">
                              <Calendar className="h-4 w-4 text-muted-foreground" />
                              <span className="text-muted-foreground">Due:</span>
                              <span>{new Date(item.due_date).toLocaleDateString()}</span>
                            </div>
                          )}
                          {item.url && (
                            <div className="flex items-center gap-2">
                              <ExternalLink className="h-4 w-4 text-muted-foreground" />
                              <a 
                                href={item.url} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="text-primary hover:underline"
                              >
                                View in {dataSource === 'linear' ? 'Linear' : dataSource === 'productboard' ? 'Productboard' : 'ProdPad'}
                              </a>
                            </div>
                          )}
                        </div>

                        {item.labels && item.labels.length > 0 && (
                          <div>
                            <h5 className="font-medium text-sm mb-2">Labels</h5>
                            <div className="flex flex-wrap gap-1">
                              {item.labels.map((label, index) => (
                                <Badge key={index} variant="outline" className="text-xs">
                                  {label}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </CollapsibleContent>
                  </Collapsible>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Empty State */}
        {totalItems === 0 && (
          <Card>
            <CardContent className="py-12">
              <div className="text-center">
                <AlertCircle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium mb-2">No Release Data Found</h3>
                <div className="space-y-2 max-w-md mx-auto">
                  <p className="text-muted-foreground text-sm">
                    No features or development items are currently linked to this release.
                  </p>
                  {dataSource && (
                    <p className="text-muted-foreground text-xs">
                      Try refreshing the data or check your {dataSource === 'linear' ? 'Linear' : dataSource === 'productboard' ? 'Productboard' : 'ProdPad'} integration.
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

export default ReleaseSpecifics;