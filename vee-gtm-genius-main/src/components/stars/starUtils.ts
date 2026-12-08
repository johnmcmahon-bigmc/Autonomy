import type { StarDefinition } from '@/types/stars';
import { getIntegrationIcon } from '@/lib/integrationIcons';

// Value Score calculation from STAR metadata
export function computeValueScore(star: StarDefinition): number {
  let score = 200;
  score += (star.context_scope?.length ?? 0) * 5;
  score += (star.action_chain?.length ?? 0) * 8;
  score += (star.delivery_channels?.length ?? 0) * 3;
  
  const autonomyBonus: Record<string, number> = { auto: 10, notify: 5, approve: 2 };
  score += autonomyBonus[star.autonomy_level] ?? 0;
  if (star.enabled) score += 5;
  
  return Math.round(score * 10) / 10;
}

// Max possible value score for progress bar normalization
export const MAX_VALUE_SCORE = 260;

// Map context_scope / delivery_channels to integration names
const contextToIntegration: Record<string, string> = {
  crm_deals: 'HubSpot',
  closed_lost: 'HubSpot',
  competitors: 'Anthropic',
  releases: 'Linear',
  features: 'Linear',
  positioning: 'OpenAI',
  personas: 'OpenAI',
  messaging: 'OpenAI',
  market_trends: 'Anthropic',
  content_performance: 'HubSpot',
  objections: 'HubSpot',
};

const channelToIntegration: Record<string, string> = {
  slack: 'Slack',
  email: 'OpenAI',
  notion: 'Notion',
  productboard: 'Productboard',
};

export interface IntegrationIcon {
  name: string;
  src: string;
}

export function getStarIntegrationIcons(star: StarDefinition): IntegrationIcon[] {
  const seen = new Set<string>();
  const icons: IntegrationIcon[] = [];

  const addIcon = (name: string) => {
    if (!name || seen.has(name)) return;
    const src = getIntegrationIcon(name);
    if (src) {
      seen.add(name);
      icons.push({ name, src });
    }
  };

  // Prefer canvas_data when available — it reflects the real flow graph
  const nodes = (star.canvas_data?.nodes as Array<{ type?: string; data?: Record<string, unknown> }>) ?? [];

  if (nodes.length > 0) {
    // 1. Data sources (highest priority — the system the agent reads from)
    for (const n of nodes) {
      if (n.type === 'dataSourceNode' && n.data?.source) {
        addIcon(String(n.data.source));
      }
    }

    // 2. System updates (the system the agent writes to)
    for (const n of nodes) {
      if (n.type === 'systemUpdateNode' && n.data?.channel) {
        const ch = String(n.data.channel);
        // Capitalize first letter for lookup
        addIcon(ch.charAt(0).toUpperCase() + ch.slice(1));
      }
    }

    // 3. Delivery channels
    for (const n of nodes) {
      if (n.type === 'deliveryNode' && n.data?.channel) {
        const ch = String(n.data.channel);
        addIcon(ch.charAt(0).toUpperCase() + ch.slice(1));
      }
    }

    // 4. Think/Intelligence nodes (AI provider — lowest priority)
    const toolToName: Record<string, string> = {
      openai: 'OpenAI',
      claude: 'Anthropic',
      gemini: 'Gemini',
      anthropic: 'Anthropic',
      google: 'Gemini',
    };
    for (const n of nodes) {
      if ((n.type === 'thinkNode' || n.type === 'intelligenceNode') && n.data?.tool) {
        const name = toolToName[String(n.data.tool).toLowerCase()];
        if (name) addIcon(name);
      }
    }
  }

  // Fallback to legacy fields if canvas_data yielded nothing
  if (icons.length === 0) {
    for (const scope of star.context_scope ?? []) {
      const name = contextToIntegration[scope];
      if (name) addIcon(name);
    }
    for (const ch of star.delivery_channels ?? []) {
      const name = channelToIntegration[ch];
      if (name) addIcon(name);
    }
    // Last resort: add OpenAI if absolutely nothing else found
    if (icons.length === 0) {
      addIcon('OpenAI');
    }
  }

  return icons;
}

// Direction labels
export const directionLabels: Record<string, string> = {
  product_to_sales: 'Product → Sales',
  sales_to_product: 'Sales → Product',
  marketing_to_product: 'Marketing → Product',
  product_to_marketing: 'Product → Marketing',
  cross_functional: 'Cross-functional',
};

// Short direction labels for cards
export const directionShortLabels: Record<string, string> = {
  product_to_sales: 'Prod → Sales',
  sales_to_product: 'Sales → Prod',
  marketing_to_product: 'Mktg → Prod',
  product_to_marketing: 'Prod → Mktg',
  cross_functional: 'Cross-func',
};

// Direction badge colors — single source of truth used across card grid and sidebar
export const directionColors: Record<string, string> = {
  product_to_sales: 'bg-[#0D4BA8]/20 text-[#0D4BA8] border-[#0D4BA8]/30 dark:text-[#0D4BA8]',
  sales_to_product: 'bg-[#52c49d]/20 text-[#52c49d] border-[#52c49d]/30 dark:text-[#52c49d]',
  marketing_to_product: 'bg-[#594CE8]/20 text-[#594CE8] border-[#594CE8]/30 dark:text-[#594CE8]',
  product_to_marketing: 'bg-[#594CE8]/20 text-[#594CE8] border-[#594CE8]/30 dark:text-[#594CE8]',
  cross_functional: 'bg-muted text-muted-foreground border-border',
};
