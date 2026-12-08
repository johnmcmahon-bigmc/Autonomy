import { Card, CardContent } from '@/components/ui/card';
import { ArtefactHealthRow } from '@/components/gtm-hq/ArtefactHealthRow';
import { SectionHeading } from '@/components/gtm-hq/SectionHeading';
import type { ArtefactHealth, ArtefactKey } from '@/hooks/useGTMStrategyHealth';
import { ARTEFACT_SOURCE_MAP } from '@/components/gtm-hq/artefactSourceMap';

interface StrategyPackCompletenessProps {
  artefacts: ArtefactHealth[];
  /** Map of integration_type → display name for currently-connected sources. */
  connectedSourceNames?: Record<string, string>;
}

export function StrategyPackCompleteness({
  artefacts,
  connectedSourceNames = {},
}: StrategyPackCompletenessProps) {
  return (
    <Card className="bg-card/60 backdrop-blur-sm border-border/50">
      <CardContent className="p-4 sm:p-5">
        <SectionHeading index={1} title="GTM Strategy Pack" />
        <div className="space-y-2.5">
          {artefacts.map((a) => {
            const sourceTypes = ARTEFACT_SOURCE_MAP[a.key as ArtefactKey] ?? [];
            const connectedNames = sourceTypes
              .map((t) => connectedSourceNames[t])
              .filter((n): n is string => Boolean(n));
            return (
              <ArtefactHealthRow
                key={a.key}
                artefact={a}
                connectedSources={connectedNames}
              />
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
