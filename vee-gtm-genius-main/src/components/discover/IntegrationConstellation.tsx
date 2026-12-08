import { integrationIcons } from '@/lib/integrationIcons';

/** Internal / AI brands to exclude from the constellation display */
const EXCLUDED_FROM_CONSTELLATION = new Set([
  'Vee', 'OpenAI', 'Claude', 'Anthropic', 'Gemini', 'ElevenLabs',
]);

interface IntegrationConstellationProps {
  integrations: string[];
  className?: string;
}

/**
 * Renders a horizontal constellation of integration logos connected by
 * dashed lines. Only shows real external integrations (no Vee / AI brands).
 * Shows however many real integrations exist (1-4), no padding.
 */
export function IntegrationConstellation({ integrations, className = '' }: IntegrationConstellationProps) {
  // Filter to external integrations with known icons only
  const nodes = integrations
    .filter(name => !EXCLUDED_FROM_CONSTELLATION.has(name) && integrationIcons[name])
    .slice(0, 4);

  if (nodes.length === 0) return null;

  return (
    <div className={`flex items-center justify-center gap-0 ${className}`}>
      {nodes.map((name, i) => {
        const iconUrl = integrationIcons[name];
        return (
          <div key={`${name}-${i}`} className="flex items-center">
            {/* Node circle */}
            <div className="w-10 h-10 rounded-ds-12 bg-white/[0.08] backdrop-blur-sm border border-white/[0.12] flex items-center justify-center">
              {iconUrl ? (
                <img
                  src={iconUrl}
                  alt={name}
                  className="w-5 h-5 object-contain"
                  onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                />
              ) : (
                <div className="w-5 h-5 rounded-full bg-white/20" />
              )}
            </div>
            {/* Connecting line (not after last node) */}
            {i < nodes.length - 1 && (
              <div className="w-6 h-px border-t border-dashed border-white/20 mx-1" />
            )}
          </div>
        );
      })}
    </div>
  );
}
