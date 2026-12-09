
import React, { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RichTextArea } from '@/components/ui/rich-text-area';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ConnectedTag } from '@/components/ui/connected-tag';
import { Skeleton } from '@/components/ui/skeleton';
import { Video, Copy, Download, RefreshCw, ExternalLink, Check, Search } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { useHeyGenVideo } from '@/hooks/useHeyGenVideo';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@clerk/clerk-react';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { getIntegrationIconProps } from '@/lib/integrationIcons';

interface EnablementProps {
  launchId: string;
}

export function Enablement({ launchId }: EnablementProps) {
  const [selectedAvatarId, setSelectedAvatarId] = useState<string>('');
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>('');
  const [script, setScript] = useState('');
  const [duration, setDuration] = useState(75);
  const [locale, setLocale] = useState('en-GB');
  const [testMode, setTestMode] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [voiceSearchTerm, setVoiceSearchTerm] = useState('');
  const [prodpadInitiativeAvailable, setProdpadInitiativeAvailable] = useState(false);
  const [prodpadInitiativeId, setProdpadInitiativeId] = useState<string | null>(null);
  const [launchSourceSystem, setLaunchSourceSystem] = useState<string | null>(null);
  const [videoDialogOpen, setVideoDialogOpen] = useState(false);
  const { toast } = useToast();
  const { user } = useUser();
  
  const {
    avatars,
    voices,
    videos,
    generating,
    scriptGenerating,
    loading: avatarsLoading,
    loadingVoices,
    generateScript,
    generateVideo,
    refreshVideoStatus,
    loadVideos
  } = useHeyGenVideo(launchId);

  const selectedAvatar = avatars.find(a => a.id === selectedAvatarId);
  const latestVideo = videos[0];

  // Check for ProdPad initiative connection on mount
  useEffect(() => {
    checkProdPadConnection();
  }, [launchId, user]);

  const checkProdPadConnection = async () => {
    if (!user?.id) return;

    try {
      await ensureRLSContext(user.id);
      
      // Check launch metadata for ProdPad initiative ID
      const { data: launch } = await supabase
        .from('launches')
        .select('metadata, source_id, source_system')
        .eq('id', launchId)
        .single();

      if (launch?.metadata && typeof launch.metadata === 'object') {
        const metadata = launch.metadata as any;
        if (metadata.prodpad_initiative_id) {
          setProdpadInitiativeId(metadata.prodpad_initiative_id);
          setProdpadInitiativeAvailable(true);
          return;
        }
      }

      // Check if this launch was created from ProdPad
      if (launch?.source_system === 'prodpad' && launch.source_id) {
        setProdpadInitiativeId(launch.source_id);
        setProdpadInitiativeAvailable(true);
      }
      
      // Store source system for dynamic UI
      setLaunchSourceSystem(launch?.source_system || null);
    } catch (error) {
      console.error('Error checking ProdPad connection:', error);
    }
  };

  const handleGenerateFromSource = async () => {
    if (launchSourceSystem === 'prodpad' && !prodpadInitiativeId) {
      toast({
        title: "No ProdPad data",
        description: "No ProdPad initiative is linked to this launch.",
        variant: "destructive",
      });
      return;
    }
    
    if (launchSourceSystem !== 'prodpad') {
      // Fallback to generating from summary for other sources
      toast({
        title: "Generating from summary",
        description: "Native integration coming soon. Using launch summary instead.",
      });
      handleGenerateScript();
      return;
    }

    try {
      console.log('Generating script from ProdPad initiative:', prodpadInitiativeId);
      
      const { data, error } = await supabase.functions.invoke('prodpad-video-script', {
        body: { 
          launchId,
          initiativeId: prodpadInitiativeId,
          targetDuration: duration
        }
      });

      if (error) {
        console.error('Error generating ProdPad script:', error);
        throw error;
      }

      if (data?.success && data.script) {
        setScript(data.script);
        toast({
          title: "Script generated",
          description: `Generated ${data.metadata?.wordCount || 'N/A'} word script from ProdPad data.`,
        });
      } else {
        throw new Error(data?.error || 'Failed to generate script from ProdPad');
      }
    } catch (error: any) {
      console.error('ProdPad script generation error:', error);
      toast({
        title: "Generation failed",
        description: error.message || "Failed to generate script from ProdPad data.",
        variant: "destructive",
      });
    }
  };

  // Get source system display info
  const getSourceInfo = () => {
    if (!launchSourceSystem) {
      return { name: 'Summary', icon: null };
    }
    
    const sourceMap: Record<string, string> = {
      'prodpad': 'ProdPad',
      'productboard': 'Productboard',
      'linear': 'Linear',
      'notion': 'Notion'
    };
    
    return {
      name: sourceMap[launchSourceSystem] || launchSourceSystem,
      icon: getIntegrationIconProps(sourceMap[launchSourceSystem] || launchSourceSystem)
    };
  };

  const openVideoDialog = () => {
    setVideoDialogOpen(true);
  };

  // Filter and limit avatars
  const filteredAvatars = useMemo(() => {
    const filtered = avatars.filter(avatar => 
      avatar.name.toLowerCase().includes(searchTerm.toLowerCase())
    );
    return searchTerm ? filtered : filtered.slice(0, 8);
  }, [avatars, searchTerm]);

  const filteredVoices = useMemo(() => {
    return voices.filter(voice =>
      voice.name.toLowerCase().includes(voiceSearchTerm.toLowerCase()) ||
      voice.language.toLowerCase().includes(voiceSearchTerm.toLowerCase())
    );
  }, [voices, voiceSearchTerm]);

  const handleGenerateScript = async (durationOverride?: number) => {
    const generatedScript = await generateScript(durationOverride || duration);
    if (generatedScript) {
      setScript(generatedScript);
    } else {
      toast({
        title: "Failed to generate script",
        description: "Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleGenerateVideo = async () => {
    if (!selectedAvatarId || !script.trim()) {
      toast({
        title: "Missing information",
        description: "Please select an avatar and provide a script.",
        variant: "destructive",
      });
      return;
    }

    console.log('Generating video with parameters:', {
      avatarId: selectedAvatarId,
      scriptLength: script.length,
      duration,
      locale,
      voiceId: selectedVoiceId,
      testMode
    });

    await generateVideo(selectedAvatarId, script, duration, locale, selectedVoiceId, testMode);
  };

  const copyVideoLink = async () => {
    if (latestVideo?.videoUrl) {
      await navigator.clipboard.writeText(latestVideo.videoUrl);
      toast({
        title: "Link copied",
        description: "Video link copied to clipboard.",
      });
    }
  };

  const getWordCount = (text: string) => {
    return text.trim().split(/\s+/).length;
  };

  const getTargetWords = () => {
    if (duration <= 60) return '120-150';
    if (duration >= 90) return '170-200';
    return '140-180';
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-[#52c49d] text-[#F8F8FF]';
      case 'failed': return 'bg-[#F5F3FF] text-[#c9201d]';
      case 'processing': return 'bg-[#594CE8] text-[#F8F8FF]';
      case 'queued': return 'bg-[#F5F3FF] text-[#594CE8]';
      default: return 'bg-[#F5F3FF] text-[#323052]';
    }
  };

  // Auto-generate script when duration changes (but only if we have a duration selected)
  useEffect(() => {
    if (avatars.length > 0 && duration && duration > 0 && !script && !scriptGenerating) {
      handleGenerateScript();
    }
  }, [duration, avatars.length]);

  // Auto-select first visible avatar if none selected
  useEffect(() => {
    if (filteredAvatars.length > 0 && !selectedAvatarId) {
      setSelectedAvatarId(filteredAvatars[0].id);
    }
  }, [filteredAvatars, selectedAvatarId]);

  // Auto-select first voice that matches locale or fallback to first voice
  useEffect(() => {
    if (voices.length > 0 && !selectedVoiceId) {
      const matchingVoice = voices.find(voice => 
        voice.language.toLowerCase().includes(locale.toLowerCase())
      );
      setSelectedVoiceId(matchingVoice?.voice_id || voices[0].voice_id);
    }
  }, [voices, selectedVoiceId, locale]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Enablement</h2>
        <p className="text-muted-foreground">
          Ready-to-use content that equips Sales to position this launch.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <div>
            <CardTitle className="text-lg">Launch Overview Video</CardTitle>
            <CardDescription>
              Auto-generate a 60–90s sales overview video from your launch summary. 
              Pick an avatar and we'll draft the talk-track for Sales.
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Avatar Selection */}
          <div className="space-y-3">
            <Label htmlFor="avatar">Avatar</Label>
            
            {/* Search above avatars */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search for other avatars..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
            
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {avatarsLoading ? (
                // Loading skeletons
                Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="relative aspect-[4/5] rounded-ds-12 overflow-hidden">
                    <Skeleton className="w-full h-full" />
                  </div>
                ))
              ) : (
                filteredAvatars.map((avatar) => (
                  <div
                    key={avatar.id}
                    className={`relative aspect-[4/5] rounded-ds-12 overflow-hidden border-2 cursor-pointer transition-all duration-200 ${
                      selectedAvatarId === avatar.id 
                        ? 'ring-2 ring-primary border-primary' 
                        : 'border-muted hover:border-primary/50'
                    }`}
                    onClick={() => setSelectedAvatarId(avatar.id)}
                  >
                    <img 
                      src={avatar.thumbnailUrl} 
                      alt={avatar.name}
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                    {selectedAvatarId === avatar.id && (
                      <>
                        <div className="absolute inset-0 bg-primary/15" />
                        <div className="absolute top-2 right-2 bg-primary rounded-full p-1">
                          <Check className="h-3 w-3 text-primary-foreground" />
                        </div>
                      </>
                    )}
                    <div className="absolute bottom-0 left-0 right-0 bg-background/90 px-2 py-1">
                      <p className="text-xs font-medium truncate">{avatar.name}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
            
            {selectedAvatar && (
              <p className="text-sm text-center text-muted-foreground">
                Selected: {selectedAvatar.name}
              </p>
            )}
          </div>

          {/* Voice Selection */}
          <div className="space-y-3">
            <Label>Voice</Label>
            <div className="space-y-2">
              <Input
                placeholder="Search voices..."
                value={voiceSearchTerm}
                onChange={(e) => setVoiceSearchTerm(e.target.value)}
                className="w-full"
              />
              <Select value={selectedVoiceId} onValueChange={setSelectedVoiceId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select voice" />
                </SelectTrigger>
                <SelectContent className="max-h-60">
                  {loadingVoices ? (
                    <SelectItem value="loading" disabled>Loading voices...</SelectItem>
                  ) : filteredVoices.length === 0 ? (
                    <SelectItem value="none" disabled>No voices found</SelectItem>
                  ) : (
                    filteredVoices.map((voice) => (
                      <SelectItem key={voice.voice_id} value={voice.voice_id}>
                        {voice.name} ({voice.language}) - {voice.gender}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Voice Locale Fallback */}
          <div className="space-y-3">
            <Label>Locale (fallback)</Label>
            <Select value={locale} onValueChange={setLocale}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="en-GB">English (UK)</SelectItem>
                <SelectItem value="en-US">English (US)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Length Selection */}
          <div className="space-y-3">
            <Label>Length</Label>
            <div className="grid grid-cols-3 gap-3">
              {[
                { value: 60, label: '60s', words: '120-150 words' },
                { value: 75, label: '75s', words: '140-180 words' },
                { value: 90, label: '90s', words: '170-200 words' }
              ].map(({ value, label, words }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    setDuration(value);
                    handleGenerateScript(value);
                  }}
                  className={`p-4 rounded-ds-8 border-2 transition-all text-left ${
                    duration === value
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border hover:border-muted-foreground hover:bg-muted/50'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-medium">{label}</span>
                    {duration === value && (
                      <div className="bg-primary rounded-full p-1">
                        <Check className="h-3 w-3 text-primary-foreground" />
                      </div>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">{words}</p>
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              Keep sentences short for better lip-sync
            </p>
          </div>

          {/* Script Preview */}
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <Label htmlFor="script">Script preview</Label>
              <div className="flex gap-2">
                {launchSourceSystem && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleGenerateFromSource()}
                    disabled={scriptGenerating || (launchSourceSystem === 'prodpad' && !prodpadInitiativeAvailable)}
                  >
                    {scriptGenerating ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <>
                        {getSourceInfo().icon && (
                          <img 
                            src={getSourceInfo().icon.src} 
                            alt={getSourceInfo().icon.alt}
                            className="h-4 w-4 mr-2"
                          />
                        )}
                        <RefreshCw className="h-4 w-4 mr-2" />
                      </>
                    )}
                    From {getSourceInfo().name}
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleGenerateScript()}
                  disabled={scriptGenerating}
                >
                  {scriptGenerating ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <RefreshCw className="h-4 w-4 mr-2" />
                  )}
                  From summary
                </Button>
              </div>
            </div>
            <RichTextArea
              value={script}
              onChange={setScript}
              placeholder="Your script will appear here..."
              minHeight="150px"
              disabled={scriptGenerating}
            />
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>
                {getWordCount(script)} words • Target: {getTargetWords()} words
              </span>
              <span className="text-xs">
                Tips: Short sentences, clear pronunciation, avoid jargon
              </span>
            </div>
          </div>


          {/* Generate Button */}
          <Button
            onClick={handleGenerateVideo}
            disabled={generating || !selectedAvatarId || !script.trim() || scriptGenerating}
            className="w-full"
            size="lg"
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                Generating video...
              </>
            ) : (
              <>
                <Video className="h-4 w-4 mr-2" />
                Generate video
              </>
            )}
          </Button>

          {/* Video Status */}
          {latestVideo && (
            <div className="pt-4 border-t space-y-4 max-w-full overflow-x-hidden">
              <div className="flex items-center justify-between">
                <h4 className="font-medium">Latest Video</h4>
                <Badge className={getStatusColor(latestVideo.status)}>
                  {latestVideo.status.charAt(0).toUpperCase() + latestVideo.status.slice(1)}
                </Badge>
              </div>

              {latestVideo.status === 'completed' && latestVideo.videoUrl && (
                <div className="space-y-3 max-w-full">
                  {latestVideo.thumbnailUrl && (
                    <div className="relative mx-auto max-w-full">
                      <img
                        src={latestVideo.thumbnailUrl}
                        alt="Video thumbnail"
                        className="w-full max-w-md mx-auto h-48 object-cover rounded-ds-8"
                      />
                      <Button
                        size="sm"
                        className="absolute inset-0 m-auto w-12 h-12 rounded-full"
                        onClick={openVideoDialog}
                      >
                        <Video className="h-6 w-6" />
                      </Button>
                    </div>
                  )}
                  
                  <div className="flex flex-wrap gap-2 justify-center">
                    <Button variant="outline" size="sm" onClick={copyVideoLink} className="flex-1">
                      <Copy className="h-4 w-4 mr-2" />
                      Copy
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={openVideoDialog}
                      className="flex-1"
                    >
                      <Video className="h-4 w-4 mr-2" />
                      Watch
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => window.open(latestVideo.videoUrl!, '_blank')}
                      className="flex-1"
                    >
                      <Download className="h-4 w-4 mr-2" />
                      Download
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => refreshVideoStatus(latestVideo.id, latestVideo.videoId)}
                      className="flex-1"
                    >
                      <RefreshCw className="h-4 w-4 mr-2" />
                      Refresh
                    </Button>
                  </div>

                  <div className="text-xs text-muted-foreground">
                    Avatar: {avatars.find(a => a.id === latestVideo.avatarId)?.name} • 
                    Voice: {latestVideo.locale} • 
                    Duration: {latestVideo.targetDurationSec}s • 
                    Generated: {new Date(latestVideo.createdAt).toLocaleString()}
                  </div>
                </div>
              )}

              {latestVideo.status === 'failed' && (
                <div className="text-sm text-[#c9201d] bg-[#F5F3FF] p-3 rounded">
                  {latestVideo.errorMessage || 'Video generation failed. Please try again.'}
                </div>
              )}

              {(latestVideo.status === 'queued' || latestVideo.status === 'processing') && (
                <div className="space-y-2">
                  <div className="text-sm text-[#0D4BA8] bg-[#ECF5FF] p-3 rounded flex items-center">
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Your video is being processed. This usually takes 2-5 minutes.
                  </div>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => refreshVideoStatus(latestVideo.id, latestVideo.videoId)}
                  >
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Refresh
                  </Button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Video Lightbox Dialog */}
      {latestVideo?.status === 'completed' && latestVideo.videoUrl && (
        <Dialog open={videoDialogOpen} onOpenChange={setVideoDialogOpen}>
          <DialogContent className="max-w-4xl">
            <DialogHeader>
              <DialogTitle>Launch Overview Video</DialogTitle>
            </DialogHeader>
            <div className="aspect-video w-full">
              {latestVideo.videoUrl.endsWith('.mp4') ? (
                <video 
                  controls 
                  className="w-full h-full rounded-ds-8"
                  src={latestVideo.videoUrl}
                >
                  Your browser does not support the video tag.
                </video>
              ) : (
                <iframe
                  src={latestVideo.videoUrl}
                  className="w-full h-full rounded-ds-8"
                  allowFullScreen
                  title="Launch Overview Video"
                />
              )}
            </div>
            <div className="flex gap-2 justify-center mt-4">
              <Button variant="outline" onClick={copyVideoLink}>
                <Copy className="h-4 w-4 mr-2" />
                Copy Link
              </Button>
              <Button variant="outline" onClick={() => window.open(latestVideo.videoUrl!, '_blank')}>
                <Download className="h-4 w-4 mr-2" />
                Download
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
