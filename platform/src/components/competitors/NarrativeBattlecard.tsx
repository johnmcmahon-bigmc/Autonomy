import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Target, AlertTriangle, MessageSquare, Award } from "@/components/icons/ds";
import { VeeShield, VeeTrendingUp } from '@/components/icons/VeeIcons';

interface NarrativeBattlecardProps {
  competitorName: string;
  battlecard: {
    narrative?: {
      elevator?: string;
      where_we_win?: string[];
      where_they_win?: string[];
      landmine_questions?: string[];
      objection_handlers?: Array<{ objection: string; rebuttal: string }>;
      trap_frames?: string[];
      talk_tracks?: Array<{ persona: string; script: string }>;
      proof_points?: Array<{ type: string; detail: string; source_url?: string }>;
    };
    feature_map?: Array<{ capability: string; them: string; us: string; delta_note?: string }>;
  };
}

export function NarrativeBattlecard({ competitorName, battlecard }: NarrativeBattlecardProps) {
  const narrative = battlecard.narrative || {};

  return (
    <div className="space-y-6">
      {/* Elevator Pitch */}
      {narrative.elevator && (
        <Card className="p-6 bg-card/50 backdrop-blur border-border">
          <div className="flex items-start gap-3">
            <Target className="h-5 w-5 text-primary mt-1" />
            <div>
              <h3 className="font-semibold text-lg mb-2">Elevator Pitch</h3>
              <p className="text-muted-foreground">{narrative.elevator}</p>
            </div>
          </div>
        </Card>
      )}

      {/* Where We Win / Where They Win */}
      <div className="grid md:grid-cols-2 gap-4">
        {narrative.where_we_win && narrative.where_we_win.length > 0 && (
          <Card className="p-6 bg-card/50 backdrop-blur border-border">
            <div className="flex items-start gap-3">
              <VeeTrendingUp className="h-5 w-5 text-success mt-1" />
              <div className="flex-1">
                <h3 className="font-semibold mb-3">Where We Win</h3>
                <ul className="space-y-2">
                  {narrative.where_we_win.map((point, idx) => (
                    <li key={idx} className="text-sm text-muted-foreground flex items-start gap-2">
                      <span className="text-success">•</span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </Card>
        )}

        {narrative.where_they_win && narrative.where_they_win.length > 0 && (
          <Card className="p-6 bg-card/50 backdrop-blur border-border">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-warning mt-1" />
              <div className="flex-1">
                <h3 className="font-semibold mb-3">Where They Win</h3>
                <ul className="space-y-2">
                  {narrative.where_they_win.map((point, idx) => (
                    <li key={idx} className="text-sm text-muted-foreground flex items-start gap-2">
                      <span className="text-warning">•</span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </Card>
        )}
      </div>

      {/* Landmine Questions */}
      {narrative.landmine_questions && narrative.landmine_questions.length > 0 && (
        <Card className="p-6 bg-card/50 backdrop-blur border-border">
          <div className="flex items-start gap-3">
            <VeeShield className="h-5 w-5 text-destructive mt-1" />
            <div className="flex-1">
              <h3 className="font-semibold mb-3">Landmine Questions</h3>
              <div className="space-y-2">
                {narrative.landmine_questions.map((q, idx) => (
                  <div key={idx} className="p-3 bg-destructive/10 rounded-ds-8 border border-destructive/20">
                    <p className="text-sm text-foreground">{q}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Objection Handlers */}
      {narrative.objection_handlers && narrative.objection_handlers.length > 0 && (
        <Card className="p-6 bg-card/50 backdrop-blur border-border">
          <div className="flex items-start gap-3">
            <MessageSquare className="h-5 w-5 text-primary mt-1" />
            <div className="flex-1">
              <h3 className="font-semibold mb-4">Objection Handlers</h3>
              <div className="space-y-4">
                {narrative.objection_handlers.map((handler, idx) => (
                  <div key={idx} className="space-y-2">
                    <div className="p-3 bg-muted/50 rounded-ds-8">
                      <p className="text-sm font-medium text-foreground">{handler.objection}</p>
                    </div>
                    <div className="p-3 bg-primary/10 rounded-ds-8 border border-primary/20">
                      <p className="text-sm text-muted-foreground">{handler.rebuttal}</p>
                    </div>
                    {idx < narrative.objection_handlers.length - 1 && <Separator />}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Trap Frames */}
      {narrative.trap_frames && narrative.trap_frames.length > 0 && (
        <Card className="p-6 bg-card/50 backdrop-blur border-border">
          <h3 className="font-semibold mb-3">Trap Frames</h3>
          <div className="space-y-2">
            {narrative.trap_frames.map((frame, idx) => (
              <div key={idx} className="p-3 bg-accent/50 rounded-ds-8 border border-accent">
                <p className="text-sm text-foreground">{frame}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Talk Tracks */}
      {narrative.talk_tracks && narrative.talk_tracks.length > 0 && (
        <Card className="p-6 bg-card/50 backdrop-blur border-border">
          <h3 className="font-semibold mb-4">Talk Tracks by Persona</h3>
          <div className="space-y-4">
            {narrative.talk_tracks.map((track, idx) => (
              <div key={idx} className="space-y-2">
                <Badge variant="outline">{track.persona}</Badge>
                <div className="p-4 bg-muted/50 rounded-ds-8 border border-border">
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">{track.script}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Proof Points */}
      {narrative.proof_points && narrative.proof_points.length > 0 && (
        <Card className="p-6 bg-card/50 backdrop-blur border-border">
          <div className="flex items-start gap-3">
            <Award className="h-5 w-5 text-primary mt-1" />
            <div className="flex-1">
              <h3 className="font-semibold mb-4">Proof Points</h3>
              <div className="space-y-3">
                {narrative.proof_points.map((proof, idx) => (
                  <div key={idx} className="p-3 bg-muted/50 rounded-ds-8 border border-border">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1">
                        <Badge variant="secondary" className="mb-2 text-xs">{proof.type}</Badge>
                        <p className="text-sm text-muted-foreground">{proof.detail}</p>
                      </div>
                      {proof.source_url && (
                        <a
                          href={proof.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-primary hover:underline"
                        >
                          Source
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Feature Comparison */}
      {battlecard.feature_map && battlecard.feature_map.length > 0 && (
        <Card className="p-6 bg-card/50 backdrop-blur border-border">
          <h3 className="font-semibold mb-4">Feature Comparison</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-2 font-medium">Capability</th>
                  <th className="text-left py-2 font-medium">Them</th>
                  <th className="text-left py-2 font-medium">Us</th>
                  <th className="text-left py-2 font-medium">Note</th>
                </tr>
              </thead>
              <tbody>
                {battlecard.feature_map.map((row, idx) => (
                  <tr key={idx} className="border-b border-border/50">
                    <td className="py-3 text-muted-foreground">{row.capability}</td>
                    <td className="py-3 text-muted-foreground">{row.them}</td>
                    <td className="py-3 text-muted-foreground">{row.us}</td>
                    <td className="py-3 text-muted-foreground text-xs">{row.delta_note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
