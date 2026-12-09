import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@clerk/clerk-react';
import type { Node } from '@xyflow/react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Database,
  Eye,
  FileText,
  Home,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Wrench,
  X,
  type LucideIcon,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import type { CanvasVariable } from '@/lib/variableResolver';
import {
  MRI_OPERATOR_LABELS,
  MRI_QUERY_CONTEXTS,
  displayQueryValue,
  unresolvedQueryTokens,
  type MriLogicalQuery,
  type MriNaturalLanguageQueryConfig,
  type MriPreviewResult,
  type MriQueryContext,
  type MriQueryFilter,
  type MriQueryOperator,
} from '@/lib/mriNaturalLanguageQuery';
import { NodeModalHeader, NodeModalSidebar } from './NodeModalChrome';

/** Housing context tiles follow the shared icon + heading + text tile pattern. */
const CONTEXT_ICONS: Record<string, LucideIcon> = {
  rent_tenancy: Home,
  repairs_jobs: Wrench,
  appointments_scheduling: CalendarDays,
  properties_notes_evidence: FileText,
};


interface Props {
  node: Node | null;
  variables: CanvasVariable[];
  open: boolean;
  onClose: () => void;
  onSave: (id: string, data: Record<string, unknown>) => void;
}

type View = 'request' | 'query';
type QueryTab = 'query' | 'preview';

function grouped(variables: CanvasVariable[]) {
  return variables.reduce<Record<string, CanvasVariable[]>>((result, variable) => {
    (result[variable.group] ??= []).push(variable);
    return result;
  }, {});
}

function valueForEditor(filter: MriQueryFilter) {
  return displayQueryValue(filter);
}

function parseEditorValue(filter: MriQueryFilter, value: string): unknown {
  if (filter.operator === 'in' || filter.operator === 'not_in' || filter.operator === 'contains_any') {
    return value.split(',').map((item) => item.trim()).filter(Boolean);
  }
  return value;
}

export function MriNaturalLanguageDataSourceModal({ node, variables, open, onClose, onSave }: Props) {
  const { userId } = useAuth();
  const variableGroups = useMemo(() => grouped(variables), [variables]);
  const raw = (node?.data ?? {}) as Record<string, any>;
  const existing = raw.naturalLanguageQueryConfig as MriNaturalLanguageQueryConfig | undefined;

  const [label, setLabel] = useState('Retrieve MRI Housing data');
  const [context, setContext] = useState<MriQueryContext>('repairs_jobs');
  const [request, setRequest] = useState('');
  const [view, setView] = useState<View>('request');
  const [tab, setTab] = useState<QueryTab>('query');
  const [query, setQuery] = useState<MriLogicalQuery | null>(null);
  const [compiling, setCompiling] = useState(false);
  const [compileError, setCompileError] = useState('');
  const [previewing, setPreviewing] = useState(false);
  const [preview, setPreview] = useState<MriPreviewResult | null>(null);
  const [previewError, setPreviewError] = useState('');
  const [sampleValues, setSampleValues] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setLabel(String(raw.label ?? existing?.logicalQuery?.primaryObjectLabel ?? 'Retrieve MRI Housing data'));
    setContext(existing?.context ?? 'repairs_jobs');
    setRequest(existing?.request ?? '');
    setQuery(existing?.logicalQuery ?? null);
    setView(existing?.logicalQuery ? 'query' : 'request');
    setTab('query');
    setCompileError('');
    setPreviewError('');
    setPreview(null);
    setSampleValues({});
  }, [open, node?.id]);

  const selectedContext = MRI_QUERY_CONTEXTS.find((item) => item.id === context) ?? MRI_QUERY_CONTEXTS[1];
  const unresolved = query ? unresolvedQueryTokens(query) : [];
  const missingSampleValues = unresolved.some((token) => !sampleValues[token]?.trim());

  // Selecting the Data preview tab retrieves live MRI data automatically.
  useEffect(() => {
    if (tab !== 'preview' || !query || previewing || preview || previewError || missingSampleValues) return;
    void runPreview();
  }, [tab, query, previewing, preview, previewError, missingSampleValues]);

  function insertVariable(token: string) {
    if (!token) return;
    setRequest((current) => `${current}${current.trim() ? ' ' : ''}${token}`);
  }

  async function generateQuery() {
    if (!request.trim()) return;
    setCompiling(true);
    setCompileError('');
    setPreview(null);
    setPreviewError('');
    try {
      const { data, error } = await supabase.functions.invoke('compile-mri-housing-query', {
        body: {
          context,
          request: request.trim(),
          available_variables: variables.map((variable) => ({
            token: variable.token,
            label: variable.label,
            group: variable.group,
            schema_type: variable.schemaType,
          })),
        },
      });
      if (error) throw error;
      if (data?.error) throw new Error(String(data.error));
      if (!data?.query) throw new Error('Autonomy did not return a valid MRI query.');
      setQuery(data.query as MriLogicalQuery);
      setLabel((current) => current === 'Retrieve MRI Housing data' ? String(data.suggested_label ?? data.query.primaryObjectLabel) : current);
      setView('query');
      setTab('query');
    } catch (error) {
      setCompileError(error instanceof Error ? error.message : 'The request could not be converted into a query.');
    } finally {
      setCompiling(false);
    }
  }

  function updateFilter(id: string, patch: Partial<MriQueryFilter>) {
    setQuery((current) => current ? {
      ...current,
      filters: current.filters.map((filter) => filter.id === id ? { ...filter, ...patch, source: 'designer' } : filter),
    } : current);
    setPreview(null);
  }

  function removeFilter(id: string) {
    setQuery((current) => current ? { ...current, filters: current.filters.filter((filter) => filter.id !== id) } : current);
    setPreview(null);
  }

  function addFilter() {
    setQuery((current) => current ? {
      ...current,
      filters: [...current.filters, {
        id: crypto.randomUUID(),
        field: 'repair.status',
        fieldLabel: 'Status',
        operator: 'equals',
        value: '',
        source: 'designer',
      }],
    } : current);
    setPreview(null);
  }

  async function runPreview() {
    if (!query || !userId) return;
    setPreviewing(true);
    setPreviewError('');
    try {
      const { data, error } = await supabase.functions.invoke('preview-mri-housing-query', {
        body: {
          user_id: userId,
          query,
          preview_values: sampleValues,
        },
      });
      if (error) throw error;
      if (data?.error) throw new Error(String(data.error));
      setPreview(data as MriPreviewResult);
    } catch (error) {
      setPreview(null);
      setPreviewError(error instanceof Error ? error.message : 'MRI Housing data could not be previewed.');
    } finally {
      setPreviewing(false);
    }
  }

  function save() {
    if (!node || !query) return;
    const firstStep = query.executionPlan[0];
    const naturalLanguageQueryConfig: MriNaturalLanguageQueryConfig = {
      schemaVersion: 1,
      connectorId: 'mri_housing',
      context,
      request: request.trim(),
      logicalQuery: query,
      compilerVersion: 'mri-natural-language-query-v1',
      compiledAt: new Date().toISOString(),
      preview: preview ? {
        status: preview.status,
        runAt: preview.executedAt ?? new Date().toISOString(),
        resultCount: preview.resultCount,
        message: preview.message,
      } : { status: 'not_run' },
    };
    const outputFields = query.include.map((output) => ({
      key: output.key,
      label: output.label,
      schemaType: output.type,
      sensitive: output.sensitive,
    }));
    const capabilityConfig = firstStep ? {
      capabilityId: firstStep.capabilityId,
      operation: firstStep.operation,
      inputMappings: firstStep.inputMappings,
      requiredInputs: Object.keys(firstStep.inputMappings),
      outputFields,
      objectKeys: [query.primaryObject],
      runtimeSupport: firstStep.profileStatus,
      logicalQuery: query,
    } : undefined;

    onSave(node.id, {
      ...(node.data as Record<string, unknown>),
      label: label.trim() || query.primaryObjectLabel,
      source: 'mri_housing',
      connectorId: 'mri_housing',
      connectorOperation: firstStep?.operation,
      capability: firstStep?.capabilityId,
      capabilityConfig,
      naturalLanguageQueryConfig,
      queryConfig: query,
      objects: [query.primaryObject],
      outputFields,
      configured: true,
    });
  }

  const outputs = (query?.include ?? []).map((output) => ({
    label: output.label,
    token: `{{datasource.${node?.id ?? 'node'}.${output.key}}}`,
  }));

  return (
    <Dialog open={open} onOpenChange={(value) => !value && onClose()}>
      <DialogContent className="flex max-h-[94vh] max-w-6xl flex-col overflow-hidden p-0">
        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-h-0 overflow-y-auto p-6">
            <DialogTitle className="sr-only">MRI Housing Data Source</DialogTitle>
            <DialogDescription className="sr-only">Describe the housing information this Procedure needs.</DialogDescription>
            <NodeModalHeader
              logoKey="MRI Housing"
              title="MRI Housing"
              badge="Data source"
              description="Describe the housing information this Procedure needs. Autonomy will create and validate the system query."
              className="-mx-6 -mt-6 mb-2"
            />

            <div className="mt-6 space-y-5">
              <div>
                <Label>Node label</Label>
                <Input className="mt-1.5" value={label} onChange={(event) => setLabel(event.target.value)} />
              </div>

              {view === 'request' && (
                <>
                  <section>
                    <Label>Housing context</Label>
                    <p className="mt-1 text-xs text-muted-foreground">Choose the area of MRI Housing that best matches the information you need.</p>
                    <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
                      {MRI_QUERY_CONTEXTS.map((item) => {
                        const Icon = CONTEXT_ICONS[item.id] ?? Database;
                        const selected = context === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => { setContext(item.id); setCompileError(''); }}
                            className={cn(
                              'flex flex-col items-start gap-2 rounded-ds-12 border-2 p-4 text-left transition-all',
                              selected
                                ? 'border-mt-accent bg-mt-accent/[0.06] shadow-sm'
                                : 'border-border/40 bg-white hover:border-mt-accent/30',
                            )}
                          >
                            <div className={cn(
                              'flex h-10 w-10 items-center justify-center rounded-ds-12',
                              selected ? 'bg-mt-accent/10 text-mt-accent' : 'bg-muted/50 text-muted-foreground',
                            )}>
                              <Icon className="h-5 w-5" />
                            </div>
                            <div>
                              <p className={cn('text-sm font-bold', selected ? 'text-mt-accent' : 'text-foreground')}>{item.label}</p>
                              <p className="mt-0.5 text-[10px] leading-snug text-muted-foreground">{item.description}</p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  <section className="rounded-ds-16 border border-border/70 bg-white p-4 shadow-sm">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-mt-accent" />
                      <Label>What information do you need?</Label>
                    </div>
                    <textarea
                      className="mt-3 min-h-36 w-full resize-y rounded-ds-12 border border-border bg-background p-3 text-sm leading-6 outline-none focus:border-mt-accent focus:ring-2 focus:ring-mt-accent/10"
                      value={request}
                      onChange={(event) => setRequest(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' && !event.shiftKey) {
                          event.preventDefault();
                          void generateQuery();
                        }
                      }}
                      placeholder={selectedContext.examples[0]}
                    />
                    <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex flex-wrap gap-2">
                        {selectedContext.examples.slice(0, 2).map((example) => (
                          <button key={example} type="button" onClick={() => setRequest(example)} className="rounded-full border border-border bg-muted/30 px-3 py-1.5 text-left text-xs text-muted-foreground hover:border-mt-accent/30 hover:text-foreground">{example}</button>
                        ))}
                      </div>
                      <select className="h-9 min-w-52 rounded-ds-8 border border-border bg-background px-2 text-xs" value="" onChange={(event) => insertVariable(event.target.value)}>
                        <option value="">Insert information from an earlier step…</option>
                        {Object.entries(variableGroups).map(([group, options]) => (
                          <optgroup key={group} label={group}>
                            {options.map((option) => <option key={option.token} value={option.token}>{option.label}</option>)}
                          </optgroup>
                        ))}
                      </select>
                    </div>
                  </section>

                  {compileError && <div className="rounded-ds-12 border border-red-200 bg-red-50 p-4 text-sm text-red-800"><AlertTriangle className="mr-2 inline h-4 w-4" />{compileError}</div>}

                  <div className="flex justify-end">
                    <Button onClick={() => void generateQuery()} disabled={!request.trim() || compiling}>
                      {compiling ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                      Generate query
                    </Button>
                  </div>
                </>
              )}

              {view === 'query' && query && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />Query generated
                      <Badge variant="outline">{selectedContext.label}</Badge>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => setView('request')}><Pencil className="mr-2 h-4 w-4" />Edit request</Button>
                  </div>

                  <div className="grid grid-cols-2 rounded-full bg-violet-50 p-1">
                    <button type="button" onClick={() => setTab('query')} className={cn('rounded-full px-4 py-2 text-sm font-medium', tab === 'query' ? 'bg-white text-foreground shadow-sm' : 'text-violet-800')}>Query</button>
                    <button type="button" onClick={() => setTab('preview')} className={cn('rounded-full px-4 py-2 text-sm font-medium', tab === 'preview' ? 'bg-white text-foreground shadow-sm' : 'text-violet-800')}>Data preview</button>
                  </div>

                  {tab === 'query' && (
                    <div className="space-y-5">
                      <section className="rounded-ds-16 border border-border/70 bg-white p-5">
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Find</span>
                          <Badge className="bg-mt-accent text-white">{query.primaryObjectLabel}</Badge>
                          <span className="text-xs text-muted-foreground">Maximum {query.limit} results</span>
                        </div>
                        <div className="mt-4 space-y-3">
                          {query.filters.map((filter, index) => (
                            <div key={filter.id} className="grid gap-2 rounded-ds-12 bg-violet-50/70 p-3 md:grid-cols-[72px_1fr_180px_1fr_36px] md:items-center">
                              <span className="text-xs font-semibold uppercase tracking-wider text-violet-900">{index === 0 ? 'Where' : 'And'}</span>
                              <Input value={filter.fieldLabel} onChange={(event) => updateFilter(filter.id, { fieldLabel: event.target.value })} />
                              <select className="h-10 rounded-ds-8 border border-border bg-white px-2 text-sm" value={filter.operator} onChange={(event) => updateFilter(filter.id, { operator: event.target.value as MriQueryOperator })}>
                                {Object.entries(MRI_OPERATOR_LABELS).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
                              </select>
                              <Input value={valueForEditor(filter)} onChange={(event) => updateFilter(filter.id, { value: parseEditorValue(filter, event.target.value), valueLabel: undefined })} />
                              <button type="button" className="flex h-9 w-9 items-center justify-center rounded-ds-8 text-muted-foreground hover:bg-white hover:text-red-600" onClick={() => removeFilter(filter.id)} aria-label="Remove rule"><X className="h-4 w-4" /></button>
                            </div>
                          ))}
                          <Button variant="ghost" size="sm" onClick={addFilter}><Plus className="mr-2 h-4 w-4" />Add rule</Button>
                        </div>
                      </section>

                      <section className="rounded-ds-16 border border-border/70 bg-white p-5">
                        <div className="flex flex-wrap items-center justify-between gap-4">
                          <div>
                            <p className="text-sm font-semibold text-foreground">How Autonomy will retrieve this</p>
                            <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">{query.explanation}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Label className="text-xs">Max results</Label>
                            <Input className="w-24" type="number" min={1} max={200} value={query.limit} onChange={(event) => { setQuery({ ...query, limit: Math.max(1, Math.min(200, Number(event.target.value) || 1)) }); setPreview(null); }} />
                          </div>
                        </div>
                        {query.warnings.length > 0 && <div className="mt-4 rounded-ds-10 border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">{query.warnings.join(' ')}</div>}
                      </section>
                    </div>
                  )}

                  {tab === 'preview' && (
                    <div className="space-y-4">
                      {unresolved.length > 0 && (
                        <section className="rounded-ds-12 border border-violet-200 bg-violet-50 p-4">
                          <p className="text-sm font-semibold text-violet-950">Add sample values for preview only</p>
                          <p className="mt-1 text-xs leading-5 text-violet-800">These values are not saved in the Procedure. Live runs will use information from earlier nodes.</p>
                          <div className="mt-3 grid gap-3 sm:grid-cols-2">
                            {unresolved.map((token) => (
                              <div key={token}><Label className="font-mono text-[11px]">{token}</Label><Input className="mt-1 bg-white" value={sampleValues[token] ?? ''} onChange={(event) => setSampleValues((current) => ({ ...current, [token]: event.target.value }))} placeholder="Preview value" /></div>
                            ))}
                          </div>
                        </section>
                      )}

                      {previewing && (
                        <div className="flex items-center gap-2 rounded-ds-12 border border-border/60 bg-white p-4 text-sm text-muted-foreground">
                          <Loader2 className="h-4 w-4 animate-spin" />Retrieving live MRI Housing data…
                        </div>
                      )}

                      {missingSampleValues && !previewing && (
                        <p className="text-xs text-muted-foreground">Add the sample values above to retrieve a preview.</p>
                      )}

                      {(preview || previewError) && !previewing && (
                        <div className="flex justify-end">
                          <Button variant="ghost" size="sm" onClick={() => void runPreview()} disabled={missingSampleValues}>
                            <Eye className="mr-2 h-4 w-4" />Refresh preview
                          </Button>
                        </div>
                      )}


                      {previewError && <div className="rounded-ds-12 border border-red-200 bg-red-50 p-4 text-sm text-red-800"><AlertTriangle className="mr-2 inline h-4 w-4" />{previewError}</div>}

                      {preview && (
                        <section className="overflow-hidden rounded-ds-16 border border-border/70 bg-white">
                          <div className="flex items-center justify-between border-b border-border/60 px-4 py-3"><p className="text-sm text-muted-foreground">Showing {preview.rows.length} of {preview.totalCount ?? preview.resultCount} results</p><Badge variant="outline" className={preview.status === 'passed' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-amber-200 bg-amber-50 text-amber-900'}>{preview.status === 'passed' ? 'Live preview' : 'Partial preview'}</Badge></div>
                          {preview.rows.length === 0 ? <div className="p-8 text-center text-sm text-muted-foreground">No records matched this query.</div> : <div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="bg-muted/40"><tr>{preview.columns.map((column) => <th key={column.key} className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{column.label}</th>)}</tr></thead><tbody>{preview.rows.map((row, index) => <tr key={index} className="border-t border-border/50">{preview.columns.map((column) => <td key={column.key} className="max-w-64 truncate px-4 py-3 text-foreground">{String(row[column.key] ?? '—')}</td>)}</tr>)}</tbody></table></div>}
                          {(preview.message || preview.warnings?.length) && <div className="border-t border-border/60 bg-muted/20 px-4 py-3 text-xs text-muted-foreground">{preview.message} {(preview.warnings ?? []).join(' ')}</div>}
                        </section>
                      )}
                    </div>
                  )}

                  <section className="rounded-ds-16 border border-border/70 bg-white p-5">
                    <div className="flex items-center gap-2"><Database className="h-4 w-4 text-mt-accent" /><p className="text-sm font-semibold text-foreground">Output data</p></div>
                    <p className="mt-1 text-xs text-muted-foreground">These outputs become available to subsequent nodes.</p>
                    <div className="mt-3 flex flex-wrap gap-2">{query.include.map((output) => <Badge key={output.key} variant="outline">{output.label}</Badge>)}</div>
                  </section>
                </>
              )}
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-border/60 pt-4">
              <Button variant="ghost" onClick={onClose}>Cancel</Button>
              <Button onClick={save} disabled={!query}>Save data source</Button>
            </div>
          </div>

          <NodeModalSidebar
            groupedVars={variableGroups}
            emptyHint="Connect an upstream trigger or data node to make contextual information available."
            outputs={outputs}
            footerHint="Autonomy compiles the plain-language request into governed MRI capabilities. Canonical outputs are available after the node is saved."
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
