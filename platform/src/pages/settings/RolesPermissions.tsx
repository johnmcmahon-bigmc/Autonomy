import { useMemo, useState } from 'react';
import SEO from '@/components/SEO';
import { LiquidGlassCard, LiquidGlassSection } from '@/components/ui/liquid-glass-card';
import { SettingsPageHeader } from '@/components/ui/settings-page-header';
import {
  usePermissionsCatalogue,
  useRolePermissionsMatrix,
  type PermissionAtom,
  type RolePermissionRow,
} from '@/hooks/usePermissionsCatalogue';
import { useHasPermission } from '@/hooks/useHasPermission';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from '@/components/ui/tabs';
import {
  Tooltip, TooltipContent, TooltipProvider, TooltipTrigger,
} from '@/components/ui/tooltip';
import { Check, Minus, Search, User } from "@/components/icons/ds";
import { ShieldCheck, ShieldAlert, ShieldQuestion } from "lucide-react";

/**
 * Settings → Roles & Permissions.
 *
 * Two views on one page. Both are read-only for the first cut — the
 * backend does not yet support custom roles or UI-authored permission
 * grants. When that lands (Phase L, not yet planned), this page turns
 * into the editor; until then it's the authoritative "what can each
 * role do" document.
 *
 *   • Role matrix — rows = workspace roles (Owner, Admin, Member, Guest),
 *     columns = permission atoms grouped by category. Cells are ✓ / — .
 *   • Catalogue — full list of atoms with description + which roles hold
 *     each. Searchable.
 *
 * Data sources:
 *   • `public.permissions` (catalogue) via usePermissionsCatalogue()
 *   • `public.role_permissions` (matrix) via useRolePermissionsMatrix()
 *
 * The matrix is also loaded into AppBootstrapContext for the
 * `useHasPermission()` hook, but we re-fetch here because we want the
 * raw rows (not the `role:scope` → Set projection).
 */

const WORKSPACE_ROLES = ['owner', 'admin', 'member', 'guest'] as const;
type WorkspaceRoleKey = (typeof WORKSPACE_ROLES)[number];

const ROLE_META: Record<WorkspaceRoleKey, { label: string; description: string; badgeClass: string; Icon: typeof ShieldCheck }> = {
  owner: {
    label: 'Owner',
    description: 'Full control including billing and workspace deletion.',
    badgeClass: 'bg-[#F5F3FF] text-[#594CE8] border-[#E1DBFF]',
    Icon: ShieldCheck,
  },
  admin: {
    label: 'Admin',
    description: 'Manages settings, members, and integrations — no billing.',
    badgeClass: 'bg-[#ECF5FF] text-[#0D4BA8] border-[#E1DBFF]',
    Icon: ShieldAlert,
  },
  member: {
    label: 'Member',
    description: 'Standard operator — runs agents, connects integrations, trains.',
    badgeClass: 'bg-[#F5F3FF] text-[#46446C] border-[#E1DBFF]',
    Icon: User,
  },
  guest: {
    label: 'Guest',
    description: 'Execute-only access to explicitly shared agents.',
    badgeClass: 'bg-[#F5F3FF] text-[#594CE8] border-[#E1DBFF]',
    Icon: ShieldQuestion,
  },
};

const CATEGORY_LABEL: Record<string, string> = {
  admin: 'Administration',
  billing: 'Billing',
  settings: 'Settings',
  integrations: 'Integrations',
  agents: 'Agents',
  gatekeeper: 'Gatekeeper',
  training: 'Training',
  node_tier: 'Node tiers',
};

function categoryLabel(raw: string | null) {
  if (!raw) return 'Other';
  return CATEGORY_LABEL[raw] ?? raw.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Projection helper: (role, scope, permission_key) rows → role → Set<key>. */
function buildRoleIndex(rows: RolePermissionRow[]) {
  const byRole: Record<string, Set<string>> = {};
  for (const row of rows) {
    if (row.scope !== 'workspace') continue;
    if (!byRole[row.role]) byRole[row.role] = new Set();
    byRole[row.role].add(row.permission_key);
  }
  return byRole;
}

export default function RolesPermissions() {
  // Page header inlined per Settings UI Standardisation PRD §1.

  const { data: catalogue, isLoading: catalogueLoading } = usePermissionsCatalogue();
  const { data: matrix, isLoading: matrixLoading } = useRolePermissionsMatrix();
  const [search, setSearch] = useState('');

  const workspaceAtoms = useMemo<PermissionAtom[]>(
    () => (catalogue ?? []).filter((p) => p.scope === 'workspace'),
    [catalogue],
  );

  const roleIndex = useMemo(() => buildRoleIndex(matrix ?? []), [matrix]);

  /** Group atoms by category, preserving seed order within a category. */
  const grouped = useMemo(() => {
    const g: Record<string, PermissionAtom[]> = {};
    for (const atom of workspaceAtoms) {
      const cat = atom.category ?? 'other';
      if (!g[cat]) g[cat] = [];
      g[cat].push(atom);
    }
    return g;
  }, [workspaceAtoms]);

  /** Flat filtered list for the catalogue tab. */
  const filteredAtoms = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return workspaceAtoms;
    return workspaceAtoms.filter((a) =>
      a.key.toLowerCase().includes(needle) ||
      (a.description ?? '').toLowerCase().includes(needle) ||
      (a.category ?? '').toLowerCase().includes(needle),
    );
  }, [workspaceAtoms, search]);

  const canManageRoles = useHasPermission('workspace:admin:manage');

  const loading = catalogueLoading || matrixLoading;

  return (
    <div className="space-y-6">
      <SEO title="Roles & Permissions" description="See exactly what every workspace role can do." />

      <SettingsPageHeader
        title="Roles & Permissions"
        subtitle="The exhaustive list of what each workspace role can do. Server-side has_permission is the authority — this page mirrors its seed data."
      />

      {/* Role count cards. The H2 group header is implicit (one card per
          role), so they sit as a 4-up grid of LiquidGlassCards rather
          than inside a wrapping LiquidGlassSection. */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        {WORKSPACE_ROLES.map((r) => {
          const meta = ROLE_META[r];
          const count = roleIndex[r]?.size ?? 0;
          const Icon = meta.Icon;
          return (
            <LiquidGlassCard key={r} className="p-4">
              <div className="flex items-center gap-2">
                <Icon className="h-4 w-4 text-muted-foreground" />
                <h3 className="text-base font-semibold text-foreground">{meta.label}</h3>
              </div>
              <p className="text-xs text-muted-foreground mt-1 leading-snug">{meta.description}</p>
              <div className="text-2xl font-semibold mt-3">{count}</div>
              <div className="text-xs text-muted-foreground">permissions granted</div>
            </LiquidGlassCard>
          );
        })}
      </div>

      <Tabs defaultValue="matrix" className="w-full">
        <TabsList>
          <TabsTrigger value="matrix">Role matrix</TabsTrigger>
          <TabsTrigger value="catalogue">Catalogue</TabsTrigger>
        </TabsList>

        {/* ── Matrix tab ───────────────────────────────────────────────── */}
        <TabsContent value="matrix" className="space-y-6">
          {loading ? (
            <div className="text-sm text-muted-foreground py-8 text-center">Loading…</div>
          ) : (
            Object.keys(grouped)
              .sort()
              .map((cat) => (
                // PRD §5: drop the "N permissions" subtitle from each
                // matrix card — the H2 alone, with the table immediately
                // below, carries the meaning.
                <LiquidGlassSection key={cat} title={categoryLabel(cat)}>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-[42%]">Permission</TableHead>
                          {WORKSPACE_ROLES.map((r) => (
                            <TableHead key={r} className="text-center">{ROLE_META[r].label}</TableHead>
                          ))}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {grouped[cat].map((atom) => (
                          <TableRow key={atom.key}>
                            <TableCell className="align-top">
                              <div className="font-mono text-xs text-muted-foreground">{atom.key}</div>
                              {atom.description ? (
                                <div className="text-sm mt-0.5">{atom.description}</div>
                              ) : null}
                            </TableCell>
                            {WORKSPACE_ROLES.map((r) => {
                              const has = roleIndex[r]?.has(atom.key) ?? false;
                              return (
                                <TableCell key={r} className="text-center">
                                  {has ? (
                                    <Check className="h-4 w-4 text-[#52c49d] inline" aria-label="granted" />
                                  ) : (
                                    <Minus className="h-4 w-4 text-muted-foreground/50 inline" aria-label="not granted" />
                                  )}
                                </TableCell>
                              );
                            })}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </LiquidGlassSection>
              ))
          )}
        </TabsContent>

        {/* ── Catalogue tab ────────────────────────────────────────────── */}
        <TabsContent value="catalogue" className="space-y-4">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by key, description, or category"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          <LiquidGlassCard>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[28%]">Key</TableHead>
                    <TableHead className="w-[12%]">Category</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="w-[22%] text-right">Roles</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredAtoms.length === 0 && !loading ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                        No permissions match "{search}".
                      </TableCell>
                    </TableRow>
                  ) : null}
                  {filteredAtoms.map((atom) => {
                    const rolesGranted = WORKSPACE_ROLES.filter((r) => roleIndex[r]?.has(atom.key));
                    return (
                      <TableRow key={atom.key}>
                        <TableCell className="font-mono text-xs align-top">{atom.key}</TableCell>
                        <TableCell className="align-top">
                          <Badge variant="outline" className="text-xs">{categoryLabel(atom.category)}</Badge>
                        </TableCell>
                        <TableCell className="align-top text-sm">{atom.description ?? '—'}</TableCell>
                        <TableCell className="align-top text-right">
                          <TooltipProvider>
                            <div className="flex flex-wrap gap-1 justify-end">
                              {rolesGranted.length === 0 ? (
                                <span className="text-xs text-muted-foreground">No role</span>
                              ) : (
                                rolesGranted.map((r) => (
                                  <Tooltip key={r}>
                                    <TooltipTrigger asChild>
                                      <Badge className={`text-xs border ${ROLE_META[r].badgeClass}`} variant="outline">
                                        {ROLE_META[r].label}
                                      </Badge>
                                    </TooltipTrigger>
                                    <TooltipContent>{ROLE_META[r].description}</TooltipContent>
                                  </Tooltip>
                                ))
                              )}
                            </div>
                          </TooltipProvider>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </LiquidGlassCard>
        </TabsContent>
      </Tabs>

      {canManageRoles ? (
        <p className="text-xs text-muted-foreground">
          Role permissions are defined in the <code className="text-xs">role_permissions</code> seed and are currently read-only
          from the UI. Custom roles and UI-authored grants are on the roadmap.
        </p>
      ) : null}
    </div>
  );
}
