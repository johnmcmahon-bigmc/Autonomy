import { useState, useMemo, useEffect, useRef } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Search, Trash2, X } from "@/components/icons/ds";
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';
import { VeeBolt } from '@/components/icons/VeeBolt';
import { usePageHeader } from '@/components/ui/page-header';
import { useStarDefinitions } from '@/hooks/useStarDefinitions';
import { useStarExecutions } from '@/hooks/useStarExecutions';
import { StarAgentCard } from '@/components/stars/StarAgentCard';
import { StarCanvasBuilder } from '@/components/stars/canvas/StarCanvasBuilder';
import { RunConfirmationDialog } from '@/components/stars/RunConfirmationDialog';
import { PostRunReceipt } from '@/components/stars/PostRunReceipt';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { computeValueScore } from '@/components/stars/starUtils';
import { STAR_TEMPLATES } from '@/components/stars/StarTemplates';
import { AgentsEmptyHero } from '@/components/empty-states/AgentsEmptyHero';
import { NewAgentIcon } from '@/components/stars/AgentButtonIcons';
import { FeaturedAgentHero } from '@/components/stars/registry/FeaturedAgentHero';
import { FeaturedAgentPicker } from '@/components/stars/registry/FeaturedAgentPicker';
import { TodaysHighlights } from '@/components/stars/registry/TodaysHighlights';
import { useRegistryStats, HOURS_SAVED_PER_SUCCESS_RUN } from '@/components/stars/registry/useRegistryStats';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import type { StarDefinition, StarExecution } from '@/types/stars';

/** localStorage key for templates the user has dismissed (bulk-deleted).
 *  Templates aren't real DB rows, so we hide them client-side instead. */
const DISMISSED_TEMPLATES_KEY = 'vee:dismissed-template-names';

/** localStorage key for the user's pinned featured agent.
 *  When set, this overrides the auto-picked top performer in the hero. */
const PINNED_FEATURED_KEY = 'vee:pinned-featured-star-id';

/** localStorage key for the user's manual top-of-grid pin order.
 *  Stored as an ordered JSON array of star ids — most recently pinned first.
 *  Lets the user "make first" on the registry grid by promoting any agent
 *  to the top, regardless of the active sort. Kept client-side so we don't
 *  need a new DB column or migration just for this preference. */
const PINNED_ORDER_KEY = 'vee:pinned-star-order';

function loadPinnedOrder(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PINNED_ORDER_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function savePinnedOrder(ids: string[]) {
  if (typeof window === 'undefined') return;
  try {
    if (ids.length === 0) window.localStorage.removeItem(PINNED_ORDER_KEY);
    else window.localStorage.setItem(PINNED_ORDER_KEY, JSON.stringify(ids));
  } catch {
    /* swallow quota errors */
  }
}

function loadPinnedFeatured(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(PINNED_FEATURED_KEY) || null;
  } catch {
    return null;
  }
}

function savePinnedFeatured(id: string | null) {
  if (typeof window === 'undefined') return;
  try {
    if (id) window.localStorage.setItem(PINNED_FEATURED_KEY, id);
    else window.localStorage.removeItem(PINNED_FEATURED_KEY);
  } catch {
    /* swallow quota errors */
  }
}

function loadDismissedTemplates(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(DISMISSED_TEMPLATES_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed) : new Set();
  } catch {
    return new Set();
  }
}

function saveDismissedTemplates(set: Set<string>) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DISMISSED_TEMPLATES_KEY, JSON.stringify([...set]));
  } catch {
    /* swallow quota errors */
  }
}

export default function StarRegistry() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { id: routeStarId } = useParams<{ id?: string }>();
  usePageHeader('My Agents', 'Strategic Team Alignment Routines');

  const [canvasStarId, setCanvasStarId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'value' | 'name' | 'newest'>('value');
  const searchInputRef = useRef<HTMLInputElement>(null);
  const { stars, isLoading, createStar, updateStar, toggleEnabled, deleteStar, executeStar } = useStarDefinitions();
  const { executions } = useStarExecutions();
  const { toast } = useToast();
  const { workspace } = useAppBootstrap();
  const [runningStarId, setRunningStarId] = useState<string | null>(null);
  const [executionResult, setExecutionResult] = useState<{ starName: string; outputs: Record<string, any>; star: StarDefinition } | null>(null);
  const [isPromotingTemplate, setIsPromotingTemplate] = useState(false);
  // Pre-run confirmation (PRD §26.3): user clicks Run → we show estimate +
  // remaining balance → on confirm we kick off the actual execution.
  const [pendingRunStar, setPendingRunStar] = useState<StarDefinition | null>(null);

  // Bulk-delete selection state — when selectionMode is true the cards swap
  // their clone icon for a checkbox; once at least one card is selected the
  // "Delete Agent" button toggles to "Delete Now?" (red).
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);

  // Templates dismissed via bulk delete (kept in localStorage since templates
  // aren't real DB rows that can actually be deleted server-side).
  const [dismissedTemplates, setDismissedTemplates] = useState<Set<string>>(() => loadDismissedTemplates());

  // User-pinned featured agent — overrides the auto-picked top performer.
  // Stored client-side (per browser) so we don't need a DB column for it.
  const [pinnedFeaturedId, setPinnedFeaturedId] = useState<string | null>(() => loadPinnedFeatured());

  // User-pinned grid order — array of star ids the user has explicitly
  // promoted to the top of the registry grid. Most recently pinned first.
  // The current sort still applies to everything else underneath.
  const [pinnedOrder, setPinnedOrder] = useState<string[]>(() => loadPinnedOrder());

  const togglePin = (id: string) => {
    setPinnedOrder((prev) => {
      const next = prev.includes(id)
        ? prev.filter((x) => x !== id)         // unpin → remove
        : [id, ...prev.filter((x) => x !== id)]; // pin → push to front
      savePinnedOrder(next);
      return next;
    });
  };
  const pinnedRank = useMemo(() => {
    const m = new Map<string, number>();
    pinnedOrder.forEach((id, i) => m.set(id, i));
    return m;
  }, [pinnedOrder]);

  // ⌘K shortcut — focuses the inline search box. Case-insensitive match
  // (QA round 4: some keyboards emit `'K'` when Shift is accidentally held
  // or Caps Lock is active, which was silently breaking the shortcut).
  // Registered with `capture: true` so we win the race against any
  // downstream listener that might stopPropagation before bubbling.
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        e.stopPropagation();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };
    window.addEventListener('keydown', handler, { capture: true });
    return () => window.removeEventListener('keydown', handler, { capture: true });
  }, []);

  // QA round 11 — sync canvasStarId with the URL so /star-registry/:id
  // deep-links directly to an agent, and closing the canvas pops back to
  // /star-registry. The legacy ?open= query param is still honoured (it
  // upgrades to a path URL on mount).
  useEffect(() => {
    if (routeStarId && routeStarId !== canvasStarId) {
      setCanvasStarId(routeStarId);
      return;
    }
    const openId = searchParams.get('open');
    if (openId && !canvasStarId) {
      navigate(`/star-registry/${openId}`, { replace: true });
    }
  }, [routeStarId, searchParams, canvasStarId, navigate]);

  // Invited-member welcome toast. Clerk's invitation redirect URL ends
  // in ?invited=1; we wait until bootstrap has resolved an org name,
  // greet them, and strip the param so a refresh doesn't re-toast.
  useEffect(() => {
    if (searchParams.get('invited') !== '1') return;
    if (!workspace?.organization_name) return;
    toast({
      title: `Welcome to ${workspace.organization_name}`,
      description: 'You\'re in. Pick an agent below to get started.',
    });
    const next = new URLSearchParams(searchParams);
    next.delete('invited');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, workspace?.organization_name, toast]);

  // Merge DB stars with templates (deduplicate by name, DB wins).
  // Templates the user has dismissed via bulk-delete are also excluded.
  const allStars = useMemo(() => {
    const seenNames = new Set<string>();
    const dedupedDbStars = stars.filter(s => {
      if (seenNames.has(s.name)) return false;
      seenNames.add(s.name);
      return true;
    });
    const templateStars: StarDefinition[] = STAR_TEMPLATES
      .filter(t => !seenNames.has(t.name) && !dismissedTemplates.has(t.name))
      .map((t, i) => ({
        id: `template-${i}`,
        organization_id: '',
        product_id: null,
        name: t.name,
        description: t.description,
        direction: t.direction,
        trigger_type: t.trigger_type,
        trigger_config: t.trigger_config,
        context_scope: t.context_scope,
        action_chain: t.action_chain,
        autonomy_level: t.autonomy_level,
        delivery_channels: t.delivery_channels,
        enabled: false,
        created_by: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }));
    return [...dedupedDbStars, ...templateStars];
  }, [stars, dismissedTemplates]);

  // Find canvas star from allStars (works for both DB and template)
  const canvasStar = canvasStarId ? allStars.find(s => s.id === canvasStarId) : null;

  // Filter and sort.
  //
  // Manually pinned agents come first, ordered by recency of pin
  // (newest pin → top of the grid). Unpinned agents follow underneath,
  // ordered by the user's selected sort (value / name / newest). This
  // lets the user "make first" on any agent by pinning it without losing
  // the sort they were using for the rest of the list.
  const filteredStars = useMemo(() => {
    let result = [...allStars];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(s => s.name.toLowerCase().includes(q) || (s.description?.toLowerCase().includes(q)));
    }
    const secondaryCompare = (a: StarDefinition, b: StarDefinition) => {
      switch (sortBy) {
        case 'value': return computeValueScore(b) - computeValueScore(a);
        case 'name': return a.name.localeCompare(b.name);
        case 'newest': return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        default: return 0;
      }
    };
    result.sort((a, b) => {
      const ra = pinnedRank.has(a.id) ? pinnedRank.get(a.id)! : Infinity;
      const rb = pinnedRank.has(b.id) ? pinnedRank.get(b.id)! : Infinity;
      if (ra !== rb) return ra - rb;
      return secondaryCompare(a, b);
    });
    return result;
  }, [allStars, searchQuery, sortBy, pinnedRank]);

  // Map of star_id → most recent execution for card display
  const lastExecutionByStarId = useMemo(() => {
    const map = new Map<string, StarExecution>();
    for (const exec of executions) {
      if (!map.has(exec.star_id)) map.set(exec.star_id, exec);
    }
    return map;
  }, [executions]);

  // Registry-level stats (single useMemo over already-loaded data — no extra
  // network calls, refresh cadence inherited from useStarExecutions' 10s poll).
  const registryStats = useRegistryStats({ stars, executions });

  // Featured agent — user's pinned agent wins. Otherwise top performer this
  // week, with computeValueScore tiebreak. Falls back to highest-value enabled
  // star when no executions exist yet.
  const featuredAgent = useMemo(() => {
    if (pinnedFeaturedId) {
      const pinned = stars.find(s => s.id === pinnedFeaturedId && s.enabled && !s.id.startsWith('template-'));
      if (pinned) return pinned;
      // Pinned agent was deleted/disabled — fall through to auto-pick.
    }
    if (registryStats.topPerformerStarId) {
      return stars.find(s => s.id === registryStats.topPerformerStarId) ?? null;
    }
    const enabled = stars.filter(s => s.enabled && !s.id.startsWith('template-'));
    if (enabled.length === 0) return null;
    return [...enabled].sort((a, b) => computeValueScore(b) - computeValueScore(a))[0] ?? null;
  }, [stars, registryStats.topPerformerStarId, pinnedFeaturedId]);

  // Enabled real (non-template) stars — used to populate the "Change featured" picker
  const featuredCandidates = useMemo(
    () => stars.filter(s => s.enabled && !s.id.startsWith('template-')),
    [stars],
  );

  const handlePinFeatured = (id: string | null) => {
    setPinnedFeaturedId(id);
    savePinnedFeatured(id);
  };

  const featuredWeekStats = useMemo(() => {
    if (!featuredAgent) return null;
    const runs = registryStats.weeklyRunsByStarId.get(featuredAgent.id) ?? 0;
    // Total weekly executions (success + fail) for accuracy denominator.
    const weekStartMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
    let totalThisWeek = 0;
    let successThisWeek = 0;
    for (const e of executions) {
      if (e.star_id !== featuredAgent.id) continue;
      if (!e.completed_at) continue;
      const t = new Date(e.completed_at).getTime();
      if (t < weekStartMs) continue;
      const isSuccess = e.status === 'completed' || e.status === 'approved';
      const isFailure = e.status === 'failed';
      if (isSuccess || isFailure) totalThisWeek += 1;
      if (isSuccess) successThisWeek += 1;
    }
    return {
      runs,
      timeSavedHours: runs > 0 ? runs * HOURS_SAVED_PER_SUCCESS_RUN : null,
      accuracyPct: totalThisWeek > 0 ? Math.round((successThisWeek / totalThisWeek) * 100) : null,
    };
  }, [featuredAgent, registryStats.weeklyRunsByStarId, executions]);

  // Empty state helpers
  const hasActiveFilters = searchQuery.trim() !== '';

  // ── Bulk delete handlers ───────────────────────────────────────────────
  const toggleSelectionMode = () => {
    setSelectionMode(prev => {
      const next = !prev;
      if (!next) setSelectedIds(new Set()); // exiting → clear selection
      return next;
    });
  };

  const toggleStarSelected = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0 || isBulkDeleting) return;
    setIsBulkDeleting(true);

    // Split selection into real DB stars (deletable server-side) and
    // templates (dismissed client-side via localStorage).
    const allIds = Array.from(selectedIds);
    const dbIds: string[] = [];
    const templateNames: string[] = [];
    for (const id of allIds) {
      const star = allStars.find(s => s.id === id);
      if (!star) continue;
      if (id.startsWith('template-')) templateNames.push(star.name);
      else dbIds.push(id);
    }

    try {
      // Delete real DB stars in parallel (works for both enabled and disabled).
      if (dbIds.length > 0) {
        await Promise.all(dbIds.map(id => deleteStar.mutateAsync(id)));
      }

      // Persist template dismissals so they don't reappear on next render.
      if (templateNames.length > 0) {
        setDismissedTemplates(prev => {
          const next = new Set(prev);
          templateNames.forEach(name => next.add(name));
          saveDismissedTemplates(next);
          return next;
        });
      }

      const totalRemoved = dbIds.length + templateNames.length;
      toast({
        title: totalRemoved === 1 ? 'Agent removed' : 'Agents removed',
        description: `${totalRemoved} agent${totalRemoved === 1 ? '' : 's'} removed.`,
      });
      setSelectedIds(new Set());
      setSelectionMode(false);
    } catch (err: any) {
      toast({ title: 'Bulk delete failed', description: err.message, variant: 'destructive' });
    } finally {
      setIsBulkDeleting(false);
    }
  };

  /** Create a blank STAR and open it on the canvas with only Trigger + End nodes.
   *  Seeds localStorage with the canvas layout so StarCanvasBuilder picks it up
   *  immediately on first render. */
  const handleBuildOnCanvas = async () => {
    try {
      const created = await createStar.mutateAsync({
        name: 'Untitled Agent',
        description: '',
        direction: 'cross_functional',
        trigger_type: 'manual',
        trigger_config: {},
        context_scope: [],
        action_chain: [],
        autonomy_level: 'auto',
        delivery_channels: [],
      });
      const newId = (created as StarDefinition)?.id;
      if (!newId) throw new Error('Failed to create agent');

      // Seed canvas with just a Trigger node (left) connected to an End node (right).
      try {
        const seed = {
          nodes: [
            {
              id: 'trigger-0',
              type: 'triggerNode',
              position: { x: 0, y: 200 },
              data: {
                triggerType: 'manual',
                label: 'Trigger',
                sublabel: null,
                manualButtonLabel: 'Run STAR',
                manualInputSchema: [],
              },
            },
            {
              id: 'end-0',
              type: 'endNode',
              position: { x: 800, y: 200 },
              data: { label: 'End' },
            },
          ],
          edges: [
            {
              id: 'e-trigger-0-end-0',
              source: 'trigger-0',
              target: 'end-0',
              animated: true,
              markerEnd: { type: 'arrowclosed', color: '#594CE8' },
              style: { stroke: '#594CE8', strokeWidth: 2 },
            },
          ],
        };
        window.localStorage.setItem(`vee_canvas_${newId}`, JSON.stringify(seed));
      } catch {
        /* swallow quota errors — canvas will fall back to defaults */
      }

      setCanvasStarId(newId);
      navigate(`/star-registry/${newId}`);
      toast({ title: 'Agent created', description: 'Drop nodes onto the canvas to build it out.' });
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  // Promote a template to a real DB star, return the created StarDefinition
  const promoteTemplate = async (templateId: string) => {
    const templateStar = allStars.find(s => s.id === templateId);
    if (!templateStar) return null;
    const created = await createStar.mutateAsync({
      name: templateStar.name,
      description: templateStar.description ?? undefined,
      direction: templateStar.direction,
      trigger_type: templateStar.trigger_type,
      trigger_config: templateStar.trigger_config,
      context_scope: templateStar.context_scope,
      action_chain: templateStar.action_chain,
      autonomy_level: templateStar.autonomy_level,
      delivery_channels: templateStar.delivery_channels,
    });
    return created as StarDefinition;
  };

  // Handle toggle — for templates, create in DB first then toggle
  const handleToggle = async (id: string, enabled: boolean) => {
    if (id.startsWith('template-')) {
      try {
        await promoteTemplate(id);
        toast({ title: 'STAR activated', description: `"${allStars.find(s => s.id === id)?.name}" has been created and enabled.` });
      } catch (err: any) {
        toast({ title: 'Error', description: err.message, variant: 'destructive' });
      }
    } else {
      toggleEnabled.mutate({ id, enabled });
    }
  };

  // Handle modify — open canvas immediately; templates are promoted to DB on first Save.
  // QA round 11: push the per-agent URL so the address bar reflects which
  // agent the user is editing (shareable / refreshable).
  const handleModify = (id: string) => {
    setCanvasStarId(id);
    navigate(`/star-registry/${id}`);
  };

  // Handle clone — duplicate an existing star with "(Copy)" suffix
  const handleClone = async (id: string) => {
    const source = allStars.find(s => s.id === id);
    if (!source) return;
    try {
      await createStar.mutateAsync({
        name: `${source.name} (Copy)`,
        description: source.description ?? undefined,
        direction: source.direction,
        trigger_type: source.trigger_type,
        trigger_config: source.trigger_config,
        context_scope: source.context_scope,
        action_chain: source.action_chain,
        autonomy_level: source.autonomy_level,
        delivery_channels: source.delivery_channels,
      });
      toast({ title: 'STAR duplicated', description: `A copy of "${source.name}" has been created.` });
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  // Canvas view — find matching template for revert functionality
  const matchingTemplate = canvasStar
    ? STAR_TEMPLATES.find(t => t.name === canvasStar.name) ?? null
    : null;
  const templateStarDef = matchingTemplate && canvasStar
    ? { ...canvasStar, ...matchingTemplate } as StarDefinition
    : null;

  if (canvasStar) {
    return (
      <div className="fixed inset-0 z-50 bg-background">
        <StarCanvasBuilder
          star={canvasStar}
          templateStar={templateStarDef}
          lastExecution={lastExecutionByStarId.get(canvasStar.id) ?? null}
          onRun={async () => {
            if (canvasStar.id.startsWith('template-')) return;
            // Open pre-run confirmation. Actual execution fires from
            // the dialog's onConfirm so the user sees the credit cost first.
            setPendingRunStar(canvasStar);
          }}
          isRunning={runningStarId === canvasStar.id}
          onBack={() => { setCanvasStarId(null); navigate('/star-registry'); }}
          onToggle={(enabled) => toggleEnabled.mutate({ id: canvasStar.id, enabled })}
          onSave={async (fields) => {
            // Template: promote to DB on first save, then switch canvas to the real ID
            if (canvasStar.id.startsWith('template-')) {
              setIsPromotingTemplate(true);
              try {
                const created = await promoteTemplate(canvasStar.id);
                if (created?.id) {
                  setCanvasStarId(created.id);
                  navigate(`/star-registry/${created.id}`, { replace: true });
                }
                toast({ title: 'STAR saved', description: `"${canvasStar.name}" has been added to your registry.` });
              } catch (err: any) {
                toast({ title: 'Error saving STAR', description: err.message, variant: 'destructive' });
              } finally {
                setIsPromotingTemplate(false);
              }
              return;
            }
            // Real DB star: try full save, fall back to core fields
            const { canvas_data, brand_voice_uk, ...coreFields } = fields as any;
            try {
              await updateStar.mutateAsync({ id: canvasStar.id, ...fields });
            } catch (fullErr: any) {
              console.warn('Full STAR save failed — retrying with core fields only:', fullErr?.message, fullErr?.details, fullErr?.hint);
              await updateStar.mutateAsync({ id: canvasStar.id, ...coreFields });
            }
            toast({ title: 'STAR saved', description: `${canvasStar.name} has been updated.` });
          }}
        />
        <RunConfirmationDialog
          star={pendingRunStar}
          open={pendingRunStar !== null}
          onOpenChange={(open) => { if (!open) setPendingRunStar(null); }}
          isRunning={runningStarId === pendingRunStar?.id}
          onConfirm={async () => {
            const star = pendingRunStar;
            if (!star) return;
            setRunningStarId(star.id);
            try {
              const result = await executeStar.mutateAsync(star.id);
              setExecutionResult({ starName: star.name, outputs: result?.outputs || {}, star });
              toast({ title: 'STAR executed', description: `"${star.name}" completed with status: ${result?.status}` });
            } catch (err: any) {
              toast({ title: 'Execution failed', description: err.message, variant: 'destructive' });
            } finally {
              setRunningStarId(null);
              setPendingRunStar(null);
            }
          }}
        />
      </div>
    );
  }

  // Delete button visual state — switches to "Delete Now?" red once selected.
  const hasSelection = selectedIds.size > 0;

  return (
    <div className="space-y-6">
      {/* Header + toolbar — mirrors My Chats exactly so the two pages read as
          a matched set: 40px H1, muted subhead, and the same search / New /
          Delete pill row on the right. */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pt-12 sm:pt-0">
        <div>
          <h1 className="text-[40px] font-extrabold leading-tight tracking-tight text-foreground">
            My Agents
          </h1>
          <p className="text-sm text-muted-foreground mt-1.5">
            Select, activate, or customise your digital workforce.
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          {/* Subtle pill search — matches the WorkspaceLanding look */}
          <div className="flex items-center gap-2 px-3 py-2 rounded-full bg-card/45 hover:bg-card/60 transition-all flex-1 sm:flex-none sm:w-[260px] focus-within:bg-card/60">
            <Search className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Search STARs..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1 bg-transparent outline-none text-xs text-foreground placeholder:text-muted-foreground min-w-0"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-muted-foreground hover:text-foreground shrink-0"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : (
              <kbd className="hidden sm:inline-flex h-5 items-center gap-0.5 rounded border border-border/50 bg-muted/50 px-1.5 text-xs font-medium text-muted-foreground shrink-0">
                ⌘K
              </kbd>
            )}
          </div>

          {/* New → floating dropdown: Build with Chat / Build on Canvas.
              On mobile we collapse to an icon-only circular button so the
              search + New + Delete row fits within the viewport. */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              {/* Primary-accent background → white icon + text contract
                  (DS §4.1). Forcing text-white explicitly keeps the label
                  readable when token aliases drift; the icon inherits
                  `currentColor`, so one class propagates to both. */}
              <Button className="gap-2 h-9 w-9 sm:w-auto rounded-full p-0 sm:px-4 shrink-0 text-white hover:text-white" aria-label="New agent">
                <NewAgentIcon className="text-white" />
                <span className="hidden sm:inline">New</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-[180px]">
              <DropdownMenuItem
                onClick={() => navigate('/workspace?focus=composer')}
                className="gap-2 text-sm"
              >
                <CustomBoltIcon className="h-4 w-4 text-primary" color="currentColor" />
                Build with Chat
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={handleBuildOnCanvas}
                disabled={createStar.isPending}
                className="gap-2 text-sm"
              >
                <NewAgentIcon className="text-primary" />
                Build on Canvas
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {hasSelection ? (
            <Button
              onClick={handleBulkDelete}
              disabled={isBulkDeleting}
              className="gap-2 h-9 rounded-full bg-[#c9201d] text-corp-violet-white hover:bg-[#c9201d] focus-visible:ring-[#c9201d] shrink-0"
              aria-label="Confirm delete"
            >
              <span className="sm:hidden">{isBulkDeleting ? '…' : selectedIds.size}</span>
              <span className="hidden sm:inline">{isBulkDeleting ? 'Deleting…' : `Delete Now? (${selectedIds.size})`}</span>
            </Button>
          ) : (
            // QA round 12 — Delete is now a glass pill outline that
            // matches the Teams-page Delete treatment (same shared Button
            // `outline` variant, same destructive text tone). Two states:
            //  · idle: "Delete" with Trash2 icon → enters selection mode
            //  · selection-mode: "Cancel" (no icon) to exit without a
            //    destructive action.
            // Keeping it on the same shared variant means any future DS
            // glass tweak flows here for free.
            <Button
              variant="outline"
              onClick={toggleSelectionMode}
              className="h-9 shrink-0 text-corp-violet-dark3 gap-2"
              aria-label={selectionMode ? 'Cancel delete' : 'Delete agents'}
              title={selectionMode ? 'Cancel delete' : 'Delete agents'}
            >
              {selectionMode ? (
                <span className="hidden sm:inline">Cancel</span>
              ) : (
                <>
                  <Trash2 className="h-4 w-4" />
                  <span className="hidden sm:inline">Delete</span>
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {/* Featured agent hero + Today's highlights — only render when we have
          something real to show (filters out the empty-org case so the
          welcoming first-time empty state isn't competing with stats panels). */}
      {!isLoading && featuredAgent && featuredWeekStats && registryStats.agentsTotal > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          <div className="lg:col-span-3">
            <FeaturedAgentHero
              agent={featuredAgent}
              weekStats={featuredWeekStats}
              onOpen={handleModify}
              trailing={
                <FeaturedAgentPicker
                  candidates={featuredCandidates}
                  pinnedId={pinnedFeaturedId}
                  onPin={handlePinFeatured}
                />
              }
            />
          </div>
          <div className="lg:col-span-2">
            <TodaysHighlights
              stats={{
                agentsActive: registryStats.agentsActive,
                agentsTotal: registryStats.agentsTotal,
                tasksCompletedToday: registryStats.tasksCompletedToday,
                tasksCompletedYesterday: registryStats.tasksCompletedYesterday,
                onTrackPct: registryStats.onTrackPct,
                hourlyTasksLast24h: registryStats.hourlyTasksLast24h,
              }}
            />
          </div>
        </div>
      )}

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-64 rounded-ds-12 border border-border/40 bg-muted/20 animate-pulse" />
          ))}
        </div>
      ) : filteredStars.length === 0 ? (
        !hasActiveFilters ? (
          // First-time / truly empty state — aspirational hero with journey
          // strip, recommended agents, and connect-stack panel.
          <AgentsEmptyHero
            onBuildWithChat={() => navigate('/workspace?focus=composer')}
            onBuildOnCanvas={handleBuildOnCanvas}
          />
        ) : (
          // Filters-applied empty state
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="h-14 w-14 rounded-ds-16 bg-primary/10 flex items-center justify-center mb-4">
              <VeeBolt size={28} className="text-primary" />
            </div>
            <h3 className="text-base font-semibold text-foreground mb-1">No STARs match your filters</h3>
            <p className="text-sm text-muted-foreground max-w-sm mb-4">Try adjusting your search or filter criteria.</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => { setSearchQuery(''); }}
              className="gap-1.5"
            >
              <X className="h-3.5 w-3.5" />
              Clear search
            </Button>
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredStars.map((star) => (
            <StarAgentCard
              key={star.id}
              star={star}
              onToggle={handleToggle}
              onModify={handleModify}
              onClone={handleClone}
              isTemplate={star.id.startsWith('template-')}
              selectionMode={selectionMode}
              isSelected={selectedIds.has(star.id)}
              onToggleSelect={toggleStarSelected}
              isPinned={pinnedRank.has(star.id)}
              onTogglePin={togglePin}
            />
          ))}
        </div>
      )}

      {/* Execution Results Dialog */}
      <Dialog open={!!executionResult} onOpenChange={(open) => { if (!open) setExecutionResult(null); }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <VeeBolt size={20} className="text-primary" />
              Results: {executionResult?.starName}
            </DialogTitle>
          </DialogHeader>
          <ScrollArea className="max-h-[60vh]">
            <div className="space-y-4 pr-4">
              {executionResult ? (
                <PostRunReceipt
                  star={executionResult.star}
                  completedStepCount={Object.values(executionResult.outputs).filter((v: any) => v?.status === 'completed').length}
                />
              ) : null}
              {executionResult && Object.entries(executionResult.outputs).map(([key, value]: [string, any]) => (
                <div key={key} className="rounded-ds-8 border border-border/60 bg-muted/20 p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-semibold text-foreground">{value?.label || key}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                      value?.status === 'completed' ? 'bg-[#52c49d] text-[#F8F8FF]' :
                      value?.status === 'error' ? 'bg-destructive/10 text-destructive' :
                      'bg-muted text-muted-foreground'
                    }`}>
                      {value?.status}
                    </span>
                  </div>
                  {value?.content && (
                    <div className="text-sm text-muted-foreground whitespace-pre-wrap mt-2 prose prose-sm max-w-none">
                      {value.content}
                    </div>
                  )}
                  {value?.error && (
                    <p className="text-sm text-destructive mt-1">{value.error}</p>
                  )}
                  {value?.message && (
                    <p className="text-sm text-muted-foreground mt-1">{value.message}</p>
                  )}
                </div>
              ))}
              {executionResult && Object.keys(executionResult.outputs).length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-8">No output steps were generated.</p>
              )}
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </div>
  );
}
