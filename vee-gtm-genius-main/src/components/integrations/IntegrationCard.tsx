import React from 'react';
import { Button } from '@/components/ui/button';

function PageInfoIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" width="14" height="14">
      <path fill="currentColor" d="M17.75 20.5c-1.05 0-1.9375-.3625-2.6625-1.0875C14.3625 18.6875 14 17.8 14 16.75s.3625-1.9375 1.0875-2.6625C15.8125 13.3625 16.7 13 17.75 13s1.9375.3625 2.6625 1.0875C21.1375 14.8125 21.5 15.7 21.5 16.75s-.3625 1.9375-1.0875 2.6625C19.6875 20.1375 18.8 20.5 17.75 20.5Zm0-1.5c.63335 0 1.16665-.21665 1.6-.65.43335-.43335.65-.96665.65-1.6 0-.63335-.21665-1.16665-.65-1.6-.43335-.43335-.96665-.65-1.6-.65-.63335 0-1.16665.21665-1.6.65-.43335.43335-.65.96665-.65 1.6 0 .63335.21665 1.16665.65 1.6.43335.43335.96665.65 1.6.65ZM3 17.5v-1.5h9v1.5H3Zm3.25-6.5c-1.05 0-1.9375-.3625-2.6625-1.0875C2.8625 9.1875 2.5 8.3 2.5 7.25s.3625-1.9375 1.0875-2.6625C4.3125 3.8625 5.2 3.5 6.25 3.5s1.9375.3625 2.6625 1.0875C9.6375 5.3125 10 6.2 10 7.25s-.3625 1.9375-1.0875 2.6625C8.1875 10.6375 7.3 11 6.25 11Zm0-1.5c.63335 0 1.16665-.21665 1.6-.65.43335-.43335.65-.96665.65-1.6 0-.63335-.21665-1.16665-.65-1.6-.43335-.43335-.96665-.65-1.6-.65-.63335 0-1.16665.216665-1.6.65-.433335.43335-.65.96665-.65 1.6 0 .63335.216665 1.16665.65 1.6.43335.43335.96665.65 1.6.65ZM12 8V6.5h9V8H12Z" strokeWidth="0.5"/>
    </svg>
  );
}

interface IntegrationCardProps {
  name: string;
  description: string;
  logo: string;
  isConnected?: boolean;
  isComingSoon?: boolean;
  onClick: () => void;
}

export function IntegrationCard({
  name,
  description,
  logo,
  isConnected = false,
  isComingSoon = false,
  onClick,
}: IntegrationCardProps) {
  return (
    <div
      className={`vee-glass-node flex flex-col gap-3 p-4 transition-all duration-200 ${
        isComingSoon ? '' : 'cursor-pointer hover:-translate-y-0.5 group'
      }`}
      onClick={isComingSoon ? undefined : onClick}
    >
      {/* Header row */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 shrink-0 rounded-ds-8 flex items-center justify-center bg-white/30 backdrop-blur-sm border border-white/40">
            <img
              src={logo}
              alt={name}
              className="h-5 w-5 object-contain"
              onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
            />
          </div>
          <h3 className={`font-semibold text-base text-foreground transition-colors truncate ${
            !isComingSoon ? 'group-hover:text-primary' : ''
          }`}>
            {name}
          </h3>
        </div>
        {isConnected && (
          <div className="h-2 w-2 rounded-full bg-[#52c49d] shrink-0 ml-2" />
        )}
      </div>

      {/* Description */}
      <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2 flex-1">
        {description}
      </p>

      {/* Action */}
      <div className="flex justify-end mt-auto">
        {isComingSoon ? (
          <span className="vee-glass-badge inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider text-foreground/50">
            Coming Soon
          </span>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-3 text-xs gap-1.5 text-muted-foreground hover:text-foreground"
            onClick={(e) => { e.stopPropagation(); onClick(); }}
          >
            <PageInfoIcon />
            Detail
          </Button>
        )}
      </div>
    </div>
  );
}
