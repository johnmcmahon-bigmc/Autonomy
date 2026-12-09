// Shared utilities for the My Chats redesign — keeps gradients, formatters,
// and the hardcoded common-question catalogue in one place so the page
// components stay focused on layout.

const CARD_GRADIENTS = [
  'linear-gradient(135deg, rgba(89,76,232,0.45) 0%, rgba(138,222,99,0.2) 100%)',
  'linear-gradient(135deg, rgba(83,197,157,0.45) 0%, rgba(206,220,102,0.3) 100%)',
  'linear-gradient(135deg, rgba(89,76,232,0.5) 0%, rgba(201,30,28,0.35) 100%)',
  'linear-gradient(135deg, rgba(138,222,99,0.4) 0%, rgba(13,75,168,0.35) 100%)',
  'linear-gradient(135deg, rgba(244,170,80,0.4) 0%, rgba(89,76,232,0.3) 100%)',
  'linear-gradient(135deg, rgba(13,75,168,0.5) 0%, rgba(83,197,157,0.35) 100%)',
  'linear-gradient(135deg, rgba(115,206,134,0.45) 0%, rgba(65,224,161,0.3) 100%)',
  'linear-gradient(135deg, rgba(201,30,28,0.45) 0%, rgba(244,170,80,0.35) 100%)',
];

/** Hash-by-title → stable gradient. Same chat always gets the same colour. */
export function getChatGradient(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = ((hash << 5) - hash + seed.charCodeAt(i)) | 0;
  }
  return CARD_GRADIENTS[Math.abs(hash) % CARD_GRADIENTS.length];
}

/** Common business questions seeded for the My Chats page.
 *  Each card pairs a prompt with the integrations the answer would draw on
 *  so the icons render consistently with the agent cards elsewhere. */
export interface CommonQuestion {
  title: string;
  description: string;
  prompt: string;
  integrations: string[];
}

export const COMMON_QUESTIONS: CommonQuestion[] = [
  {
    title: 'Which deals need attention?',
    description: 'Surface stalled or at-risk deals in the current quarter',
    prompt: 'Which deals need attention this week?',
    // Salesforce was paired here originally but its Simple Icons asset
    // 404s through the CDN (same pattern as HubSpot/Notion called out in
    // integrationIcons.ts), which left a broken-image square next to the
    // HubSpot mark. Drop it — HubSpot alone reads cleanly and matches
    // the visual the user signed off on.
    integrations: ['HubSpot'],
  },
  {
    title: "What's changed in the pipeline?",
    description: 'Compare this week vs last across stage, value, and risk',
    prompt: 'What changed in the pipeline this week?',
    integrations: ['HubSpot', 'Pipedrive'],
  },
  {
    title: 'Customers at risk of churn',
    description: 'Spot accounts with declining usage or open tickets',
    prompt: 'Which customers are at risk of churn this quarter?',
    integrations: ['Zendesk', 'Stripe', 'HubSpot'],
  },
  {
    title: 'Competitor movement',
    description: 'Summarise pricing, product, and announcement changes',
    prompt: 'Summarise competitor movement from the last 30 days',
    integrations: ['Notion', 'Slack'],
  },
  {
    title: 'What shipped this week?',
    description: 'Roll up product updates worth telling sales about',
    prompt: 'What shipped this week and what should sales know?',
    integrations: ['Linear', 'Jira', 'Notion'],
  },
  {
    title: 'Sales briefing from product updates',
    description: 'Draft talking points the field can use this week',
    prompt: 'Create a sales briefing from this week’s product updates',
    integrations: ['Linear', 'Notion', 'Slack'],
  },
];

/** Single source of truth for the deep-purple hero gradient on the My Chats
 *  featured card. Mirrors the My Agents hero so the two pages read as a set. */
export const HERO_GRADIENT =
  'linear-gradient(135deg, #2D1B6E 0%, #4133B0 45%, #594CE8 100%)';

export const HERO_RADIAL =
  'radial-gradient(ellipse at 80% 50%, rgba(138, 113, 255, 0.55) 0%, rgba(89, 76, 232, 0) 60%)';

export function formatRelative(timestamp: string): string {
  const ms = Date.now() - new Date(timestamp).getTime();
  const min = Math.round(ms / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min}m ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const d = Math.round(hr / 24);
  if (d < 7) return `${d}d ago`;
  const w = Math.round(d / 7);
  if (w < 5) return `${w}w ago`;
  return new Date(timestamp).toLocaleDateString();
}

/** Compute a delta label vs prior period for the insights panel. */
export function deriveDelta(
  current: number,
  prior: number,
): { label: string; tone: 'positive' | 'negative' | 'neutral' } | null {
  if (current === 0 && prior === 0) return null;
  if (prior === 0) return { label: `+${current} vs last week`, tone: 'positive' };
  const diff = current - prior;
  if (diff === 0) return { label: 'flat vs last week', tone: 'neutral' };
  const pct = Math.round((diff / prior) * 100);
  return {
    label: `${diff > 0 ? '+' : ''}${pct}% vs last week`,
    tone: diff > 0 ? 'positive' : 'negative',
  };
}
