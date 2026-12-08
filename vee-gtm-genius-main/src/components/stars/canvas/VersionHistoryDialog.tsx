/**
 * VersionHistoryDialog — versions list + restore for stars (agent flows) and
 * routines. Generic over `kind`. Each version row shows version, time, author,
 * changelog, autosave/manual badge, and Restore + Lock toggle actions.
 */

import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { History, Lock, Unlock, RotateCcw, Loader2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { useStarVersions, type StarVersionRow } from '@/hooks/useStarVersions';
import { useRoutines, type RoutineVersionRow } from '@/hooks/useRoutines';

export type VersionTarget =
  | { kind: 'star'; targetId: string }
  | { kind: 'routine'; targetId: string };

interface VersionHistoryDialogProps {
  target: VersionTarget | null;
  open: boolean;
  onClose: () => void;
  /**
   * Called when the user restores a version. Receives the snapshot's canvas
   * data — the parent decides how to apply it (replace canvas + push undo).
   */
  onRestore: (snapshot: { canvas_data?: unknown; routine_data?: unknown }) => void;
}

interface UnifiedVersionRow {
  id: string;
  version: number;
  changelog: string;
  is_autosave: boolean;
  is_locked: boolean;
  published_at: string;
  published_by: string | null;
  raw: StarVersionRow | RoutineVersionRow;
}

export function VersionHistoryDialog({ target, open, onClose, onRestore }: VersionHistoryDialogProps) {
  const isStar = target?.kind === 'star';
  const isRoutine = target?.kind === 'routine';

  // Star versions hook (always called, gated by enabled)
  const starHook = useStarVersions(isStar ? target.targetId : null);

  // Routine versions: separate fetch (the existing useRoutines hook only
  // exposes a single-version fetcher, not a list).
  const [routineVersions, setRoutineVersions] = useState<RoutineVersionRow[]>([]);
  const [routineLoading, setRoutineLoading] = useState(false);
  useEffect(() => {
    if (!isRoutine || !target?.targetId) return;
    setRoutineLoading(true);
    (async () => {
      const { data, error } = await (supabase as any)
        .from('routine_versions')
        .select('*')
        .eq('routine_id', target.targetId)
        .order('version', { ascending: false });
      if (!error) setRoutineVersions((data ?? []) as RoutineVersionRow[]);
      setRoutineLoading(false);
    })();
  }, [isRoutine, target?.targetId, open]);

  const rows: UnifiedVersionRow[] = isStar
    ? starHook.versions.map((v) => ({
        id: v.id,
        version: v.version,
        changelog: v.changelog,
        is_autosave: v.is_autosave,
        is_locked: v.is_locked,
        published_at: v.published_at,
        published_by: v.published_by,
        raw: v,
      }))
    : routineVersions.map((v) => ({
        id: v.id,
        version: v.version,
        changelog: v.changelog,
        is_autosave: false, // routines don't track autosave separately
        is_locked: false,
        published_at: v.published_at,
        published_by: v.published_by,
        raw: v,
      }));

  const isLoading = isStar ? starHook.isLoading : routineLoading;

  const handleRestore = (row: UnifiedVersionRow) => {
    if (isStar) {
      const v = row.raw as StarVersionRow;
      onRestore({ canvas_data: v.canvas_data });
    } else {
      const v = row.raw as RoutineVersionRow;
      onRestore({ routine_data: v.routine_data });
    }
    onClose();
  };

  const handleLock = async (row: UnifiedVersionRow) => {
    if (!isStar) return; // routine versions don't have lock yet
    starHook.lockVersion.mutate({ versionId: row.id, locked: !row.is_locked });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="h-4 w-4 text-primary" />
            Version History
          </DialogTitle>
        </DialogHeader>

        <div className="max-h-[60vh] overflow-y-auto -mx-2 px-2">
          {isLoading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
              Loading versions…
            </div>
          ) : rows.length === 0 ? (
            <div className="text-center py-12 text-sm text-muted-foreground">
              No versions yet. Versions are created automatically when you save the canvas.
            </div>
          ) : (
            <div className="space-y-2">
              {rows.map((row) => (
                <div
                  key={row.id}
                  className="flex items-start gap-3 p-3 rounded-lg border border-border/40 bg-card/30 hover:bg-card/60 transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-semibold">v{row.version}</span>
                      {row.is_autosave && (
                        <Badge variant="outline" className="text-[10px] py-0 px-1.5">Autosave</Badge>
                      )}
                      {!row.is_autosave && isStar && (
                        <Badge variant="default" className="text-[10px] py-0 px-1.5">Manual</Badge>
                      )}
                      {row.is_locked && (
                        <Badge variant="secondary" className="text-[10px] py-0 px-1.5 gap-1">
                          <Lock className="h-2.5 w-2.5" />
                          Locked
                        </Badge>
                      )}
                      <span className="text-[11px] text-muted-foreground">
                        {formatDistanceToNow(new Date(row.published_at), { addSuffix: true })}
                      </span>
                    </div>
                    {row.changelog && (
                      <p className="text-xs text-muted-foreground leading-snug truncate">
                        {row.changelog}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {isStar && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2"
                        onClick={() => handleLock(row)}
                        title={row.is_locked ? 'Unlock version' : 'Lock version'}
                      >
                        {row.is_locked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 gap-1.5 text-xs"
                      onClick={() => handleRestore(row)}
                    >
                      <RotateCcw className="h-3 w-3" />
                      Restore
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="text-[10px] text-muted-foreground border-t border-border/30 pt-2 mt-2">
          Restoring replaces the current canvas. Use Undo (⌘Z) to revert.
          Autosaves are kept for the last 50 saves; manual versions are kept indefinitely.
        </div>
      </DialogContent>
    </Dialog>
  );
}
