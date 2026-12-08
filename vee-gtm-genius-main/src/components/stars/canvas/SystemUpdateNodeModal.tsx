import { useState, useEffect, useCallback, useRef, useLayoutEffect } from 'react';
import type { Node, Edge } from '@xyflow/react';
import { useUser } from '@clerk/clerk-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Command, CommandEmpty, CommandGroup,
  CommandInput, CommandItem, CommandList,
} from '@/components/ui/command';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { useIsMobile } from '@/hooks/use-mobile';
import { X, ChevronDown, ChevronUp, Check, Copy, Database, AlertCircle, FileText, DollarSign, Calendar, List, BookOpen } from "@/components/icons/ds";
import { FileCode2, Loader2, Search } from "lucide-react";
import { cn } from '@/lib/utils';
import { ThinkPillEditor } from './ThinkPillEditor';
import { getNodeLogo } from '@/lib/integrationIcons';
import { AvailableDataPanel, AvailableAssetsHeaderIcon, SidebarTokenRow as SharedTokenRow, buildPillFromInsert } from './SidebarDataTokens';
import { getAvailableVariables } from '@/lib/variableResolver';
import { getUpstreamNodeIds } from './canvasUtils';
import { serializeSegments } from '@/types/thinkNode';
import type { Segment } from '@/types/thinkNode';
import { SystemUpdatesIcon } from './icons/FlowIcons';
import { SelectedCornerBadge } from './SelectedCornerBadge';
import {
  SYSTEM_CONFIGS,
  INTENT_TEMPLATES,
  buildIntentContract,
  type SystemUpdateNodeData,
} from '@/types/systemUpdateNode';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import { supabase } from '@/integrations/supabase/client';
import { RecordSelectorPicker } from './RecordSelectorPicker';
import { VEE_OBJECTS, canonicalObjectKey, type SelectorSpec, type WriteMode } from '@/lib/veeObjects';
import { useCxFeedbackSurveys } from '@/hooks/useCxFeedbackSurveys';
import { PublicServiceSystemUpdateModal } from './PublicServiceSystemUpdateModal';

// ── Shared helpers ────────────────────────────────────────────────────────────

function getPageTitle(page: any): string {
  for (const prop of Object.values(page.properties ?? {})) {
    const p = prop as any;
    if (p.type === 'title' && p.title?.length > 0)
      return p.title.map((t: any) => t.plain_text).join('');
  }
  return 'Untitled';
}

const MetaLabel = ({ children }: { children: React.ReactNode }) => (
  <span className="text-[10px] font-black tracking-[0.15em] text-[#918EB1] uppercase select-none">
    {children}
  </span>
);

// ── Primary-object icons (sales CRMs + Notion + Lightfield Knowledge) ─────────
// DS icons already cover Dollar/Calendar/List/BookOpen; the remaining four
// (Account, Contact, Note, Workflow) aren't in the DS generator source yet
// so they ship inline as small DS-styled glyphs. The accent purple is baked
// into each path so they pick up the same `#594CE8` as the FileText/Database
// glyphs that were already rendered in this grid.

type IconProps = { className?: string };

const AccountIcon = ({ className }: IconProps) => (
  <svg viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
    <path d="M2.08301 7.60167C2.08301 5.01388 4.1813 2.9165 6.76883 2.9165H13.2297C15.8173 2.9165 17.9147 5.01399 17.9147 7.60167V7.6512H2.08301V7.60167Z" fill="#594CE8"/>
    <path fillRule="evenodd" clipRule="evenodd" d="M2.08301 8.90137V12.7678C2.08301 15.3555 4.18119 17.4538 6.76883 17.4538H13.2297C15.8174 17.4538 17.9147 15.3554 17.9147 12.7678V8.90137H2.08301ZM9.21159 11.7419C9.21159 11.3069 9.56417 10.9538 9.99959 10.9538C10.4345 10.9538 10.7878 11.3064 10.7878 11.7419C10.7878 12.1774 10.4345 12.5299 9.99959 12.5299C9.56417 12.5299 9.21159 12.1769 9.21159 11.7419Z" fill="#594CE8"/>
  </svg>
);

const ContactIcon = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
    <path fillRule="evenodd" clipRule="evenodd" d="M18.3645 17.412L21.4848 13.9446L20.4447 12.0898H16.2843L15.2441 13.9446L18.3645 17.412Z" fill="#594CE8" stroke="#594CE8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M15.1639 19.8768H5.75155C4.34422 19.8768 3.4938 18.9636 3.43359 17.6917C3.43359 15.1029 6.23572 14.2098 10.4577 14.1797C10.9272 14.1841 11.3792 14.1991 11.8117 14.2257" fill="#594CE8" stroke="#594CE8" strokeWidth="1.5" strokeMiterlimit="10" strokeLinecap="round"/>
    <path d="M10.4638 11.2244C12.4242 11.2244 14.0134 9.63513 14.0134 7.67469C14.0134 5.71425 12.4242 4.125 10.4638 4.125C8.50331 4.125 6.91406 5.71425 6.91406 7.67469C6.91406 9.63513 8.50331 11.2244 10.4638 11.2244Z" fill="#594CE8" stroke="#594CE8" strokeWidth="1.5" strokeMiterlimit="10"/>
  </svg>
);

const NoteIcon = ({ className }: IconProps) => (
  <svg viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
    <path fillRule="evenodd" clipRule="evenodd" d="M9.92971 9.5293H6.74121C6.53421 9.5293 6.36621 9.69058 6.36621 9.8893C6.36621 10.088 6.53421 10.2493 6.74121 10.2493H9.92971C10.1367 10.2493 10.3047 10.088 10.3047 9.8893C10.3047 9.69058 10.1367 9.5293 9.92971 9.5293Z" fill="#594CE8"/>
    <path fillRule="evenodd" clipRule="evenodd" d="M4.80797 4.24497C4.85769 4.18148 4.95157 4.16864 5.01778 4.21626L7.60778 6.07888C7.67413 6.12659 7.68758 6.21692 7.63778 6.28057L5.22793 9.36208C4.64795 10.1061 3.77295 10.2549 3.16795 10.2549C2.79295 10.2549 2.52295 10.1973 2.49295 10.1925C2.42795 10.1781 2.36795 10.1349 2.33295 10.0773C2.29795 10.0149 1.43795 8.54608 2.39795 7.32208L4.80797 4.24497Z" fill="#594CE8"/>
    <path fillRule="evenodd" clipRule="evenodd" d="M8.60335 5.0468L8.26835 5.47434C8.21865 5.53779 8.12475 5.55066 8.05855 5.50304L5.46815 3.64014C5.40195 3.59253 5.3884 3.50247 5.43785 3.43881L5.77335 3.0068C6.11835 2.5604 6.65335 2.3252 7.19335 2.3252C7.56335 2.3252 7.93335 2.4356 8.25335 2.666C8.62835 2.9396 8.87335 3.338 8.94335 3.7844C9.00835 4.2356 8.88835 4.682 8.60335 5.0468Z" fill="#594CE8"/>
  </svg>
);

const WorkflowIcon = ({ className }: IconProps) => (
  <svg viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
    <path d="M13.75 11.875H16.25C16.5815 11.875 16.8995 11.7433 17.1339 11.5089C17.3683 11.2745 17.5 10.9565 17.5 10.625V8.125C17.5 7.79348 17.3683 7.47554 17.1339 7.24112C16.8995 7.0067 16.5815 6.875 16.25 6.875H13.75C13.4185 6.875 13.1005 7.0067 12.8661 7.24112C12.6317 7.47554 12.5 7.79348 12.5 8.125V8.75H6.875V6.25H7.5C7.83152 6.25 8.14946 6.1183 8.38388 5.88388C8.6183 5.64946 8.75 5.33152 8.75 5V2.5C8.75 2.16848 8.6183 1.85054 8.38388 1.61612C8.14946 1.3817 7.83152 1.25 7.5 1.25H5C4.66848 1.25 4.35054 1.3817 4.11612 1.61612C3.8817 1.85054 3.75 2.16848 3.75 2.5V5C3.75 5.33152 3.8817 5.64946 4.11612 5.88388C4.35054 6.1183 4.66848 6.25 5 6.25H5.625V15C5.625 15.4973 5.82254 15.9742 6.17417 16.3258C6.52581 16.6775 7.00272 16.875 7.5 16.875H12.5V17.5C12.5 17.8315 12.6317 18.1495 12.8661 18.3839C13.1005 18.6183 13.4185 18.75 13.75 18.75H16.25C16.5815 18.75 16.8995 18.6183 17.1339 18.3839C17.3683 18.1495 17.5 17.8315 17.5 17.5V15C17.5 14.6685 17.3683 14.3505 17.1339 14.1161C16.8995 13.8817 16.5815 13.75 16.25 13.75H13.75C13.4185 13.75 13.1005 13.8817 12.8661 14.1161C12.6317 14.3505 12.5 14.6685 12.5 15V15.625H7.5C7.33424 15.625 7.17527 15.5592 7.05806 15.4419C6.94085 15.3247 6.875 15.1658 6.875 15V10H12.5V10.625C12.5 10.9565 12.6317 11.2745 12.8661 11.5089C13.1005 11.7433 13.4185 11.875 13.75 11.875ZM5 2.5H7.5V5H5V2.5ZM13.75 15H16.25V17.5H13.75V15ZM13.75 8.125H16.25V10.625H13.75V8.125Z" fill="#594CE8"/>
  </svg>
);

const LeadIcon = ({ className }: IconProps) => (
  <svg viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
    <path fillRule="evenodd" clipRule="evenodd" d="M7.9965 5.111L5.6875 7.42C5.614 7.4935 5.5185 7.53 5.4225 7.53C5.326 7.53 5.2305 7.4935 5.157 7.42L4.0025 6.2655C3.856 6.119 3.856 5.8815 4.0025 5.735C4.149 5.5885 4.386 5.5885 4.5325 5.735L5.4225 6.6245L7.466 4.5805C7.6125 4.434 7.85 4.434 7.9965 4.5805C8.143 4.727 8.143 4.9645 7.9965 5.111ZM6 1.25C3.381 1.25 1.25 3.381 1.25 6C1.25 8.6195 3.381 10.75 6 10.75C8.619 10.75 10.75 8.6195 10.75 6C10.75 3.381 8.619 1.25 6 1.25Z" fill="#594CE8"/>
  </svg>
);

// Object-ID → icon map. Keys span the sales-CRM object IDs declared in
// `systemUpdateNode.ts` (Lightfield, HubSpot, Pipedrive, Salesforce) plus
// the Notion `page`/`database` mappings that were previously inline.
const OBJECT_ICONS: Record<string, React.ComponentType<IconProps>> = {
  // Sales: deal-shaped records across CRMs
  deal:           DollarSign,
  opportunity:    DollarSign,
  // Companies / accounts / orgs
  account:        AccountIcon,
  company:        AccountIcon,
  organization:   AccountIcon,
  // People
  contact:        ContactIcon,
  person:         ContactIcon,
  // Time-bound interactions
  meeting:        Calendar,
  activity:       Calendar,
  // Action items + notes
  task:           List,
  note:           NoteIcon,
  // Unqualified / lead-stage records
  lead:           LeadIcon,
  // Lightfield-specific
  workflow:       WorkflowIcon,
  knowledge_file: BookOpen,
  // Pre-existing (Notion)
  page:           FileText,
  database:       Database,
};

// Reusable segmented control with a sliding white indicator that
// translates between options — matches the animation used by the
// app-wide Tabs primitive (see src/components/ui/tabs.tsx).
//
// Falls back to a Select dropdown when the segmented track would overflow:
// either the option count exceeds the 7-option visual budget (Pipedrive's
// 13 logical actions clip the trailing items off the modal) or the viewport
// is in the mobile range (per `useIsMobile`, 768 px).
const SEGMENTED_MAX_OPTIONS = 7;
type SegOption = { id: string; label: string; description?: string };
const AnimatedSegmented = ({
  options,
  value,
  onChange,
}: {
  options: SegOption[];
  value: string;
  onChange: (id: string) => void;
}) => {
  const isMobile = useIsMobile();
  const useDropdown = options.length > SEGMENTED_MAX_OPTIONS || isMobile;

  const listRef = useRef<HTMLDivElement | null>(null);
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const measure = () => {
      const active = list.querySelector<HTMLElement>('[data-active="true"]');
      if (!active) return;
      const listRect = list.getBoundingClientRect();
      const rect = active.getBoundingClientRect();
      setIndicator({ left: rect.left - listRect.left, width: rect.width, ready: true });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(list);
    list.querySelectorAll<HTMLElement>('[data-seg-item]').forEach((el) => ro.observe(el));
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [options, value]);

  if (useDropdown) {
    return (
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger
          className="mt-2 h-10 rounded-full border-transparent bg-[#F5F3FF] px-4 text-[13px] font-semibold text-foreground shadow-[inset_0_2px_4px_0_rgb(0_0_0_/_.05)] focus:ring-0 focus:ring-offset-0"
        >
          <SelectValue placeholder="Select…" />
        </SelectTrigger>
        {/* No max-height cap: Radix already constrains content to
            `--radix-select-content-available-height` (the viewport
            distance from the trigger). Combined with single-line
            items below, Pipedrive's 13 actions fit without scroll on
            standard desktop viewports. */}
        <SelectContent>
          {options.map((opt) => (
            <SelectItem key={opt.id} value={opt.id} className="py-1.5">
              <span className="text-sm font-medium">{opt.label}</span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  return (
    <div
      ref={listRef}
      className="relative mt-2 p-1 rounded-full bg-[#F5F3FF] grid gap-1 overflow-hidden shadow-[inset_0_2px_4px_0_rgb(0_0_0_/_.05)]"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0,1fr))` }}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1 bottom-1 left-0 rounded-full bg-white shadow-[0_1px_2px_rgba(16,20,26,0.08)] transition-[transform,width] duration-[420ms] ease-[cubic-bezier(0.34,1.56,0.64,1)]"
        style={{
          transform: `translateX(${indicator.left}px)`,
          width: indicator.width,
          opacity: indicator.ready ? 1 : 0,
        }}
      />
      {options.map((opt) => {
        const isSelected = value === opt.id;
        const button = (
          <button
            key={opt.id}
            type="button"
            data-seg-item
            data-active={isSelected ? 'true' : 'false'}
            onClick={() => onChange(opt.id)}
            className={cn(
              'relative z-10 px-3 py-1.5 rounded-full text-[13px] transition-colors duration-200',
              isSelected
                ? 'text-foreground font-semibold'
                : 'text-[#676597] font-medium hover:text-foreground',
            )}
          >
            {opt.label}
          </button>
        );
        // Use shadcn Tooltip (renders via Portal) so the description doesn't
        // get clipped by the segmented track's overflow-hidden.
        if (!opt.description) return button;
        return (
          <Tooltip key={opt.id}>
            <TooltipTrigger asChild>{button}</TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={8} collisionPadding={12}>
              {opt.description}
            </TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
};

function extractNotionId(input: string): string {
  // 32-char hex at end of URL path (Notion URL format)
  const hexMatch = input.match(/([a-f0-9]{32})(?:[?#]|$)/i);
  if (hexMatch) return hexMatch[1];
  // Hyphenated UUID (from Notion API or share URL) — keep hyphenated so executor detects page_id
  const uuidMatch = input.match(/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})/i);
  if (uuidMatch) return uuidMatch[1];
  // Raw 32-char hex
  if (/^[a-f0-9]{32}$/i.test(input.trim())) return input.trim();
  return input;
}




interface SystemUpdateNodeModalProps {
  node: Node | null;
  nodes: Node[];
  edges: Edge[];
  open: boolean;
  onClose: () => void;
  onSave: (id: string, data: Record<string, unknown>) => void;
}

// ── Migrate legacy data to SystemUpdateNodeData ───────────────────────────────

function migrateData(raw: Record<string, unknown>, channel: string): SystemUpdateNodeData {
  const cfg = SYSTEM_CONFIGS[channel];
  // Canonicalise the primaryObject if it's a legacy Vee ID (e.g. 'persona' → 'personas').
  const rawObject = (raw.primaryObject as string) ?? cfg?.objects[0]?.id ?? '';
  const canonicalObj = channel === 'vee' ? (canonicalObjectKey(rawObject) ?? rawObject) : rawObject;
  // Default veeWriteConfig for vee channel
  let veeWriteConfig = raw.veeWriteConfig as SystemUpdateNodeData['veeWriteConfig'];
  if (channel === 'vee' && !veeWriteConfig) {
    const spec = canonicalObj ? VEE_OBJECTS[canonicalObj as keyof typeof VEE_OBJECTS] : null;
    veeWriteConfig = {
      writeMode: spec?.write.defaultMode ?? 'suggest',
      recordSelector: { kind: 'singleton' },
      validateBeforeCommit: spec?.write.defaultMode === 'patch_active',
    };
  }
  return {
    label:               (raw.label as string) ?? (cfg ? `Update ${cfg.displayName}` : 'System Update'),
    channel,
    nodeSubType:         (raw.nodeSubType as 'update' | 'strategy') ?? (channel === 'vee' ? 'strategy' : 'update'),
    primaryObject:       canonicalObj,
    logicalAction:       (raw.logicalAction as string) ?? cfg?.actions[0]?.id ?? '',
    actionBriefSegments: (raw.actionBriefSegments as Segment[]) ?? [],
    actionBrief:         (raw.actionBrief as string) ?? '',
    placement:           (raw.placement as 'append' | 'prepend' | 'overwrite') ?? 'append',
    dryRun:              (raw.dryRun as boolean) ?? false,
    intentContract:      (raw.intentContract as string) ?? '',
    title:               (raw.title as string) ?? undefined,
    titleSegments:       (raw.titleSegments as Segment[]) ?? [],
    parentId:            (raw.parentId as string) ?? undefined,
    veeWriteConfig,
  };
}

// ── Main Modal ────────────────────────────────────────────────────────────────

function LegacySystemUpdateNodeModal({
  node, nodes, edges, open, onClose, onSave,
}: SystemUpdateNodeModalProps) {
  const channel = ((node?.data as any)?.channel as string) ?? '';
  const sysConfig = SYSTEM_CONFIGS[channel];

  const { user } = useUser();
  const { workspace } = useAppBootstrap();
  const { surveys: cxFeedbackSurveys } = useCxFeedbackSurveys();

  const [data, setData] = useState<SystemUpdateNodeData>(() =>
    migrateData((node?.data ?? {}) as Record<string, unknown>, channel),
  );
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [dryRunOpen, setDryRunOpen] = useState(false);
  const [parentPageOpen, setParentPageOpen] = useState(false);
  const [notionPages, setNotionPages] = useState<{ id: string; title: string }[]>([]);
  const [notionPagesLoading, setNotionPagesLoading] = useState(false);

  const fetchNotionPages = useCallback(async () => {
    if (notionPages.length > 0 || notionPagesLoading) return;
    const productId = workspace?.current_product_id;
    if (!productId) return;
    setNotionPagesLoading(true);
    try {
      const { data: res, error } = await supabase.functions.invoke('notion-sync', {
        body: { product_id: productId, operation: 'list_pages' },
      });
      if (error) throw error;
      setNotionPages((res?.pages ?? []).map((p: any) => ({
        id: p.id as string,
        title: getPageTitle(p),
      })));
    } catch {
      // silently fail — user sees empty list
    } finally {
      setNotionPagesLoading(false);
    }
  }, [workspace?.current_product_id, notionPages.length, notionPagesLoading]);

  useEffect(() => {
    if (node) {
      const ch = (node.data as any)?.channel as string ?? '';
      const migrated = migrateData(node.data as Record<string, unknown>, ch);
      // QA round 11 — backfill titleSegments from the legacy title string so
      // nodes saved before the pill upgrade still render their title as a
      // plain text segment instead of an empty editor.
      if (!migrated.titleSegments?.length && migrated.title) {
        migrated.titleSegments = [{ type: 'text', value: migrated.title }];
      }
      setData(migrated);
      setOpenGroups({});
      setDryRunOpen(false);
      setNotionPages([]);
      setNotionPagesLoading(false);
      setParentPageOpen(false);
    }
  }, [node?.id]);

  const patch = useCallback(<K extends keyof SystemUpdateNodeData>(k: K, v: SystemUpdateNodeData[K]) => {
    setData(prev => ({ ...prev, [k]: v }));
  }, []);

  // ── Upstream variable computation ────────────────────────────────────────
  const upstreamIds = node ? getUpstreamNodeIds(node.id, edges) : new Set<string>();
  const upstreamNodes = nodes.filter(n => upstreamIds.has(n.id));

  const dataSources = upstreamNodes
    .filter(n => n.type === 'dataSourceNode')
    .map(n => (n.data as any).source as string)
    .filter(Boolean);

  const baseVars = getAvailableVariables(dataSources, upstreamNodes);

  const upstreamDataSourceVars = upstreamNodes
    .filter(n => n.type === 'dataSourceNode')
    .map(n => ({
      group: ((n.data as any).source as string) || ((n.data as any).label as string) || 'Data',
      label: ((n.data as any).taskLabel as string) || ((n.data as any).label as string) || 'Data Source',
      token: `{{datasource.${n.id}.output}}`,
    }));

  const upstreamThinkVars = upstreamNodes
    .filter(n => n.type === 'thinkNode' || n.type === 'intelligenceNode')
    .map(n => ({
      group: 'Think Outputs',
      label: ((n.data as any).label as string) || 'Think Node',
      token: `{{think.${n.id}.output}}`,
    }));

  const upstreamAssetVars = upstreamNodes
    .filter(n => n.type === 'assetNode')
    .map(n => ({
      group: 'Assets',
      label: ((n.data as any).label as string) || 'Asset Output',
      token: `{{asset.${n.id}.url}}`,
      description: 'Secure URL for the generated asset',
    }));

  const upstreamSystemUpdateVars = upstreamNodes
    .filter(n => n.type === 'systemUpdateNode')
    .map(n => {
      const ch = ((n.data as any).channel as string) || '';
      const dn = ch.charAt(0).toUpperCase() + ch.slice(1);
      return {
        group: dn || 'System Update',
        label: `${((n.data as any).label as string) || `${dn} Update`} — Page URL`,
        token: `{{systemUpdate.${n.id}.pageUrl}}`,
      };
    });

  // QA round 11 — aggregator nodes expose a merged output that downstream
  // System Update nodes absolutely need in the @ picker + sidebar.
  const upstreamAggregatorVars = upstreamNodes
    .filter(n => n.type === 'aggregatorNode')
    .map(n => ({
      group: 'Aggregator',
      label: ((n.data as any).label as string) || 'Aggregated Output',
      token: `{{aggregator.${n.id}.output}}`,
    }));

  // All vars for @ picker (data + assets + system updates + aggregator)
  const allPanelVars = [...baseVars, ...upstreamDataSourceVars, ...upstreamThinkVars, ...upstreamAssetVars, ...upstreamSystemUpdateVars, ...upstreamAggregatorVars];

  // Data-only and asset-only for sidebar grouping (includes aggregator outputs
  // so the Notion/HubSpot update modal surfaces merged upstream data).
  const dataVars = [...baseVars, ...upstreamDataSourceVars, ...upstreamThinkVars, ...upstreamAggregatorVars];
  const dataGrouped = dataVars.reduce<Record<string, typeof dataVars>>((acc, v) => {
    if (!acc[v.group]) acc[v.group] = [];
    acc[v.group].push(v);
    return acc;
  }, {});

  // ── Real-time Intent Contract ──────────────────────────────────────────────
  const briefText = serializeSegments(data.actionBriefSegments);
  const intentContract = buildIntentContract(
    data.channel, data.primaryObject, data.logicalAction, briefText,
  );

  // ── Dry Run JSON preview ───────────────────────────────────────────────────
  const dryRunPayload = JSON.stringify({
    channel: data.channel,
    primaryObject: data.primaryObject,
    logicalAction: data.logicalAction,
    placement: SYSTEM_CONFIGS[data.channel]?.hasPlacement ? data.placement : undefined,
    actionBrief: briefText,
    tokens: allPanelVars
      .filter(v => briefText.includes(v.token))
      .map(v => ({ token: v.token, label: v.label })),
  }, null, 2);

  // ── Visual identity ────────────────────────────────────────────────────────
  const isVee = data.nodeSubType === 'strategy';
  const logoUrl = getNodeLogo(channel) ?? getNodeLogo(sysConfig?.displayName ?? '');
  const displayName = sysConfig?.displayName ?? channel;
  const modalTitle = isVee ? 'Vee Strategy Update' : `${displayName} System Update`;
  const ACCENT = '#594CE8';

  function handleSave() {
    if (!node) return;
    // QA round 11 — serialise the pill-editor title back to a {{token}} string
    // so the executor (which already understands token placeholders) picks it
    // up without caring whether the user typed or picked a variable.
    const title = data.titleSegments?.length
      ? serializeSegments(data.titleSegments)
      : data.title;
    onSave(node.id, {
      ...data,
      actionBrief:    briefText,
      intentContract,
      title,
    });
  }

  const currentSysConfig = SYSTEM_CONFIGS[data.channel] ?? sysConfig;

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose(); }}>
      <DialogContent
        hideCloseButton
        className={cn(
          'sm:max-w-[1080px] p-0 gap-0 overflow-hidden rounded-ds-16 border-0',
          'bg-white',
          'shadow-[0_2px_4px_rgba(0,0,0,0.04),_0_8px_20px_rgba(0,0,0,0.08),_0_24px_56px_rgba(0,0,0,0.13)]',
        )}
      >
        <DialogTitle className="sr-only">{modalTitle} Configuration</DialogTitle>
        <DialogDescription className="sr-only">
          Configure the {modalTitle} node — define the target object, action, and action brief.
        </DialogDescription>

        {/* ── Full-height two-column layout ─────────────────────────────── */}
        <div className="flex" style={{ height: '82vh', maxHeight: '82vh' }}>
          {/* ── Left column: header + scrollable + footer ─────────────── */}
          <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {/* ── Header ─────────────────────────────────────────────────── */}
          <div className="px-6 pt-5 pb-4 border-b border-border/30 relative shrink-0">
          <div className="flex items-center gap-3.5">
            {/* App logo squircle */}
            <div className="w-10 h-10 rounded-ds-12 bg-white border border-black/8 shadow-[0_2px_8px_rgba(0,0,0,0.08)] flex items-center justify-center p-1.5 shrink-0">
              {logoUrl ? (
                <img src={logoUrl} alt={displayName} className="w-full h-full object-contain" />
              ) : (
                <SystemUpdatesIcon className="w-5 h-5" style={{ color: ACCENT }} />
              )}
            </div>

            <div className="min-w-0">
              {/* QA round 9 — drop the "System Update" / "Strategy" chip.
                  The category is already conveyed by the node colour ring
                  and modal title, so the chip was just visual noise. */}
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-[15px] font-black text-foreground tracking-tight">{modalTitle}</p>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {isVee
                  ? 'Update internal GTM intelligence in your Vee workspace'
                  : `Write data and assets to ${displayName}`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 w-7 h-7 rounded-ds-8 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

          {/* ── Scrollable content ─────────────────────────────────────── */}
          <div className="flex-1 overflow-y-auto">
            <div className="px-6 py-5 flex flex-col gap-5">

              {/* Task Label — QA round 9: flattened input (no grey fill or
                  bordered well). Reads as inline text with a ghost caret
                  while still accepting input, matching the "less chrome"
                  pattern modern product builders use for canvas config. */}
              <div>
                <MetaLabel>Task Label</MetaLabel>
                <Input
                  value={data.label}
                  onChange={e => patch('label', e.target.value)}
                  placeholder={`e.g. ${isVee ? 'Refresh ICP definition' : `Update ${displayName} with analysis`}`}
                  className="mt-1.5 h-9 text-sm border-0 bg-transparent px-0 text-foreground placeholder:text-muted-foreground/60 focus-visible:ring-0 focus-visible:ring-offset-0 shadow-none"
                />
              </div>

              {/* Page Title (Notion create_page only) — QA round 11: uses the
                  same ThinkPillEditor as the Email Delivery subject so
                  variables render as inline pills, not raw {{token}}. */}
              {data.channel === 'notion' && data.logicalAction === 'create_page' && (
                <div>
                  <MetaLabel>Page Title</MetaLabel>
                  <div className="mt-1.5 rounded-ds-12 border border-border/60 overflow-hidden focus-within:border-[#594CE8]/40 focus-within:ring-1 focus-within:ring-[#594CE8]/15 transition-all">
                    <ThinkPillEditor
                      key={`title-${node?.id}`}
                      segments={data.titleSegments ?? []}
                      onChange={segs => patch('titleSegments', segs)}
                      variables={allPanelVars}
                      placeholder="e.g. Release Notes 3.2 – April 2026"
                      rows={1}
                      className="text-sm"
                      hideHint
                    />
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-1">
                    Type <code className="bg-muted px-0.5 rounded">@</code> to insert a variable. Falls back to Task Label if blank.
                  </p>
                </div>
              )}

              {/* Primary Object */}
              {currentSysConfig && (
                <div>
                  <MetaLabel>Primary Object</MetaLabel>
                  <div className={cn(
                    'grid gap-2 mt-2',
                    currentSysConfig.objects.length <= 3 ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-3',
                  )}>
                    {/* QA round 9 — cards re-tinted to DS accent #594CE8
                        (replacing the off-palette #594CE8), with an
                        "ACTIVE" chip in the corner of the selected card
                        for explicit state per image 3. */}
                    {currentSysConfig.objects.map(obj => {
                      const isSelected = data.primaryObject === obj.id;
                      const ObjectIcon = OBJECT_ICONS[obj.id];
                      return (
                        <button
                          key={obj.id}
                          type="button"
                          onClick={() => patch('primaryObject', obj.id)}
                          className={cn(
                            // `relative overflow-hidden` is required so the
                            // DS §8.5 SelectedCornerBadge tucks flush into
                            // the top-right rounded corner instead of
                            // overflowing past it.
                            'relative overflow-hidden rounded-ds-16 border p-4 text-left transition-all flex flex-col gap-2',
                            isSelected
                              ? 'border-[#594CE8] bg-[#F5F3FF] shadow-[0_0_0_1px_rgba(89,76,232,0.15)]'
                              : 'border-[#E1DBFF] bg-white hover:border-[#594CE8]/40',
                          )}
                        >
                          {isSelected && <SelectedCornerBadge />}
                          <div className="w-8 h-8 rounded-full bg-[#F5F3FF] flex items-center justify-center">
                            {ObjectIcon && <ObjectIcon className="w-4 h-4 text-[#594CE8]" />}
                          </div>
                          <p className="text-sm font-bold text-foreground">
                            {obj.label}
                          </p>
                          {obj.description && (
                            <p className="text-[11px] text-muted-foreground leading-snug">{obj.description}</p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Parent Page (Notion create_page only) */}
              {data.channel === 'notion' && data.logicalAction === 'create_page' && (
                <div>
                  <MetaLabel>Parent Page <span className="normal-case font-normal">(optional)</span></MetaLabel>
                  <Popover open={parentPageOpen} onOpenChange={(o) => {
                    setParentPageOpen(o);
                    if (o) fetchNotionPages();
                  }}>
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        className="mt-1.5 w-full flex items-center gap-2 text-sm text-left h-9 px-0 text-foreground hover:text-foreground/80 transition-colors"
                      >
                        <Search className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                        <span className={data.parentId ? 'text-foreground' : 'text-muted-foreground/60'}>
                          {data.parentId
                            ? (notionPages.find(p => p.id === data.parentId || p.id.replace(/-/g, '') === data.parentId)?.title ?? data.parentId)
                            : 'Search for a parent page…'}
                        </span>
                      </button>
                    </PopoverTrigger>
                    <PopoverContent className="w-72 p-0" align="start">
                      <Command>
                        <CommandInput placeholder="Search pages…" />
                        <CommandList>
                          {notionPagesLoading ? (
                            <div className="flex items-center justify-center py-4">
                              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                            </div>
                          ) : (
                            <>
                              <CommandEmpty>No pages found.</CommandEmpty>
                              <CommandGroup>
                                {data.parentId && (
                                  <CommandItem onSelect={() => { patch('parentId', undefined); setParentPageOpen(false); }}>
                                    <span className="text-muted-foreground italic">Clear selection</span>
                                  </CommandItem>
                                )}
                                {notionPages.map(p => (
                                  <CommandItem
                                    key={p.id}
                                    value={p.title}
                                    onSelect={() => { patch('parentId', p.id); setParentPageOpen(false); }}
                                  >
                                    <FileText className="w-3.5 h-3.5 mr-2 text-muted-foreground shrink-0" />
                                    {p.title}
                                  </CommandItem>
                                ))}
                              </CommandGroup>
                            </>
                          )}
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    Leave blank to create at workspace root. Share the target page with your Notion integration first.
                  </p>
                </div>
              )}

              {/* Logical Action — QA round 9: single segmented-control
                  container (rounded `#F5F3FF` well with evenly-divided
                  segments, white fill + shadow on the active segment).
                  Matches DS §10 segmented-control; previously this was a
                  loose flex-row of pills that didn't read as a unified
                  control. */}
              {currentSysConfig && (
                <div>
                  <MetaLabel>Logical Action</MetaLabel>
                  <AnimatedSegmented
                    options={currentSysConfig.actions.map(a => ({ id: a.id, label: a.label, description: a.description }))}
                    value={data.logicalAction}
                    onChange={(id) => patch('logicalAction', id)}
                  />
                </div>
              )}

              {/* ── CX-Feedback: pick which survey to trigger ── */}
              {data.channel === 'cx_feedback' && data.logicalAction === 'trigger_survey' && (
                <div>
                  <MetaLabel>Survey</MetaLabel>
                  <Select
                    value={data.surveyId ?? ''}
                    onValueChange={(id) => {
                      const s = cxFeedbackSurveys.find((x) => x.id === id);
                      patch('surveyId', id);
                      patch('surveyName', s?.name ?? '');
                    }}
                  >
                    <SelectTrigger className="bg-background">
                      <SelectValue placeholder="Choose a CX-Feedback survey" />
                    </SelectTrigger>
                    <SelectContent>
                      {cxFeedbackSurveys.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.name} · {s.status}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="mt-1.5 text-[11px] text-muted-foreground">
                    The survey invite will be sent to the resolved contact at run time.
                  </p>
                </div>
              )}


              {/* ── Vee-only: Write Mode + Record Selector + Validate ── */}
              {isVee && data.primaryObject && (() => {
                const canonical = canonicalObjectKey(data.primaryObject);
                const spec = canonical ? VEE_OBJECTS[canonical] : null;
                if (!spec) return null;
                const supportedModes = spec.write.supportedModes;
                const currentMode = data.veeWriteConfig?.writeMode ?? spec.write.defaultMode;
                const modeLabels: Record<WriteMode, { label: string; description: string }> = {
                  suggest:       { label: 'Suggest',        description: 'File proposed changes into the inbox for human review' },
                  draft_version: { label: 'Draft Version',  description: 'Create a new draft to activate manually' },
                  patch_active:  { label: 'Patch Active',   description: 'Write straight to the live record (audited)' },
                };
                const setWriteMode = (m: WriteMode) => {
                  patch('veeWriteConfig', {
                    ...(data.veeWriteConfig ?? {}),
                    writeMode: m,
                    validateBeforeCommit: m === 'patch_active',
                  });
                };
                const setSelector = (s: SelectorSpec) => {
                  patch('veeWriteConfig', {
                    ...(data.veeWriteConfig ?? {}),
                    recordSelector: s,
                  });
                };
                const toggleValidate = () => {
                  patch('veeWriteConfig', {
                    ...(data.veeWriteConfig ?? {}),
                    validateBeforeCommit: !(data.veeWriteConfig?.validateBeforeCommit ?? (currentMode === 'patch_active')),
                  });
                };
                return (
                  <>
                    {/* Write mode */}
                    <div>
                      <MetaLabel>Write Mode</MetaLabel>
                      <AnimatedSegmented
                        options={supportedModes.map((m) => ({
                          id: m,
                          label: modeLabels[m].label,
                          description: modeLabels[m].description,
                        }))}
                        value={currentMode}
                        onChange={(id) => setWriteMode(id as WriteMode)}
                      />
                    </div>

                    {/* Record selector */}
                    <RecordSelectorPicker
                      objectKey={data.primaryObject}
                      value={data.veeWriteConfig?.recordSelector}
                      onChange={setSelector}
                    />

                    {/* Validate-before-commit toggle */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <AlertCircle className="w-3.5 h-3.5 text-muted-foreground" />
                        <MetaLabel>Validate before commit</MetaLabel>
                      </div>
                      <button
                        type="button"
                        onClick={toggleValidate}
                        className={cn(
                          'relative w-9 h-5 rounded-full transition-colors',
                          (data.veeWriteConfig?.validateBeforeCommit ?? currentMode === 'patch_active')
                            ? 'bg-[#594CE8]'
                            : 'bg-muted',
                        )}
                      >
                        <span
                          className={cn(
                            'absolute top-0.5 left-0 w-4 h-4 bg-white rounded-full shadow transition-transform',
                            (data.veeWriteConfig?.validateBeforeCommit ?? currentMode === 'patch_active')
                              ? 'translate-x-[18px]' : 'translate-x-0.5',
                          )}
                        />
                      </button>
                    </div>
                    <p className="text-[11px] text-muted-foreground -mt-1">
                      Self-correction runs the intent contract against the proposed patch before writing.
                      Recommended for Patch Active mode.
                    </p>
                  </>
                );
              })()}

              {/* Action Brief */}
              <div>
                <MetaLabel>Action Brief</MetaLabel>
                <div className="mt-1.5">
                  <ThinkPillEditor
                    resetKey={node?.id}
                    segments={data.actionBriefSegments}
                    onChange={segs => patch('actionBriefSegments', segs)}
                    variables={allPanelVars}
                    placeholder={
                      isVee
                        ? 'e.g. Update the ICP with @HubSpot Closed Won data to include companies over 500 employees…'
                        : `e.g. Update the ${currentSysConfig?.objects[0]?.label ?? 'record'} with @Strategy Summary and @HeyGen Video…`
                    }
                    rows={4}
                  />
                </div>
              </div>

              {/* Intent Contract — QA round 9: unified info-box palette.
                  Background and border both `#F8F8FF` (flush with sidebar);
                  icon + heading + body all render in DS accent `#594CE8`.
                  This becomes the canonical info-box chrome for node modals
                  so Placement, Dry Run etc can share the same visual. */}
              {(data.primaryObject || data.logicalAction) && (
                <div className="rounded-ds-12 border border-[#F8F8FF] bg-[#F8F8FF] p-3.5">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-3.5 h-3.5 text-[#594CE8] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[10px] font-black tracking-[0.12em] text-[#594CE8] uppercase mb-1">
                        {isVee ? 'Vee Self-Correction' : 'Intent Contract'}
                      </p>
                      <p className="text-[12px] text-[#594CE8] leading-relaxed">
                        {intentContract}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Placement — QA round 9: removed. The append / prepend /
                  overwrite choice is already covered by Logical Action
                  above (which exposes Append, Prepend, Overwrite, New Page
                  for Notion), so having a second Placement segmented
                  control was pure duplication. If a downstream reader
                  still wants the legacy value it's kept in `data.placement`
                  and migrated forward by `migrateData`. */}

              {/* Dry Run toggle */}
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileCode2 className="w-3.5 h-3.5 text-muted-foreground" />
                    <MetaLabel>Dry Run</MetaLabel>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !data.dryRun;
                      patch('dryRun', next);
                      setDryRunOpen(next);
                    }}
                    className={cn(
                      'relative w-9 h-5 rounded-full transition-colors',
                      data.dryRun ? 'bg-[#594CE8]' : 'bg-muted',
                    )}
                  >
                    <span
                      className={cn(
                        'absolute top-0.5 left-0 w-4 h-4 bg-white rounded-full shadow transition-transform',
                        data.dryRun ? 'translate-x-[18px]' : 'translate-x-0.5',
                      )}
                    />
                  </button>
                </div>
                {data.dryRun && (
                  <div className="mt-2 rounded-ds-12 border border-border/60 bg-[#F5F3FF]/60 overflow-hidden">
                    <div
                      className="flex items-center justify-between px-3 py-2 cursor-pointer select-none"
                      onClick={() => setDryRunOpen(o => !o)}
                    >
                      <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                        JSON Payload Preview
                      </span>
                      {dryRunOpen
                        ? <ChevronUp className="w-3 h-3 text-muted-foreground" />
                        : <ChevronDown className="w-3 h-3 text-muted-foreground" />
                      }
                    </div>
                    {dryRunOpen && (
                      <pre className="px-3 pb-3 text-[11px] font-mono text-[#676597] whitespace-pre-wrap break-all leading-relaxed max-h-48 overflow-y-auto">
                        {dryRunPayload}
                      </pre>
                    )}
                  </div>
                )}
                {!data.dryRun && (
                  <p className="text-[10px] text-muted-foreground mt-1">
                    Enable to preview the JSON API payload before saving.
                  </p>
                )}
              </div>

            </div>
          </div>{/* end scrollable content */}

          {/* ── Footer — inside left column ─────────────────────────────── */}
          <div className="px-6 py-4 border-t border-border/30 bg-white/80 backdrop-blur-sm flex items-center justify-between gap-3 shrink-0">
            {/* QA round 9 — swap the amber pill for a clean dot + uppercase
                label. Reads as a passive status indicator rather than a
                warning pill, consistent with the rest of the DS. */}
            <div className="flex items-center gap-2">
              {data.dryRun && (
                <span className="flex items-center gap-1.5 text-[10px] font-black tracking-[0.12em] uppercase text-[#52c49d]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#52c49d]" />
                  Dry Run Active
                </span>
              )}
            </div>
            <div className="flex items-center gap-3">
              <Button variant="outline" size="sm" onClick={onClose} className="h-9 text-xs">
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleSave}
                disabled={data.dryRun}
                className="bg-primary hover:bg-primary/90 min-w-[140px] h-9 rounded-[999px] text-xs font-semibold text-primary-foreground shadow-[0_2px_8px_rgba(89,76,232,0.3)] disabled:opacity-50"
              >
                {data.dryRun ? 'Preview Only' : `Save ${isVee ? 'Strategy' : 'Update'} Node`}
              </Button>
            </div>
          </div>
          </div>{/* end left column */}

          {/* ── Right: Available Data + Available Assets sidebar ─────────── */}
          <div className="w-64 shrink-0 border-l border-border/30 bg-[#F8F8FF] overflow-y-auto px-5 py-5 flex flex-col gap-4">

            {/* AVAILABLE DATA */}
            <div>
              <div className="flex items-center gap-1.5 mb-3">
                <Database className="w-3.5 h-3.5 text-[#594CE8]" />
                <MetaLabel>Available Data</MetaLabel>
              </div>
              <AvailableDataPanel
                groupedVars={dataGrouped}
                openGroups={openGroups}
                onToggleGroup={(group) => setOpenGroups(prev => ({ ...prev, [group]: !prev[group] }))}
                onInsertVariable={(v) => {
                  const pill = buildPillFromInsert(v);
                  patch('actionBriefSegments', [...data.actionBriefSegments, pill]);
                }}
              />
            </div>

            {/* AVAILABLE ASSETS */}
            <div>
              <div className="flex items-center gap-1.5 mb-3">
                <AvailableAssetsHeaderIcon />
                <MetaLabel>Available Assets</MetaLabel>
              </div>
              {upstreamAssetVars.length === 0 ? (
                <p className="text-[11px] text-muted-foreground italic leading-snug">
                  No upstream assets. Connect an Asset node to inject video, slide deck, or document URLs.
                </p>
              ) : (
                <div>
                  {upstreamAssetVars.map(v => (
                    <SharedTokenRow
                      key={v.token}
                      group="Assets"
                      label={v.label}
                      token={v.token}
                      onInsert={(ins) => {
                        const pill = buildPillFromInsert(ins);
                        patch('actionBriefSegments', [...data.actionBriefSegments, pill]);
                      }}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Footer hint */}
            <p className="text-[10px] text-muted-foreground mt-auto pt-3 border-t border-border/30">
              Type <code className="bg-muted px-0.5 rounded text-[9px]">@</code> in the Action Brief to insert, or click <strong>+</strong> to add.
            </p>
          </div>

        </div>{/* end outer flex */}

      </DialogContent>
    </Dialog>
  );
}


export function SystemUpdateNodeModal(props: SystemUpdateNodeModalProps) {
  const raw = (props.node?.data ?? {}) as Record<string, unknown>;
  const connectorId = String(raw.connectorId ?? '');
  const channel = String(raw.channel ?? '');
  if (connectorId && channel !== 'autonomy_cases') {
    return <PublicServiceSystemUpdateModal {...props} />;
  }
  return <LegacySystemUpdateNodeModal {...props} />;
}
