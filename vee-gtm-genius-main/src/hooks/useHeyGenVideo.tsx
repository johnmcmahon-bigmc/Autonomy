
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { ensureRLSContext } from '@/lib/supabaseRLS';

export interface HeyGenAvatar {
  id: string;
  name: string;
  thumbnailUrl: string;
}

export interface HeyGenVoice {
  voice_id: string;
  name: string;
  language: string;
  gender: string;
  preview_audio?: string;
}

export interface HeyGenVideo {
  id: string;
  launchId: string;
  provider: string;
  avatarId: string;
  locale: string;
  targetDurationSec: number;
  scriptDraft: string;
  scriptFinal: string;
  videoId: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  videoUrl: string | null;
  thumbnailUrl: string | null;
  createdByUserId: string;
  createdAt: string;
  completedAt: string | null;
  errorMessage: string | null;
}

// Helper function to convert database row to HeyGenVideo
function mapDbRowToHeyGenVideo(row: any): HeyGenVideo {
  return {
    id: row.id,
    launchId: row.launch_id,
    provider: row.provider,
    avatarId: row.avatar_id,
    locale: row.locale,
    targetDurationSec: row.target_duration_sec,
    scriptDraft: row.script_draft,
    scriptFinal: row.script_final,
    videoId: row.video_id,
    status: row.status,
    videoUrl: row.video_url,
    thumbnailUrl: row.thumbnail_url,
    createdByUserId: row.created_by_user_id,
    createdAt: row.created_at,
    completedAt: row.completed_at,
    errorMessage: row.error_message,
  };
}

export function useHeyGenVideo(launchId: string) {
  const [avatars, setAvatars] = useState<HeyGenAvatar[]>([]);
  const [voices, setVoices] = useState<HeyGenVoice[]>([]);
  const [videos, setVideos] = useState<HeyGenVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingVoices, setLoadingVoices] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [scriptGenerating, setScriptGenerating] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();

  // Load avatars
  const loadAvatars = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('heygen-avatars', {
        body: { launchId }
      });
      if (error) throw error;
      setAvatars(data.avatars || []);
    } catch (error: any) {
      console.error('Error loading avatars:', error);
      toast({
        title: "Failed to load avatars",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // Load voices
  const loadVoices = async () => {
    setLoadingVoices(true);
    try {
      const { data, error } = await supabase.functions.invoke('heygen-voices');
      if (error) throw error;
      setVoices(data.voices || []);
    } catch (error: any) {
      console.error('Error loading voices:', error);
      toast({
        title: "Failed to load voices",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoadingVoices(false);
    }
  };

  // Load existing videos for this launch
  const loadVideos = async () => {
    if (!user?.id) return;
    
    try {
      const contextSet = await ensureRLSContext(user.id);
      if (!contextSet) {
        throw new Error('Failed to authenticate with database');
      }

      const { data, error } = await supabase
        .from('launch_enablement_videos')
        .select('*')
        .eq('launch_id', launchId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      
      // Map database rows to HeyGenVideo objects
      const mappedVideos = (data || []).map(mapDbRowToHeyGenVideo);
      setVideos(mappedVideos);
    } catch (error: any) {
      console.error('Error loading videos:', error);
    }
  };

  // Generate script from launch data
  const generateScript = async (duration: number = 75) => {
    if (!user?.id) return '';
    
    console.log('Starting script generation for launch:', launchId, 'duration:', duration);
    
    setScriptGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke('heygen-generate-script', {
        body: { launchId, duration }
      });

      if (error) {
        console.error('Supabase function error:', error);
        throw new Error(error.message || 'Script generation failed');
      }

      if (data?.error) {
        console.error('Function returned error:', data.error);
        throw new Error(data.error);
      }

      if (!data?.script) {
        console.error('No script returned in response:', data);
        throw new Error('No script generated');
      }

      console.log('Script generated successfully');
      return data.script;
    } catch (error: any) {
      console.error('Error generating script:', error);
      
      // Show more specific error messages
      let errorMessage = error.message;
      if (errorMessage.includes('Launch with ID') && errorMessage.includes('not found')) {
        errorMessage = `Launch not found. Please check that the launch ID ${launchId} exists and you have access to it.`;
      } else if (errorMessage.includes('OpenAI API key not configured')) {
        errorMessage = 'OpenAI API key is not configured. Please contact your administrator.';
      } else if (errorMessage.includes('Database error')) {
        errorMessage = 'Database connection error. Please try again.';
      }
      
      toast({
        title: "Failed to generate script",
        description: errorMessage,
        variant: "destructive",
      });
      return '';
    } finally {
      setScriptGenerating(false);
    }
  };

  // Generate video
  const generateVideo = async (
    avatarId: string, 
    script: string, 
    duration: number = 75, 
    locale: string = 'en-GB',
    voiceId?: string,
    testMode: boolean = false
  ) => {
    if (!user?.id) return null;
    
    console.log('Starting video generation:', { 
      launchId, 
      avatarId, 
      scriptLength: script.length, 
      duration, 
      locale, 
      userId: user.id 
    });
    
    setGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke('heygen-generate-video', {
        body: {
          launchId,
          avatarId,
          script,
          duration,
          locale,
          voiceId,
          testMode,
          userId: user.id
        }
      });

      if (error) {
        console.error('Supabase function error:', error);
        throw new Error(error.message || 'Video generation failed');
      }

      if (data?.error) {
        console.error('Function returned error:', data.error);
        throw new Error(data.error);
      }

      console.log('Video generation response:', data);

      toast({
        title: "Video generation started",
        description: "Your video is being processed. This may take a few minutes.",
      });

      // Reload videos to show the new one
      await loadVideos();
      
      return data.videoId;
    } catch (error: any) {
      console.error('Error generating video:', error);
      
      // Provide detailed error messages
      let errorMessage = error.message;
      if (errorMessage.includes('HeyGen API error')) {
        errorMessage = 'HeyGen video service is temporarily unavailable. Please try again.';
      } else if (errorMessage.includes('Voice not found')) {
        errorMessage = `Voice for locale ${locale} not available. Please try a different locale.`;
      } else if (errorMessage.includes('Database error')) {
        errorMessage = 'Database connection error. Please try again.';
      } else if (errorMessage.includes('Authentication failed')) {
        errorMessage = 'Authentication error. Please refresh and try again.';
      } else if (!errorMessage || errorMessage === 'Video generation failed') {
        errorMessage = 'Failed to generate video. Please check your inputs and try again.';
      }
      
      toast({
        title: "Generation Failed",
        description: errorMessage,
        variant: "destructive",
      });
      return null;
    } finally {
      setGenerating(false);
    }
  };

  // Check video status
  const checkVideoStatus = async (videoId: string, heygenVideoId?: string) => {
    try {
      const { data, error } = await supabase.functions.invoke('heygen-video-status', {
        body: { videoId, heygenVideoId }
      });

      if (error) throw error;
      return data;
    } catch (error: any) {
      console.error('Error checking video status:', error);
      return null;
    }
  };

  // Force refresh a specific video's status
  const refreshVideoStatus = async (videoId: string, heygenVideoId?: string) => {
    try {
      const status = await checkVideoStatus(videoId, heygenVideoId);
      if (status) {
        await loadVideos(); // Reload to get updated data
        
        // Show success toast when video is complete
        if (status.status === 'completed') {
          toast({
            title: "Video ready!",
            description: "Your sales enablement video has been generated and is now available.",
          });
        }
        return status;
      }
    } catch (error: any) {
      console.error('Error refreshing video status:', error);
      toast({
        title: "Failed to refresh status",
        description: error.message,
        variant: "destructive",
      });
    }
    return null;
  };

  // Poll video status for processing videos
  useEffect(() => {
    const processingVideos = videos.filter(v => 
      v.status === 'queued' || v.status === 'processing'
    );

    if (processingVideos.length === 0) return;

    const interval = setInterval(async () => {
      for (const video of processingVideos) {
        const status = await checkVideoStatus(video.id);
        if (status && status.status !== video.status) {
          await loadVideos(); // Reload to get updated data
          
          // Show success toast when video is complete
          if (status.status === 'completed') {
            toast({
              title: "Video ready!",
              description: "Your sales enablement video has been generated and is now available.",
            });
          }
        }
      }
    }, 10000); // Check every 10 seconds

    return () => clearInterval(interval);
  }, [videos]);

  // Initial load
  useEffect(() => {
    loadAvatars();
    loadVoices();
    loadVideos();
  }, [launchId, user?.id]);

  return {
    avatars,
    voices,
    videos,
    loading: loading,
    loadingVoices,
    generating,
    scriptGenerating,
    generateScript,
    generateVideo,
    checkVideoStatus,
    refreshVideoStatus,
    loadVideos
  };
}
