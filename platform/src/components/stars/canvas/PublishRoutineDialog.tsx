/**
 * PublishRoutineDialog — dialog for publishing a routine to the shared library.
 *
 * Supports both initial publish and version updates. When updating an existing
 * routine, prompts for a changelog entry.
 */

import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Upload, X } from "@/components/icons/ds";
import { VeeLayers } from '@/components/icons/VeeIcons';
import { useRoutines, type PublishRoutineInput } from '@/hooks/useRoutines';
import { useToast } from '@/hooks/use-toast';
import type { RoutineData } from './routineUtils';

// ── Category options ────────────────────────────────────────────────────────

const ROUTINE_CATEGORIES = [
  'general',
  'data-processing',
  'ai-pipeline',
  'notification',
  'integration',
  'reporting',
  'approval-flow',
];

const VISIBILITY_OPTIONS: { value: 'private' | 'team' | 'public'; label: string; description: string }[] = [
  { value: 'private', label: 'Private', description: 'Only you can see this routine' },
  { value: 'team', label: 'Team', description: 'All team members in your organisation' },
  { value: 'public', label: 'Public', description: 'Visible to all Vee users' },
];

// ── Component ───────────────────────────────────────────────────────────────

interface PublishRoutineDialogProps {
  open: boolean;
  onClose: () => void;
  routineData: RoutineData;
  /** If set, we're updating an existing routine */
  existingRoutineId?: string;
  existingVersion?: number;
}

export function PublishRoutineDialog({
  open,
  onClose,
  routineData,
  existingRoutineId,
  existingVersion,
}: PublishRoutineDialogProps) {
  const { publishRoutine } = useRoutines();
  const { toast } = useToast();

  const isUpdate = !!existingRoutineId;

  const [name, setName] = useState(routineData.label || '');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('general');
  const [visibility, setVisibility] = useState<'private' | 'team' | 'public'>('team');
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [changelog, setChangelog] = useState('');

  // Reset form when dialog opens
  useEffect(() => {
    if (open) {
      setName(routineData.label || '');
      setDescription('');
      setCategory('general');
      setVisibility('team');
      setTags([]);
      setTagInput('');
      setChangelog('');
    }
  }, [open, routineData.label]);

  const handleAddTag = () => {
    const trimmed = tagInput.trim().toLowerCase();
    if (trimmed && !tags.includes(trimmed)) {
      setTags(prev => [...prev, trimmed]);
    }
    setTagInput('');
  };

  const handleRemoveTag = (tag: string) => {
    setTags(prev => prev.filter(t => t !== tag));
  };

  const handlePublish = async () => {
    if (!name.trim()) {
      toast({ title: 'Name required', variant: 'destructive' });
      return;
    }

    const input: PublishRoutineInput = {
      name: name.trim(),
      description: description.trim(),
      category,
      tags,
      visibility,
      routineData: {
        routineNodes: routineData.routineNodes,
        routineEdges: routineData.routineEdges,
        inputPorts: routineData.inputPorts,
        outputPorts: routineData.outputPorts,
        nodeCount: routineData.nodeCount,
      },
      existingRoutineId,
      changelog: changelog.trim() || undefined,
    };

    try {
      await publishRoutine.mutateAsync(input);
      toast({
        title: isUpdate ? `Published v${(existingVersion ?? 0) + 1}` : 'Routine published',
        description: `"${name}" is now available in the Routine Library.`,
      });
      onClose();
    } catch (err: any) {
      toast({ title: 'Publish failed', description: err.message, variant: 'destructive' });
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <VeeLayers className="h-4 w-4 text-[#594CE8]" />
            {isUpdate ? 'Publish New Version' : 'Publish Routine to Library'}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          {/* Name */}
          <div>
            <label className="text-xs font-medium text-muted-foreground">Name</label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Data Enrichment Pipeline"
              className="mt-1"
              autoFocus
            />
          </div>

          {/* Description */}
          <div>
            <label className="text-xs font-medium text-muted-foreground">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What does this routine do?"
              className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 min-h-[72px] resize-none"
            />
          </div>

          {/* Category */}
          <div>
            <label className="text-xs font-medium text-muted-foreground">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              {ROUTINE_CATEGORIES.map(cat => (
                <option key={cat} value={cat}>
                  {cat.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}
                </option>
              ))}
            </select>
          </div>

          {/* Tags */}
          <div>
            <label className="text-xs font-medium text-muted-foreground">Tags</label>
            <div className="mt-1 flex items-center gap-2">
              <Input
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddTag(); } }}
                placeholder="Add tag..."
                className="flex-1"
              />
              <Button type="button" variant="outline" size="sm" onClick={handleAddTag}>
                Add
              </Button>
            </div>
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {tags.map(tag => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-full bg-[#594CE8]/10 text-[#594CE8] px-2.5 py-0.5 text-xs font-medium"
                  >
                    {tag}
                    <button onClick={() => handleRemoveTag(tag)} className="hover:text-[#c9201d] transition-colors">
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Visibility */}
          <div>
            <label className="text-xs font-medium text-muted-foreground">Visibility</label>
            <div className="mt-1.5 space-y-1.5">
              {VISIBILITY_OPTIONS.map(opt => (
                <label
                  key={opt.value}
                  className={`flex items-start gap-2.5 rounded-ds-8 border px-3 py-2 cursor-pointer transition-colors ${
                    visibility === opt.value
                      ? 'border-[#594CE8]/40 bg-[#594CE8]/5'
                      : 'border-border hover:border-border/80'
                  }`}
                >
                  <input
                    type="radio"
                    name="visibility"
                    value={opt.value}
                    checked={visibility === opt.value}
                    onChange={() => setVisibility(opt.value)}
                    className="mt-0.5 accent-[#594CE8]"
                  />
                  <div>
                    <p className="text-xs font-medium">{opt.label}</p>
                    <p className="text-[10px] text-muted-foreground">{opt.description}</p>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Changelog (only for updates) */}
          {isUpdate && (
            <div>
              <label className="text-xs font-medium text-muted-foreground">
                Changelog <span className="text-muted-foreground/50">(optional)</span>
              </label>
              <textarea
                value={changelog}
                onChange={(e) => setChangelog(e.target.value)}
                placeholder="What changed in this version?"
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 min-h-[56px] resize-none"
              />
            </div>
          )}

          {/* Info */}
          <div className="flex items-center gap-2 rounded-ds-8 bg-muted/50 px-3 py-2">
            <VeeLayers className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            <p className="text-[10px] text-muted-foreground">
              {routineData.nodeCount} node{routineData.nodeCount !== 1 ? 's' : ''} &middot;{' '}
              {routineData.inputPorts.length} input{routineData.inputPorts.length !== 1 ? 's' : ''} &middot;{' '}
              {routineData.outputPorts.length} output{routineData.outputPorts.length !== 1 ? 's' : ''}
            </p>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              onClick={handlePublish}
              disabled={publishRoutine.isPending || !name.trim()}
              className="gap-1.5 bg-[#594CE8] hover:bg-[#594CE8] text-corp-violet-white"
            >
              <Upload className="h-3.5 w-3.5" />
              {publishRoutine.isPending ? 'Publishing...' : isUpdate ? 'Publish Update' : 'Publish'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
