import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { RefreshCw, AlertCircle, Clock, Eye, ChevronDown, ChevronUp, Edit, FileText } from "@/components/icons/ds";
import { VeeCircleCheck } from '@/components/icons/VeeIcons';
import { CustomSparklesIcon } from '@/components/stars/canvas/icons/FlowIcons';
import { Separator } from '@/components/ui/separator';
import { useExecutiveSummary } from '@/hooks/useExecutiveSummary';
import { useToast } from '@/hooks/use-toast';
import { ExecutiveSummaryEditor } from './ExecutiveSummaryEditor';
import { TipTapEditor } from '@/components/editor/TipTapEditor';

interface ExecutiveSummaryProps {
  launchId: string;
  productboardReleaseId?: string;
  autoGenerateOnMount?: boolean;
}


export default function ExecutiveSummary({ 
  launchId, 
  productboardReleaseId, 
  autoGenerateOnMount = false 
}: ExecutiveSummaryProps) {
  const { summary, isLoading, error, generateSummary, saveEditorContent, setSummary } = useExecutiveSummary(launchId);
  const [isGenerating, setIsGenerating] = useState(false);
  const [lastRegenerate, setLastRegenerate] = useState<number | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewFeatures, setPreviewFeatures] = useState<any[]>([]);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [viewMode, setViewMode] = useState<'view' | 'edit' | 'document'>('view');

  // Default to document view if edited content exists
  useEffect(() => {
    if (summary?.data?.editorHtml && viewMode === 'view') {
      setViewMode('document');
    }
  }, [summary?.data?.editorHtml]);
  const autoGenerateTriggered = useRef(false);
  const { toast } = useToast();

  const COOLDOWN_PERIOD = 15 * 60 * 1000; // 15 minutes

  // Auto-generate only when explicitly requested through autoGenerateOnMount prop
  useEffect(() => {
    if (
      !autoGenerateTriggered.current &&
      !isLoading &&
      !summary &&
      !error &&
      productboardReleaseId &&
      autoGenerateOnMount // Only auto-generate when explicitly requested
    ) {
      autoGenerateTriggered.current = true;
      handleGenerate(true);
    }
  }, [isLoading, summary, error, productboardReleaseId, autoGenerateOnMount]);

  const handleGenerate = async (isAutoGenerate = false) => {
    try {
      setIsGenerating(true);
      
      const result = await generateSummary(productboardReleaseId);
      
      if (result) {
        setLastRegenerate(Date.now());
        toast({
          title: "Executive Summary Generated",
          description: isAutoGenerate 
            ? "Auto-generated summary is ready" 
            : "AI-generated summary has been updated"
        });
      }
    } catch (err: any) {
      console.error('Error generating executive summary:', err);
      toast({
        variant: "destructive",
        title: "Generation Failed",
        description: err.message || 'Failed to generate executive summary'
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveEditor = async (html: string) => {
    try {
      await saveEditorContent(html);
      setViewMode('document');
      toast({
        title: "Changes Saved",
        description: "Executive summary has been updated"
      });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "Save Failed",
        description: err.message || 'Failed to save changes'
      });
      throw err;
    }
  };

  const canRegenerate = () => {
    if (!lastRegenerate) return true;
    return Date.now() - lastRegenerate > COOLDOWN_PERIOD;
  };

  const getCooldownText = () => {
    if (!lastRegenerate || canRegenerate()) return null;
    const remaining = Math.ceil((COOLDOWN_PERIOD - (Date.now() - lastRegenerate)) / 60000);
    return `Please wait ${remaining} minute${remaining !== 1 ? 's' : ''} before regenerating`;
  };

  const handlePreviewFeatures = async () => {
    if (!productboardReleaseId) return;

    try {
      setIsLoadingPreview(true);
      const result = await generateSummary(productboardReleaseId, true);
      
      if (result && 'features' in result) {
        setPreviewFeatures(result.features);
        setIsPreviewOpen(true);
        toast({
          title: "Features Preview",
          description: `Found ${result.featureCount} release features`
        });
      }
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "Preview Failed",
        description: err.message || 'Failed to preview features'
      });
    } finally {
      setIsLoadingPreview(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!summary && !error) {
    return (
      <div className="space-y-6">
        <div className="text-center">
          <div className="mb-6">
            <CustomSparklesIcon className="w-16 h-16 mx-auto mb-4" color="currentColor" />
            <h3 className="text-xl font-semibold mb-2">AI Executive Summary</h3>
            <p className="text-muted-foreground mb-4 max-w-md mx-auto">
              Generate a comprehensive executive summary about what's being launched from your release / initiative / projects.
            </p>
            {productboardReleaseId && (
              <div className="mb-4 space-y-2">
                <Button 
                  onClick={handlePreviewFeatures}
                  disabled={isLoadingPreview}
                  variant="outline"
                  size="sm"
                >
                  {isLoadingPreview ? (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                      Loading Features...
                    </>
                  ) : (
                    <>
                      <Eye className="w-4 h-4 mr-2" />
                      Preview Release Features
                    </>
                  )}
                </Button>
                
                {previewFeatures.length > 0 && (
                  <Collapsible open={isPreviewOpen} onOpenChange={setIsPreviewOpen}>
                    <CollapsibleTrigger asChild>
                      <Button variant="ghost" size="sm" className="w-full">
                        {isPreviewOpen ? (
                          <>
                            <ChevronUp className="w-4 h-4 mr-2" />
                            Hide Features ({previewFeatures.length})
                          </>
                        ) : (
                          <>
                            <ChevronDown className="w-4 h-4 mr-2" />
                            Show Features ({previewFeatures.length})
                          </>
                        )}
                      </Button>
                    </CollapsibleTrigger>
                    <CollapsibleContent className="space-y-2">
                      <div className="max-h-64 overflow-y-auto border rounded-ds-8 p-3 bg-muted/30">
                        {previewFeatures.map((feature, index) => (
                          <div key={index} className="border-b border-border/30 pb-2 mb-2 last:border-b-0">
                            <div className="font-medium text-sm">{feature.title}</div>
                            <div className="text-xs text-muted-foreground line-clamp-2">
                              {feature.description}
                            </div>
                          </div>
                        ))}
                      </div>
                    </CollapsibleContent>
                  </Collapsible>
                )}
              </div>
            )}
          </div>
          <Button 
            onClick={() => handleGenerate()}
            disabled={isGenerating}
            size="lg"
            className="bg-gradient-to-r from-primary to-[#0D4BA8] hover:from-primary/90 hover:to-[#0D4BA8]/90"
          >
            {isGenerating ? (
              <>
                <RefreshCw className="w-5 h-5 mr-2 animate-spin" />
                Generating Summary...
              </>
            ) : (
              <>
                <CustomSparklesIcon className="w-5 h-5 mr-2" color="currentColor" />
                Generate Executive Summary
              </>
            )}
          </Button>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  // Editor mode
  if (viewMode === 'edit' && summary) {
    return (
      <ExecutiveSummaryEditor
        summary={summary}
        onSave={handleSaveEditor}
        onCancel={() => setViewMode('view')}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold">Executive Summary</h2>
          <p className="text-muted-foreground">AI-generated launch overview and strategy</p>
        </div>
        
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button 
              onClick={() => setViewMode(viewMode === 'document' ? 'view' : 'document')}
              variant="outline"
              size="sm"
              className="flex-1 sm:flex-none"
            >
              <Eye className="w-4 h-4 mr-2" />
              View
            </Button>
            
            <Button 
              onClick={() => setViewMode('edit')}
              variant="outline"
              size="sm"
              className="flex-1 sm:flex-none"
            >
              <Edit className="w-4 h-4 mr-2" />
              Edit
            </Button>
            
            <Button 
              onClick={() => handleGenerate()}
              disabled={isGenerating || !canRegenerate()}
              variant="outline"
              size="sm"
              className="flex-1 sm:flex-none"
            >
              {isGenerating ? (
                <>
                  <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                  Redoing...
                </>
              ) : (
                <>
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Redo
                </>
              )}
            </Button>
          </div>
          
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-sm text-muted-foreground">
            {summary?.generated_at && (
              <div>
                Generated {new Date(summary.generated_at).toLocaleString()}
              </div>
            )}
            {!canRegenerate() && (
              <div className="flex items-center gap-1 text-xs text-[#594CE8]">
                <Clock className="w-3 h-3" />
                {getCooldownText()}
              </div>
            )}
          </div>
        </div>
      </div>

      {summary?.data && viewMode === 'document' && summary.data.editorHtml && (
        <div className="max-w-4xl mx-auto">
          <TipTapEditor
            content={summary.data.editorHtml}
            editable={false}
            className="p-6 bg-background border rounded-ds-8"
          />
        </div>
      )}

      {summary?.data && viewMode === 'view' && (
        <div className="grid gap-6">
          {/* Release Overview */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <VeeCircleCheck className="w-5 h-5 text-[#52c49d]" />
                Release Overview
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {summary.data.releaseOverview.oneSentence && (
                <div>
                  <h4 className="font-medium mb-2">Overview</h4>
                  <div className="text-muted-foreground whitespace-pre-line">
                    {summary.data.releaseOverview.oneSentence}
                  </div>
                </div>
              )}
                
              {summary.data.releaseOverview.themes && summary.data.releaseOverview.themes.length > 0 && (
                <div>
                  <h4 className="font-medium mb-2">Themes</h4>
                  <div className="flex flex-wrap gap-2">
                    {summary.data.releaseOverview.themes.map((theme, index) => (
                      <Badge key={index} variant="secondary">
                        {theme}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {summary.data.releaseOverview.valueNarrative && (
                <div>
                  <h4 className="font-medium mb-2">Value Narrative</h4>
                  <div className="text-muted-foreground whitespace-pre-line">
                    {summary.data.releaseOverview.valueNarrative}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Separator />

          {/* Ideal Customer Profile */}
          {summary.data.idealCustomerProfile && (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>Ideal Customer Profile</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <h4 className="font-medium mb-2">Company Profile</h4>
                      <div className="space-y-2 text-sm">
                        <div><span className="font-medium">Industry:</span> {summary.data.idealCustomerProfile.industry}</div>
                        <div><span className="font-medium">Size:</span> {summary.data.idealCustomerProfile.size}</div>
                        <div><span className="font-medium">Region:</span> {summary.data.idealCustomerProfile.region}</div>
                        <div><span className="font-medium">Maturity:</span> {summary.data.idealCustomerProfile.maturity}</div>
                      </div>
                    </div>
                    <div>
                      <h4 className="font-medium mb-2">Positioning</h4>
                      <p className="text-sm text-muted-foreground">{summary.data.idealCustomerProfile.positioning}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Separator />
            </>
          )}

          {/* Personas & JTBD */}
          <Card>
            <CardHeader>
              <CardTitle>Personas & Jobs To Be Done</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2">
                {summary.data.personasAndJTBD.map((persona, index) => (
                  <div key={index} className="border rounded-ds-8 p-4">
                    <h4 className="font-semibold mb-3">{persona.persona}</h4>
                    
                    <div className="space-y-3">
                      <div>
                        <h5 className="text-sm font-medium text-muted-foreground mb-1">Jobs To Be Done</h5>
                        <div className="flex flex-wrap gap-1">
                          {persona.primaryJobsToBeDone.map((job, jobIndex) => (
                            <Badge key={jobIndex} variant="secondary" className="text-xs">
                              {job}
                            </Badge>
                          ))}
                        </div>
                      </div>

                      <div>
                        <h5 className="text-sm font-medium text-muted-foreground mb-1">Pain Relieved</h5>
                        <div className="flex flex-wrap gap-1">
                          {(persona.painsRelieved || []).map((pain, painIndex) => (
                            <Badge key={painIndex} variant="outline" className="text-xs">
                              {pain}
                            </Badge>
                          ))}
                        </div>
                      </div>

                      <div>
                        <h5 className="text-sm font-medium text-muted-foreground mb-1">Proof Points</h5>
                        <ul className="text-xs text-muted-foreground space-y-1">
                          {persona.proofPointsWeShouldShow.map((proof, proofIndex) => (
                            <li key={proofIndex}>• {proof}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Separator />

          {/* Go-to-Market Angles */}
          <Card>
            <CardHeader>
              <CardTitle>Go-to-Market Angles</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-6 md:grid-cols-2">
                <div>
                  <h4 className="font-medium mb-2">Priority Motions</h4>
                  <div className="flex flex-wrap gap-2">
                    {(summary.data.goToMarketAngles.priorityMotions || []).map((motion, index) => (
                      <Badge key={index} className="bg-[#594CE8] text-[#F8F8FF]">
                        {motion}
                      </Badge>
                    ))}
                  </div>

                  <h4 className="font-medium mb-2 mt-4">Launch Hooks</h4>
                  <div className="flex flex-wrap gap-2">
                    {(summary.data.goToMarketAngles.launchHooks || []).map((hook, index) => (
                      <Badge key={index} variant="outline">
                        {hook}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="font-medium mb-2">Channels to Prioritise</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 mb-4">
                    {(summary.data.goToMarketAngles.channelsToPrioritise || []).map((channel, index) => (
                      <li key={index}>• {channel}</li>
                    ))}
                  </ul>

                  <h4 className="font-medium mb-2">Suggested Assets</h4>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    {(summary.data.goToMarketAngles.suggestedAssets || []).map((asset, index) => (
                      <li key={index}>• {asset}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>

          <Separator />

          {/* Launch Events */}
          {summary.data.launchEvents && summary.data.launchEvents.length > 0 && (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>Launch Events</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-4">
                    {summary.data.launchEvents.map((event, index) => (
                      <div key={index} className="border rounded-ds-8 p-4">
                        <h4 className="font-semibold mb-2">{event.eventName}</h4>
                        <div className="space-y-2">
                          <div className="text-sm">
                            <span className="font-medium">Purpose:</span> {event.eventPurpose}
                          </div>
                          <div className="text-sm">
                            <span className="font-medium">Audience:</span> {event.audience}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
              <Separator />
            </>
          )}

          {/* Risks, Assumptions, Dependencies */}
          <Card>
            <CardHeader>
              <CardTitle>Risks, Assumptions & Dependencies</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-6 md:grid-cols-3">
                <div>
                  <h4 className="font-medium mb-2 text-[#c9201d]">Risks</h4>
                  <ul className="text-sm space-y-1">
                    {(summary.data.risksAssumptionsDependencies.risks || []).map((risk, index) => (
                      <li key={index} className="flex items-start gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#c9201d] mt-2 flex-shrink-0" />
                        <span>{risk}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="font-medium mb-2 text-[#594CE8]">Assumptions</h4>
                  <ul className="text-sm space-y-1">
                    {(summary.data.risksAssumptionsDependencies.assumptions || []).map((assumption, index) => (
                      <li key={index} className="flex items-start gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#594CE8] mt-2 flex-shrink-0" />
                        <span>{assumption}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="font-medium mb-2 text-[#0D4BA8]">Dependencies</h4>
                  <ul className="text-sm space-y-1">
                    {summary.data.risksAssumptionsDependencies.dependencies.map((dependency, index) => (
                      <li key={index} className="flex items-start gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#0D4BA8] mt-2 flex-shrink-0" />
                        <span>{dependency}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}