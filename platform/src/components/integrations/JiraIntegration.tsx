import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { ExternalLink, CheckSquare, List, Calendar, RefreshCw, ChevronRight, ChevronDown, Tag, BookOpen, AlertCircle, Clock } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { cn } from '@/lib/utils';
import { formatDistanceToNow } from 'date-fns';
import { IntegrationPageHeader, IntegrationConnectionCard, IntegrationCapabilitiesCard, IntegrationSettingsCard, IntegrationSyncCard } from './shared';

// ── Types ──────────────────────────────────────────────────────────
interface JiraIntegrationProps {
  productId: string;
  productName?: string;
}

interface IntegrationRecord {
  id: string;
  account_name: string;
  connection_data: any;
  last_synced_at: string | null;
  created_at?: string;
}

interface JiraBoard {
  id: string;
  name: string;
  type: string;
  project_key: string | null;
}

interface JiraRelease {
  id: string;
  jira_release_id: string;
  name: string;
  status: string;
  release_date: string | null;
  description: string | null;
}

interface JiraEpic {
  id: string;
  jira_epic_id: string;
  jira_epic_key: string | null;
  name: string;
  summary: string | null;
  status: string;
}

interface JiraStory {
  id: string;
  jira_story_id: string;
  jira_story_key: string;
  summary: string;
  status: string | null;
  priority: string | null;
  epic_id: string | null;
}

// ── Status badge helpers ───────────────────────────────────────────
function statusColor(status: string | null): string {
  const s = (status ?? '').toLowerCase();
  if (s === 'done' || s === 'released' || s === 'closed') return 'bg-[#52c49d] text-[#F8F8FF]';
  if (s === 'in_progress' || s === 'in progress') return 'bg-[#594CE8] text-[#F8F8FF]';
  if (s === 'archived') return 'bg-[#676597]/15 text-[#676597] border-[#C7C7DF]/40';
  return 'bg-muted/60 text-muted-foreground border-border/40';
}

function priorityColor(priority: string | null): string {
  const p = (priority ?? '').toLowerCase();
  if (p === 'highest' || p === 'critical') return 'text-[#c9201d]';
  if (p === 'high') return 'text-[#594CE8]';
  if (p === 'medium') return 'text-[#594CE8]';
  if (p === 'low') return 'text-[#0D4BA8]';
  return 'text-muted-foreground';
}

// ── Hierarchy Tree Component ───────────────────────────────────────
const HierarchyTree: React.FC<{
  releases: JiraRelease[];
  epics: JiraEpic[];
  stories: JiraStory[];
}> = ({ releases, epics, stories }) => {
  const [expandedEpics, setExpandedEpics] = useState<Set<string>>(new Set());
  const [expandedReleases, setExpandedReleases] = useState<Set<string>>(new Set());

  // Epics not linked to any release
  const unreleasedEpics = epics;
  // Stories not linked to any epic
  const orphanStories = stories.filter(s => !s.epic_id);

  const toggleEpic = (id: string) =>
    setExpandedEpics(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const toggleRelease = (id: string) =>
    setExpandedReleases(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const EpicRow: React.FC<{ epic: JiraEpic }> = ({ epic }) => {
    const epicStories = stories.filter(s => s.epic_id === epic.id);
    const isOpen = expandedEpics.has(epic.id);
    return (
      <div className="ml-4">
        <button
          onClick={() => toggleEpic(epic.id)}
          className="flex items-center gap-2 w-full py-1.5 px-2 rounded-md hover:bg-white/40 transition-colors text-left group"
        >
          {epicStories.length > 0 ? (
            isOpen ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" /> : <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          ) : (
            <span className="w-3.5 shrink-0" />
          )}
          <BookOpen className="h-3.5 w-3.5 text-[#594CE8] shrink-0" />
          <span className="text-sm font-medium truncate flex-1">{epic.name}</span>
          {epic.jira_epic_key && (
            <span className="text-xs text-muted-foreground font-mono shrink-0">{epic.jira_epic_key}</span>
          )}
          <span className={cn('text-xs px-1.5 py-0.5 rounded border shrink-0', statusColor(epic.status))}>
            {epic.status.replace('_', ' ')}
          </span>
          {epicStories.length > 0 && (
            <span className="text-xs text-muted-foreground shrink-0">{epicStories.length}</span>
          )}
        </button>
        {isOpen && epicStories.length > 0 && (
          <div className="ml-6 border-l border-border/30 pl-2 space-y-0.5">
            {epicStories.map(story => (
              <div key={story.id} className="flex items-center gap-2 py-1 px-2 rounded-md hover:bg-white/30 transition-colors">
                <CheckSquare className={cn('h-3 w-3 shrink-0', priorityColor(story.priority))} />
                <span className="text-xs truncate flex-1 text-foreground/80">{story.summary}</span>
                <span className="text-xs font-mono text-muted-foreground shrink-0">{story.jira_story_key}</span>
                {story.status && (
                  <span className={cn('text-xs px-1 py-0.5 rounded border shrink-0', statusColor(story.status))}>
                    {story.status}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  if (releases.length === 0 && epics.length === 0 && stories.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-muted-foreground gap-2">
        <AlertCircle className="h-5 w-5" />
        <p className="text-sm">No data found for this board. Try syncing.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Releases section */}
      {releases.length > 0 && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1 px-2">
            Releases ({releases.length})
          </p>
          <div className="space-y-1">
            {releases.map(release => (
              <div
                key={release.id}
                className="rounded-ds-8 border border-border/40 bg-white/20 backdrop-blur-sm overflow-hidden"
              >
                <button
                  onClick={() => toggleRelease(release.id)}
                  className="flex items-center gap-2 w-full py-2 px-3 hover:bg-white/30 transition-colors text-left"
                >
                  {expandedReleases.has(release.id)
                    ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    : <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  }
                  <Tag className="h-3.5 w-3.5 text-[#0D4BA8] shrink-0" />
                  <span className="text-sm font-semibold flex-1 truncate">{release.name}</span>
                  {release.release_date && (
                    <span className="text-xs text-muted-foreground shrink-0">
                      {new Date(release.release_date).toLocaleDateString()}
                    </span>
                  )}
                  <span className={cn('text-xs px-1.5 py-0.5 rounded border shrink-0', statusColor(release.status))}>
                    {release.status}
                  </span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Epics + Stories section */}
      {epics.length > 0 && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1 px-2">
            Epics ({epics.length}) · Stories ({stories.length})
          </p>
          <div className="rounded-ds-8 border border-border/40 bg-white/20 backdrop-blur-sm p-1 space-y-0.5">
            {unreleasedEpics.map(epic => (
              <EpicRow key={epic.id} epic={epic} />
            ))}
          </div>
        </div>
      )}

      {/* Orphan stories (no epic) */}
      {orphanStories.length > 0 && epics.length === 0 && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1 px-2">
            Stories ({orphanStories.length})
          </p>
          <div className="rounded-ds-8 border border-border/40 bg-white/20 backdrop-blur-sm p-1 space-y-0.5">
            {orphanStories.map(story => (
              <div key={story.id} className="flex items-center gap-2 py-1 px-2 rounded-md hover:bg-white/30 transition-colors">
                <CheckSquare className={cn('h-3 w-3 shrink-0', priorityColor(story.priority))} />
                <span className="text-xs truncate flex-1 text-foreground/80">{story.summary}</span>
                <span className="text-xs font-mono text-muted-foreground shrink-0">{story.jira_story_key}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// ── Main Component ─────────────────────────────────────────────────
export const JiraIntegration: React.FC<JiraIntegrationProps> = ({ productId, productName }) => {
  const { user } = useAuth();
  const { toast } = useToast();

  const [integration, setIntegration] = useState<IntegrationRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);

  const [boards, setBoards] = useState<JiraBoard[]>([]);
  const [selectedBoardId, setSelectedBoardId] = useState<string>('');
  const [loadingBoards, setLoadingBoards] = useState(false);

  const [releases, setReleases] = useState<JiraRelease[]>([]);
  const [epics, setEpics] = useState<JiraEpic[]>([]);
  const [stories, setStories] = useState<JiraStory[]>([]);
  const [loadingHierarchy, setLoadingHierarchy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [hierarchyLoaded, setHierarchyLoaded] = useState(false);
  const [syncLogs, setSyncLogs] = useState<any[]>([]);
  const [isFullSyncing, setIsFullSyncing] = useState(false);

  // ── Load integration on mount / OAuth callback ─────────────────
  useEffect(() => {
    fetchIntegration();

    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('jira_connected') === 'true') {
      const newUrl = new URL(window.location.href);
      newUrl.searchParams.delete('jira_connected');
      window.history.replaceState({}, document.title, newUrl.toString());
      toast({ title: 'Jira Connected', description: 'Your Jira integration is active!' });
    }
  }, [productId, user?.id]);

  const fetchIntegration = async () => {
    if (!user?.id) return;
    try {
      setLoading(true);
      const { data: rows, error } = await supabase
        .rpc('get_integrations_for_product' as any, {
          p_user_id:    user.id,
          p_product_id: productId,
        });
      if (error) throw error;
      const found = (rows as any[])?.find((i: any) => i.integration_type === 'jira') ?? null;
      setIntegration(found);
      if (found) {
        loadBoards(found.id);
        loadSyncLogs(found.id);
      }
    } catch (err: any) {
      console.error('Error loading Jira integration:', err);
    } finally {
      setLoading(false);
    }
  };

  // ── Load sync logs via SECURITY DEFINER RPC with fallback ──────
  const loadSyncLogs = async (integrationId: string) => {
    if (!user?.id) return;
    let logs: any[] = [];
    const { data: rpcLogs, error: rpcError } = await supabase
      .rpc('get_jira_sync_logs' as any, {
        p_user_id: user.id,
        p_integration_id: integrationId,
      });

    if (rpcError) {
      console.warn('get_jira_sync_logs RPC unavailable, falling back to direct query:', rpcError.message);
      const { data: directLogs } = await supabase
        .from('jira_sync_logs' as any)
        .select('*')
        .eq('integration_id', integrationId)
        .order('started_at', { ascending: false })
        .limit(20);
      logs = (directLogs as any[]) || [];
    } else {
      logs = (rpcLogs as any[]) || [];
    }
    setSyncLogs(logs);
  };

  // ── Full nightly-style sync (all boards) ───────────────────────
  const handleFullSync = async () => {
    if (!integration) return;
    try {
      setIsFullSyncing(true);
      const { error } = await supabase.functions.invoke('jira-sync', {
        body: {
          integration_id: integration.id,
          operation:      'sync_all',
          sync_source:    'manual',
        },
      });
      if (error) throw error;
      toast({ title: 'Sync complete', description: 'All Jira boards synced successfully.' });
      await Promise.all([fetchIntegration(), loadSyncLogs(integration.id)]);
    } catch (err: any) {
      console.error('Jira full sync error:', err);
      toast({ title: 'Sync failed', description: err.message ?? 'Failed to run full sync', variant: 'destructive' });
    } finally {
      setIsFullSyncing(false);
      if (integration) loadSyncLogs(integration.id);
    }
  };

  // ── Load boards after connection ───────────────────────────────
  const loadBoards = async (integrationId: string) => {
    try {
      setLoadingBoards(true);
      const { data, error } = await supabase.functions.invoke('jira-sync', {
        body: { integration_id: integrationId, operation: 'list_boards' },
      });
      if (error) throw error;
      setBoards(data?.boards ?? []);
    } catch (err: any) {
      console.error('Error loading Jira boards:', err);
      toast({ title: 'Error', description: 'Failed to load Jira boards', variant: 'destructive' });
    } finally {
      setLoadingBoards(false);
    }
  };

  // ── On board select: sync then load hierarchy ──────────────────
  const handleBoardSelect = async (boardId: string) => {
    if (!integration) return;
    setSelectedBoardId(boardId);
    setHierarchyLoaded(false);
    setReleases([]); setEpics([]); setStories([]);

    try {
      setLoadingHierarchy(true);
      // Sync board data first
      await supabase.functions.invoke('jira-sync', {
        body: { integration_id: integration.id, board_id: boardId, operation: 'sync_board' },
      });
      // Then fetch hierarchy from DB
      const { data, error } = await supabase.functions.invoke('jira-sync', {
        body: { integration_id: integration.id, board_id: boardId, operation: 'get_hierarchy' },
      });
      if (error) throw error;
      setReleases(data?.releases ?? []);
      setEpics(data?.epics ?? []);
      setStories(data?.stories ?? []);
      setHierarchyLoaded(true);
      // Refresh integration to get updated last_synced_at
      await fetchIntegration();
      if (integration) loadSyncLogs(integration.id);
    } catch (err: any) {
      console.error('Error syncing board:', err);
      toast({ title: 'Sync failed', description: err.message ?? 'Failed to sync board', variant: 'destructive' });
    } finally {
      setLoadingHierarchy(false);
    }
  };

  // ── Manual sync ────────────────────────────────────────────────
  const handleSyncNow = async () => {
    if (!integration || !selectedBoardId) return;
    try {
      setSyncing(true);
      await supabase.functions.invoke('jira-sync', {
        body: { integration_id: integration.id, board_id: selectedBoardId, operation: 'sync_board' },
      });
      const { data, error } = await supabase.functions.invoke('jira-sync', {
        body: { integration_id: integration.id, board_id: selectedBoardId, operation: 'get_hierarchy' },
      });
      if (error) throw error;
      setReleases(data?.releases ?? []);
      setEpics(data?.epics ?? []);
      setStories(data?.stories ?? []);
      toast({ title: 'Synced', description: 'Board hierarchy refreshed successfully.' });
      await fetchIntegration();
      if (integration) loadSyncLogs(integration.id);
    } catch (err: any) {
      toast({ title: 'Sync failed', description: err.message ?? 'Failed to sync', variant: 'destructive' });
    } finally {
      setSyncing(false);
    }
  };

  // ── OAuth initiation ───────────────────────────────────────────
  const handleConnect = async () => {
    if (!user?.id) return;
    try {
      setConnecting(true);
      const { data, error } = await supabase.functions.invoke('jira-oauth', {
        body: {
          product_id:  productId,
          user_id:     user.id,
          redirect_to: window.location.href,
        },
      });
      if (error) throw error;
      const authUrl = data?.auth_url;
      if (authUrl) {
        window.location.href = authUrl;
      } else {
        throw new Error('No authorization URL received');
      }
    } catch (err: any) {
      console.error('Jira connect error:', err);
      toast({ title: 'Connection failed', description: err.message ?? 'Failed to initiate Jira connection', variant: 'destructive' });
      setConnecting(false);
    }
  };

  // ── Disconnect ─────────────────────────────────────────────────
  const handleDisconnect = async () => {
    if (!integration || !user?.id) return;
    try {
      const { error } = await supabase.rpc('delete_integration' as any, {
        p_user_id:        user.id,
        p_integration_id: integration.id,
      });
      if (error) throw error;
      setIntegration(null);
      setBoards([]);
      setSelectedBoardId('');
      setReleases([]); setEpics([]); setStories([]);
      setHierarchyLoaded(false);
      toast({ title: 'Disconnected', description: 'Jira integration removed.' });
    } catch (err: any) {
      toast({ title: 'Error', description: err.message ?? 'Failed to disconnect', variant: 'destructive' });
    }
  };

  const capabilities = [
    { icon: <Tag className="h-4 w-4 text-[#0D4BA8]" />, title: 'Release tracking', description: 'Sync Jira versions as release milestones.' },
    { icon: <BookOpen className="h-4 w-4 text-[#594CE8]" />, title: 'Epic mapping', description: 'Import epics with status and hierarchy.' },
    { icon: <CheckSquare className="h-4 w-4 text-[#52c49d]" />, title: 'Story sync', description: 'Pull user stories with priority and status.' },
    { icon: <List className="h-4 w-4 text-[#594CE8]" />, title: 'Board-first view', description: 'Select any agile board and explore its full hierarchy.' },
  ];

  const selectedBoard = boards.find(b => b.id === selectedBoardId);

  if (loading) return (
    <div className="flex items-center justify-center py-12">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );

  return (
    <div className="space-y-6">
      <IntegrationPageHeader
        logo={<img src="https://cdn.simpleicons.org/jira" alt="Jira" className="h-8 w-8 object-contain" />}
        name="Jira"
        description={`Sync releases, epics, and stories from your Jira boards${productName ? ` for ${productName}` : ''}.`}
        isConnected={!!integration}
      />

      <IntegrationConnectionCard
        isConnected={!!integration}
        accountName={integration?.account_name}
        connectedAt={integration?.created_at}
        onDisconnect={handleDisconnect}
        connectContent={
          <Button onClick={handleConnect} disabled={connecting} className="gap-2">
            {connecting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ExternalLink className="h-4 w-4" />}
            Connect to Jira
          </Button>
        }
        additionalInfo={
          integration?.connection_data?.site_url ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.open(integration.connection_data.site_url, '_blank')}
              className="gap-1.5"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open Jira
            </Button>
          ) : undefined
        }
      />

      <IntegrationCapabilitiesCard capabilities={capabilities} />

      {/* Board selector + hierarchy */}
      {integration && (
        <IntegrationSettingsCard title="Board Explorer">
          <div className="space-y-4">
            {/* Board select row */}
            <div className="flex items-center gap-3">
              <div className="flex-1">
                {loadingBoards ? (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading boards…
                  </div>
                ) : (
                  <Select value={selectedBoardId} onValueChange={handleBoardSelect}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a board to explore" />
                    </SelectTrigger>
                    <SelectContent>
                      {boards.map(board => (
                        <SelectItem key={board.id} value={board.id}>
                          <div className="flex items-center gap-2">
                            <span>{board.name}</span>
                            {board.project_key && (
                              <span className="text-xs text-muted-foreground font-mono">{board.project_key}</span>
                            )}
                            <Badge variant="outline" className="text-xs capitalize">{board.type}</Badge>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
              {selectedBoardId && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleSyncNow}
                  disabled={syncing || loadingHierarchy}
                  className="gap-1.5 shrink-0"
                >
                  {syncing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                  Sync Now
                </Button>
              )}
            </div>

            {/* Last synced */}
            {integration.last_synced_at && selectedBoardId && (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Clock className="h-3 w-3" />
                Last synced {formatDistanceToNow(new Date(integration.last_synced_at), { addSuffix: true })}
              </div>
            )}

            {/* Hierarchy tree */}
            {loadingHierarchy && (
              <div className="flex items-center gap-2 justify-center py-8 text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin" />
                <span className="text-sm">Syncing board hierarchy…</span>
              </div>
            )}

            {hierarchyLoaded && !loadingHierarchy && (
              <div className="rounded-ds-12 border border-border/40 bg-gradient-to-br from-white/30 to-white/10 backdrop-blur-sm p-4 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-sm font-semibold text-foreground">
                    {selectedBoard?.name ?? 'Board Hierarchy'}
                  </p>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>{releases.length} releases</span>
                    <span>·</span>
                    <span>{epics.length} epics</span>
                    <span>·</span>
                    <span>{stories.length} stories</span>
                  </div>
                </div>
                <HierarchyTree releases={releases} epics={epics} stories={stories} />
              </div>
            )}
          </div>
        </IntegrationSettingsCard>
      )}

      {integration && (
        <IntegrationSyncCard
          lastSyncedAt={integration.last_synced_at}
          logs={syncLogs}
          onSyncNow={handleFullSync}
          isSyncing={isFullSyncing}
          integrationName="Jira"
          integrationLogo="https://cdn.simpleicons.org/jira"
        />
      )}
    </div>
  );
};
