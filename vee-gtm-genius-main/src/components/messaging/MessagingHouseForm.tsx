import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { X, Plus, Trash2 } from '@/components/icons/ds';
import type { MessagingHouseData } from '@/hooks/useMessagingHouse';

export type MessagingHouseFormData = Pick<
  MessagingHouseData,
  'propositions' | 'value_pillars' | 'competitive_positioning' | 'channel_adaptations'
>;

interface MessagingHouseFormProps {
  initial?: MessagingHouseData | null;
  saving?: boolean;
  onSave: (data: MessagingHouseFormData) => Promise<void> | void;
  onCancel: () => void;
}

const EMPTY: MessagingHouseFormData = {
  propositions: { short: '', medium: '', long: '' },
  value_pillars: [],
  competitive_positioning: [],
  channel_adaptations: [],
};

const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `tmp-${Math.random().toString(36).slice(2)}`;

export function MessagingHouseForm({ initial, saving, onSave, onCancel }: MessagingHouseFormProps) {
  const [data, setData] = useState<MessagingHouseFormData>(EMPTY);
  const [tagDrafts, setTagDrafts] = useState<Record<string, string>>({});
  const [bulletDrafts, setBulletDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    if (initial) {
      setData({
        propositions: {
          short: initial.propositions?.short ?? '',
          medium: initial.propositions?.medium ?? '',
          long: initial.propositions?.long ?? '',
        },
        value_pillars: (initial.value_pillars ?? []).map((p) => ({
          id: p.id ?? newId(),
          name: p.name ?? '',
          summary: p.summary ?? '',
          tags: p.tags ?? [],
        })),
        competitive_positioning: (initial.competitive_positioning ?? []).map((c) => ({
          id: c.id ?? newId(),
          vs_segment: c.vs_segment ?? '',
          lead: c.lead ?? '',
          bullets: c.bullets ?? [],
        })),
        channel_adaptations: (initial.channel_adaptations ?? []).map((c) => ({
          id: c.id ?? newId(),
          channel: c.channel ?? '',
          copy: c.copy ?? '',
        })),
      });
    } else {
      setData(EMPTY);
    }
    setTagDrafts({});
    setBulletDrafts({});
  }, [initial]);

  const updateProposition = (key: keyof MessagingHouseFormData['propositions'], value: string) => {
    setData((prev) => ({
      ...prev,
      propositions: { ...prev.propositions, [key]: value },
    }));
  };

  // Value pillars ----------------------------------------------------
  const addPillar = () => {
    setData((prev) => ({
      ...prev,
      value_pillars: [...prev.value_pillars, { id: newId(), name: '', summary: '', tags: [] }],
    }));
  };
  const updatePillar = (id: string, field: 'name' | 'summary', value: string) => {
    setData((prev) => ({
      ...prev,
      value_pillars: prev.value_pillars.map((p) => (p.id === id ? { ...p, [field]: value } : p)),
    }));
  };
  const removePillar = (id: string) => {
    setData((prev) => ({
      ...prev,
      value_pillars: prev.value_pillars.filter((p) => p.id !== id),
    }));
  };
  const addPillarTag = (pillarId: string) => {
    const tag = (tagDrafts[pillarId] ?? '').trim();
    if (!tag) return;
    setData((prev) => ({
      ...prev,
      value_pillars: prev.value_pillars.map((p) =>
        p.id === pillarId ? { ...p, tags: [...p.tags, tag] } : p,
      ),
    }));
    setTagDrafts((prev) => ({ ...prev, [pillarId]: '' }));
  };
  const removePillarTag = (pillarId: string, idx: number) => {
    setData((prev) => ({
      ...prev,
      value_pillars: prev.value_pillars.map((p) =>
        p.id === pillarId ? { ...p, tags: p.tags.filter((_, i) => i !== idx) } : p,
      ),
    }));
  };

  // Competitive positioning -----------------------------------------
  const addComp = () => {
    setData((prev) => ({
      ...prev,
      competitive_positioning: [
        ...prev.competitive_positioning,
        { id: newId(), vs_segment: '', lead: '', bullets: [] },
      ],
    }));
  };
  const updateComp = (id: string, field: 'vs_segment' | 'lead', value: string) => {
    setData((prev) => ({
      ...prev,
      competitive_positioning: prev.competitive_positioning.map((c) =>
        c.id === id ? { ...c, [field]: value } : c,
      ),
    }));
  };
  const removeComp = (id: string) => {
    setData((prev) => ({
      ...prev,
      competitive_positioning: prev.competitive_positioning.filter((c) => c.id !== id),
    }));
  };
  const addCompBullet = (compId: string) => {
    const bullet = (bulletDrafts[compId] ?? '').trim();
    if (!bullet) return;
    setData((prev) => ({
      ...prev,
      competitive_positioning: prev.competitive_positioning.map((c) =>
        c.id === compId ? { ...c, bullets: [...c.bullets, bullet] } : c,
      ),
    }));
    setBulletDrafts((prev) => ({ ...prev, [compId]: '' }));
  };
  const removeCompBullet = (compId: string, idx: number) => {
    setData((prev) => ({
      ...prev,
      competitive_positioning: prev.competitive_positioning.map((c) =>
        c.id === compId ? { ...c, bullets: c.bullets.filter((_, i) => i !== idx) } : c,
      ),
    }));
  };

  // Channel adaptations ---------------------------------------------
  const addChannel = () => {
    setData((prev) => ({
      ...prev,
      channel_adaptations: [
        ...prev.channel_adaptations,
        { id: newId(), channel: '', copy: '' },
      ],
    }));
  };
  const updateChannel = (id: string, field: 'channel' | 'copy', value: string) => {
    setData((prev) => ({
      ...prev,
      channel_adaptations: prev.channel_adaptations.map((c) =>
        c.id === id ? { ...c, [field]: value } : c,
      ),
    }));
  };
  const removeChannel = (id: string) => {
    setData((prev) => ({
      ...prev,
      channel_adaptations: prev.channel_adaptations.filter((c) => c.id !== id),
    }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    await onSave(data);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <section className="space-y-3">
        <h3 className="font-semibold">Propositions</h3>
        <div className="space-y-3">
          <div>
            <Label htmlFor="prop-short">Short (≤30 words)</Label>
            <Textarea
              id="prop-short"
              value={data.propositions.short}
              onChange={(e) => updateProposition('short', e.target.value)}
              rows={2}
              placeholder="Elevator pitch — one punchy sentence."
            />
          </div>
          <div>
            <Label htmlFor="prop-medium">Medium (≤90 words)</Label>
            <Textarea
              id="prop-medium"
              value={data.propositions.medium}
              onChange={(e) => updateProposition('medium', e.target.value)}
              rows={3}
              placeholder="Sales-call length — problem + approach."
            />
          </div>
          <div>
            <Label htmlFor="prop-long">Long (≤180 words)</Label>
            <Textarea
              id="prop-long"
              value={data.propositions.long}
              onChange={(e) => updateProposition('long', e.target.value)}
              rows={5}
              placeholder="Presentation length — full story with proof."
            />
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Value Pillars</h3>
          <Button type="button" variant="outline" size="sm" onClick={addPillar}>
            <Plus className="h-4 w-4 mr-1" /> Add Pillar
          </Button>
        </div>
        {data.value_pillars.length === 0 && (
          <p className="text-xs text-muted-foreground italic">No pillars yet.</p>
        )}
        {data.value_pillars.map((pillar) => (
          <div key={pillar.id} className="space-y-2 rounded-ds-8 border border-border/50 p-3">
            <div className="flex gap-2 items-start">
              <div className="flex-1 space-y-2">
                <Input
                  value={pillar.name}
                  onChange={(e) => updatePillar(pillar.id, 'name', e.target.value)}
                  placeholder="Pillar name (e.g., Automation)"
                />
                <Textarea
                  value={pillar.summary}
                  onChange={(e) => updatePillar(pillar.id, 'summary', e.target.value)}
                  rows={2}
                  placeholder="One-line summary"
                />
                <div className="flex gap-2">
                  <Input
                    value={tagDrafts[pillar.id] ?? ''}
                    onChange={(e) =>
                      setTagDrafts((prev) => ({ ...prev, [pillar.id]: e.target.value }))
                    }
                    placeholder="Add a tag"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addPillarTag(pillar.id);
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => addPillarTag(pillar.id)}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                <div className="flex flex-wrap gap-1">
                  {pillar.tags.map((tag, idx) => (
                    <Badge key={`${pillar.id}-${idx}`} variant="secondary" className="flex items-center gap-1">
                      {tag}
                      <X className="h-3 w-3 cursor-pointer" onClick={() => removePillarTag(pillar.id, idx)} />
                    </Badge>
                  ))}
                </div>
              </div>
              <Button type="button" variant="ghost" size="sm" onClick={() => removePillar(pillar.id)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Competitive Positioning</h3>
          <Button type="button" variant="outline" size="sm" onClick={addComp}>
            <Plus className="h-4 w-4 mr-1" /> Add Comparison
          </Button>
        </div>
        {data.competitive_positioning.length === 0 && (
          <p className="text-xs text-muted-foreground italic">No competitive positioning yet.</p>
        )}
        {data.competitive_positioning.map((comp) => (
          <div key={comp.id} className="space-y-2 rounded-ds-8 border border-border/50 p-3">
            <div className="flex gap-2 items-start">
              <div className="flex-1 space-y-2">
                <Input
                  value={comp.vs_segment}
                  onChange={(e) => updateComp(comp.id, 'vs_segment', e.target.value)}
                  placeholder="vs whom (e.g., Traditional CRMs)"
                />
                <Textarea
                  value={comp.lead}
                  onChange={(e) => updateComp(comp.id, 'lead', e.target.value)}
                  rows={2}
                  placeholder="Lead sentence — what's wrong with the alternative."
                />
                <div className="flex gap-2">
                  <Input
                    value={bulletDrafts[comp.id] ?? ''}
                    onChange={(e) =>
                      setBulletDrafts((prev) => ({ ...prev, [comp.id]: e.target.value }))
                    }
                    placeholder="Add a differentiator bullet"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCompBullet(comp.id);
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => addCompBullet(comp.id)}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                <div className="flex flex-wrap gap-1">
                  {comp.bullets.map((bullet, idx) => (
                    <Badge key={`${comp.id}-${idx}`} variant="outline" className="flex items-center gap-1">
                      {bullet}
                      <X className="h-3 w-3 cursor-pointer" onClick={() => removeCompBullet(comp.id, idx)} />
                    </Badge>
                  ))}
                </div>
              </div>
              <Button type="button" variant="ghost" size="sm" onClick={() => removeComp(comp.id)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Channel Adaptations</h3>
          <Button type="button" variant="outline" size="sm" onClick={addChannel}>
            <Plus className="h-4 w-4 mr-1" /> Add Channel
          </Button>
        </div>
        {data.channel_adaptations.length === 0 && (
          <p className="text-xs text-muted-foreground italic">No channel adaptations yet.</p>
        )}
        {data.channel_adaptations.map((channel) => (
          <div key={channel.id} className="space-y-2 rounded-ds-8 border border-border/50 p-3">
            <div className="flex gap-2 items-start">
              <div className="flex-1 space-y-2">
                <Input
                  value={channel.channel}
                  onChange={(e) => updateChannel(channel.id, 'channel', e.target.value)}
                  placeholder="Channel name (e.g., Email)"
                />
                <Textarea
                  value={channel.copy}
                  onChange={(e) => updateChannel(channel.id, 'copy', e.target.value)}
                  rows={3}
                  placeholder="Copy adapted for this channel"
                />
              </div>
              <Button type="button" variant="ghost" size="sm" onClick={() => removeChannel(channel.id)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
      </section>

      <div className="flex justify-end gap-2 pt-4">
        <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </Button>
      </div>
    </form>
  );
}
