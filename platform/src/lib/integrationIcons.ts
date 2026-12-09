import madeTechMountains from '@/assets/made-tech-mountains.jpg.asset.json';
// Centralized integration icon mapping.
//
// Prefer locally-hosted assets in /public/lovable-uploads/ over third-party
// CDNs so icons don't break when ad blockers or corporate proxies block
// cdn.simpleicons.org (which reliably affects HubSpot in particular — see
// fix/logic-node-bugs for the reported regression). Simple Icons URLs are
// kept as fallbacks for less-critical brands.
export const integrationIcons: Record<string, string> = {
  // First-party Made Tech / Autonomy mark (two mountains) — single source of
  // truth so the connector directory, canvas nodes and node picker all match.
  'Made Tech': madeTechMountains.url,
  'Autonomy': madeTechMountains.url,
  'HubSpot': '/lovable-uploads/hubspot-icon.svg',

  'Lightfield': '/lovable-uploads/lightfield-icon.jpg',
  'Salesforce': 'https://www.google.com/s2/favicons?domain=salesforce.com&sz=128',
  'Pipedrive': '/lovable-uploads/pipedrive-icon.svg',
  'Linear': 'https://cdn.simpleicons.org/linear',
  'Jira': 'https://cdn.simpleicons.org/jira',
  // Simple Icons removed OpenAI (they 404 on cdn.simpleicons.org/openai as
  // of 2026). Google favicons proxy is what the rest of the fallback
  // brands in this file use — follow the same pattern.
  'OpenAI': 'https://www.google.com/s2/favicons?domain=openai.com&sz=64',
  // QA round 5 — the Simple Icons CDN sporadically 404s/blocks Notion (same
  // class of failure that took HubSpot offline earlier). Google's favicons
  // proxy is the fallback we already rely on for most less-critical brands,
  // and it serves the full-colour Notion mark reliably.
  'Notion': '/lovable-uploads/notion-icon.png',
  'Slack': '/lovable-uploads/slack-icon.svg',
  'Synthesia': '/lovable-uploads/synthesia-icon.png',
  'Google Drive': 'https://cdn.simpleicons.org/googledrive',
  'MS Teams': '/lovable-uploads/teams-icon.svg',
  'Microsoft Teams': '/lovable-uploads/teams-icon.svg',
  'Teams': '/lovable-uploads/teams-icon.svg',
  'Productboard': '/lovable-uploads/productboard-icon.svg',
  'Confluence': 'https://cdn.simpleicons.org/confluence',
  'Airfocus': '/lovable-uploads/airfocus-icon.webp',
  'Azure': 'https://www.google.com/s2/favicons?domain=azure.microsoft.com&sz=64',
  'Azure DevOps': '/lovable-uploads/azure-devops-icon.svg',
  'AWS': 'https://www.google.com/s2/favicons?domain=aws.amazon.com&sz=64',
  'Trello': 'https://cdn.simpleicons.org/trello',
  'Segment': 'https://www.google.com/s2/favicons?domain=segment.com&sz=64',
  'HeyGen': '/lovable-uploads/heygen-icon.png',
  'LinkedIn': '/lovable-uploads/linkedin-icon.png',
  'ProdPad': '/lovable-uploads/Prodpad.avif',
  'Vee': '/lovable-uploads/Vee_symbol-color.svg',
  'Gamma': '/lovable-uploads/gamma-icon.png',
  'Anthropic': 'https://cdn.simpleicons.org/anthropic',
  'Claude': 'https://cdn.simpleicons.org/anthropic',
  'Clay': '/lovable-uploads/clay-icon.png',
  'Gemini': '/lovable-uploads/gemini-color.png',
  'Apollo': 'https://www.google.com/s2/favicons?domain=apollo.io&sz=64',
  'ZoomInfo': 'https://www.google.com/s2/favicons?domain=zoominfo.com&sz=64',
  'ElevenLabs': '/lovable-uploads/elevenlabs-icon.png',
  'Gong': 'https://www.google.com/s2/favicons?domain=gong.io&sz=64',
  'Marketo': 'https://www.google.com/s2/favicons?domain=marketo.com&sz=64',
  'Amplitude': 'https://www.google.com/s2/favicons?domain=amplitude.com&sz=64',
  'Pendo': 'https://www.google.com/s2/favicons?domain=pendo.io&sz=64',
  'Gainsight': 'https://www.google.com/s2/favicons?domain=gainsight.com&sz=64',
  'HubSpot Sales': '/lovable-uploads/hubspot-icon.svg',
  'HubSpot Marketing': '/lovable-uploads/hubspot-icon.svg',
  'HubSpot Service': '/lovable-uploads/hubspot-icon.svg',
  'Zoom': 'https://cdn.simpleicons.org/zoom',
  'Stripe': 'https://cdn.simpleicons.org/stripe',
  'Google Calendar': '/lovable-uploads/google-calendar-icon.png',
  'Outlook': '/lovable-uploads/outlook-icon.png',
  'Zendesk': 'https://cdn.simpleicons.org/zendesk',
  'Intercom': 'https://cdn.simpleicons.org/intercom',
  'PowerPoint': '/lovable-uploads/powerpoint-icon.svg',
  'Word': '/lovable-uploads/word-icon.svg',
  'PDF': '/lovable-uploads/pdf-icon.svg',
  'Google Workspace': 'https://cdn.simpleicons.org/google',
  'GitHub': 'https://cdn.simpleicons.org/github',
  'Email': 'https://cdn.simpleicons.org/maildotru',
  'Twilio': '/lovable-uploads/twilio-icon.png',
  'SendGrid': '/lovable-uploads/sendgrid-icon.svg',
  'WhatsApp': 'https://cdn.simpleicons.org/whatsapp',
  'SMS': '/lovable-uploads/sms-icon.svg',

  // ── Generic cross-cutting apps (Autonomy connector catalogue) ────────────
  // Real brand marks, locally hosted so they can't be blocked or 404.
  'Microsoft SharePoint': '/lovable-uploads/sharepoint-icon.svg',
  'SharePoint':       '/lovable-uploads/sharepoint-icon.svg',
  'Microsoft OneDrive': '/lovable-uploads/onedrive-icon.svg',
  'OneDrive':         '/lovable-uploads/onedrive-icon.svg',
  'Microsoft PowerPoint': '/lovable-uploads/powerpoint-icon.svg',
  'Microsoft Word':   '/lovable-uploads/word-icon.svg',
  'Box':              '/lovable-uploads/box-icon.png',
  'Dropbox':          '/lovable-uploads/dropbox-icon.png',
  'Dropbox Business': '/lovable-uploads/dropbox-icon.png',
  'X':                '/lovable-uploads/x-icon.png',
  'Adobe PDF Services': '/lovable-uploads/adobe-icon.png',
  'Twilio SMS':       '/lovable-uploads/twilio-icon.png',
  'Twilio WhatsApp':  'https://cdn.simpleicons.org/whatsapp',
  'Twilio SendGrid':  '/lovable-uploads/sendgrid-icon.svg',

  // ── New: Coming Soon integrations ────────────────────────────────────────
  'GitLab':           'https://cdn.simpleicons.org/gitlab',
  'Figma':            'https://cdn.simpleicons.org/figma',
  'Front':            'https://www.google.com/s2/favicons?domain=front.com&sz=64',
  'Canny':            'https://www.google.com/s2/favicons?domain=canny.io&sz=64',
  'Productlane':      'https://www.google.com/s2/favicons?domain=productlane.com&sz=64',
  'Airbyte':          'https://cdn.simpleicons.org/airbyte',
  'Fivetran':         'https://www.google.com/s2/favicons?domain=fivetran.com&sz=64',
  'Datadog':          'https://cdn.simpleicons.org/datadog',
  'Retool':           'https://www.google.com/s2/favicons?domain=retool.com&sz=64',
  'Jellyfish':        'https://www.google.com/s2/favicons?domain=jellyfish.co&sz=64',
  'Sentry':           'https://cdn.simpleicons.org/sentry',
  'PagerDuty':        'https://cdn.simpleicons.org/pagerduty',
  'incident.io':      'https://www.google.com/s2/favicons?domain=incident.io&sz=64',
  'Vercel':           'https://cdn.simpleicons.org/vercel',
  'Cursor MCP':       'https://www.google.com/s2/favicons?domain=cursor.com&sz=64',
  'Devin':            'https://www.google.com/s2/favicons?domain=cognition.ai&sz=64',
  'Loom':             'https://cdn.simpleicons.org/loom',
  'Descript':         'https://www.google.com/s2/favicons?domain=descript.com&sz=64',
  'Discord':          'https://cdn.simpleicons.org/discord',
  'Raycast':          'https://www.google.com/s2/favicons?domain=raycast.com&sz=64',
  'Drata':            'https://www.google.com/s2/favicons?domain=drata.com&sz=64',
  'Vanta':            'https://www.google.com/s2/favicons?domain=vanta.com&sz=64',
  'Aikido Security':  'https://www.google.com/s2/favicons?domain=aikido.dev&sz=64',
  'Orca Security':    'https://www.google.com/s2/favicons?domain=orca.security&sz=64',

  // ── Public Sector line-of-business systems ───────────────────────────────
  // Niche gov/housing vendors that Simple Icons doesn't carry — the favicons
  // proxy serves their real brand marks so the canvas nodes stop falling
  // through to a broken cdn.simpleicons.org/{name} request.
  'NEC Housing':      'https://www.google.com/s2/favicons?domain=necsws.com&sz=128',
  'MRI':              'https://www.google.com/s2/favicons?domain=mrisoftware.com&sz=128',
  'Aareon':           'https://www.google.com/s2/favicons?domain=aareon.com&sz=128',
  'Civica':           'https://www.google.com/s2/favicons?domain=civica.com&sz=128',
  'GOV.UK Notify':    'https://www.google.com/s2/favicons?domain=notifications.service.gov.uk&sz=128',
  'GOV.UK Pay':       'https://www.google.com/s2/favicons?domain=payments.service.gov.uk&sz=128',
  // ── Payment providers (Payment node category) ────────────────────────────
  'Access PaySuite':  'https://www.google.com/s2/favicons?domain=accesspaysuite.com&sz=128',
  'Civica Pay':       'https://www.google.com/s2/favicons?domain=civica.com&sz=128',
  'Worldpay':         'https://www.google.com/s2/favicons?domain=worldpay.com&sz=128',
  'Adelante':         'https://www.google.com/s2/favicons?domain=adelante.co.uk&sz=128',
  // ── Public Sector Connectors gallery — additional vendors (Housing, Field
  // Service Management, Social Care, Waste). Domains verified by web search;
  // 'Carefirst' is deliberately omitted — the once-branded OLM Systems
  // product has no confirmed live marketing domain, and carefirst.co.uk
  // belongs to an unrelated care-staffing agency, so no icon URL beats the
  // honest generic-icon fallback.
  'Rubixx':           'https://www.google.com/s2/favicons?domain=rubixx.co.uk&sz=128',
  'Microsoft Dynamics': 'https://www.google.com/s2/favicons?domain=dynamics.microsoft.com&sz=128',
  'ROCC':             'https://www.google.com/s2/favicons?domain=rocc.com&sz=128',
  'Liquid Logic':     'https://www.google.com/s2/favicons?domain=systemc.com&sz=128',
  'Mosaic':           'https://www.google.com/s2/favicons?domain=theaccessgroup.com&sz=128',
  'Whitespace':       'https://www.google.com/s2/favicons?domain=whitespacews.com&sz=128',
  'Alloy':            'https://www.google.com/s2/favicons?domain=alloyapp.io&sz=128',
  // ── Corrected Connectors gallery category taxonomy — further vendors.
  // 'CareDirector' is deliberately omitted — the name is used by more than
  // one vendor for a similarly-named product, so the honest generic-icon
  // fallback beats guessing which one.
  'Pay360':           'https://www.google.com/s2/favicons?domain=pay360.com&sz=128',
  'govService':       'https://www.google.com/s2/favicons?domain=granicus.com&sz=128',
  'Jadu':             'https://www.google.com/s2/favicons?domain=jadu.net&sz=128',
  'Netcall':          'https://www.google.com/s2/favicons?domain=netcall.com&sz=128',
  'CX-Feedback':      '/__l5e/assets-v1/3af8a4bd-6634-46d3-b590-6ffd6f6d2d29/cx-feedback-icon.png',
  'EHC Hub':          'https://www.google.com/s2/favicons?domain=idoxgroup.com&sz=128',
  'EYES':             'https://www.google.com/s2/favicons?domain=systemc.com&sz=128',
  'MRI Education':    'https://www.google.com/s2/favicons?domain=mrisoftware.com&sz=128',
  'Synergy':          'https://www.google.com/s2/favicons?domain=theaccessgroup.com&sz=128',
  'Oneserve':         'https://www.google.com/s2/favicons?domain=oneserve.co.uk&sz=128',
  'Totalmobile':      'https://www.google.com/s2/favicons?domain=totalmobile.com&sz=128',
  'Confirm':          'https://www.google.com/s2/favicons?domain=assetmanagement.siemens.com&sz=128',
  'Civica Property Management': 'https://www.google.com/s2/favicons?domain=civica.com&sz=128',
  'MRI Horizon':      'https://www.google.com/s2/favicons?domain=mrisoftware.com&sz=128',
  'Symology':         'https://www.google.com/s2/favicons?domain=symology.co.uk&sz=128',
  'govDelivery':      'https://www.google.com/s2/favicons?domain=granicus.com&sz=128',
  'Arcus':            'https://www.google.com/s2/favicons?domain=arcusglobal.com&sz=128',
  'MasterGov':        'https://www.google.com/s2/favicons?domain=def.co.uk&sz=128',
  'Planning Portal':  'https://www.google.com/s2/favicons?domain=planningportal.co.uk&sz=128',
  'Eclipse':          'https://www.google.com/s2/favicons?domain=civica.com&sz=128',
  // Pre-existing iconKey referenced by nodeLibrary.ts's Idox dataSourceNode/
  // systemUpdateNode entries and this file's own idox_uniform/
  // idox_public_protection connectors — had no icon entry at all before,
  // silently falling back to the generic icon.
  'Idox':             'https://www.google.com/s2/favicons?domain=idoxgroup.com&sz=128',
  'AMCS':             'https://www.google.com/s2/favicons?domain=amcsgroup.com&sz=128',
  'Routeware':        'https://www.google.com/s2/favicons?domain=routeware.com&sz=128',

  // ── AI-Native GTM Playbooks (PRD §9.2) ───────────────────────────────────
  'Gmail':            'https://www.google.com/s2/favicons?domain=gmail.com&sz=128',
  'Instantly':        'https://www.google.com/s2/favicons?domain=instantly.ai&sz=128',
  'RB2B':             'https://www.google.com/s2/favicons?domain=rb2b.com&sz=128',
  'Webflow':          'https://cdn.simpleicons.org/webflow',
  'Perplexity':       'https://www.google.com/s2/favicons?domain=perplexity.ai&sz=128',
};



// ── Module-level preload (QA round 4) ───────────────────────────────────────
//
// Many integration icons are served from third-party CDNs (simpleicons,
// google favicons). When Discover / Trending Agents first mounts, the
// browser requests each `<img src>` sequentially which produces a visible
// "one-by-one" pop-in as each card settles.
//
// We prime the HTTP cache at module-load by firing an `Image()` for every
// URL. The requests happen in parallel off the main render path, so by the
// time a card mounts the icon is already in cache and paints instantly.
// This is a best-effort warm-up — it quietly no-ops during SSR / tests.
if (typeof window !== 'undefined' && typeof Image !== 'undefined') {
  // Defer to the next tick so we don't contend with the very first paint.
  setTimeout(() => {
    const unique = new Set(Object.values(integrationIcons));
    unique.forEach((url) => {
      const img = new Image();
      // `fetchPriority=low` keeps the warm-up from stealing bandwidth from
      // critical assets. `decoding=async` lets the browser decode off the
      // main thread.
      (img as any).fetchPriority = 'low';
      img.decoding = 'async';
      img.src = url;
    });
  }, 0);
}

// Get integration icon URL with fallback
export function getIntegrationIcon(name: string): string {
  return integrationIcons[name] || `https://cdn.simpleicons.org/${name.toLowerCase().replace(/\s+/g, '')}`;
}

// Get integration icon with proper alt text
export function getIntegrationIconProps(name: string) {
  return {
    src: getIntegrationIcon(name),
    alt: `${name} logo`,
  };
}

// Normalized name map for canvas node logo lookup (keys are lowercase)
const nodeSystemNames: Record<string, string | null> = {
  'made tech': 'Made Tech',
  'madetech': 'Made Tech',
  'autonomy': 'Made Tech',
  'autonomy_cases': 'Made Tech',
  'autonomy cases': 'Made Tech',
  'linear': 'Linear',

  'hubspot': 'HubSpot',
  'lightfield': 'Lightfield',
  'pipedrive': 'Pipedrive',
  'hubspot sales': 'HubSpot Sales',
  'hubspot marketing': 'HubSpot Marketing',
  'hubspot service': 'HubSpot Service',
  'gong': 'Gong',
  'marketo': 'Marketo',
  'amplitude': 'Amplitude',
  'pendo': 'Pendo',
  'gainsight': 'Gainsight',
  'productboard': 'Productboard',
  'jira': 'Jira',
  'github': 'GitHub',
  'notion': 'Notion',
  'salesforce': 'Salesforce',
  'confluence': 'Confluence',
  'trello': 'Trello',
  'openai': 'OpenAI',
  'heygen': 'HeyGen',
  'claude': 'Anthropic',
  'slack': 'Slack',
  'teams': 'MS Teams',
  'email': null,
  'vee': 'Vee',
  'gamma': 'Gamma',
  'prodpad': 'ProdPad',
  'gemini': 'Gemini',
  'google gemini': 'Gemini',
  'apollo': 'Apollo',
  'zoominfo': 'ZoomInfo',
  'elevenlabs': 'ElevenLabs',
  'stripe': 'Stripe',
  'google calendar': 'Google Calendar',
  'outlook': 'Outlook',
  'zendesk': 'Zendesk',
  'intercom': 'Intercom',
  'powerpoint': 'PowerPoint',
  'word': 'Word',
  'pdf': 'PDF',
  'google workspace': 'Google Workspace',
  'azure devops': 'Azure DevOps',
  'canny': 'Canny',
  'clay': 'Clay',
  'synthesia': 'Synthesia',
  'twilio': 'Twilio',
  'sendgrid': 'SendGrid',
  'whatsapp': 'WhatsApp',
  'sms': 'SMS',
  'linkedin': 'LinkedIn',
  'x': 'X',
  'x_social': 'X',
  'sharepoint': 'Microsoft SharePoint',
  'onedrive': 'Microsoft OneDrive',
  'box': 'Box',
  'dropbox_business': 'Dropbox',
  'google_drive': 'Google Drive',
  'microsoft_powerpoint': 'PowerPoint',
  'microsoft_word': 'Word',
  'adobe_pdf_services': 'Adobe PDF Services',
  'twilio_sms': 'Twilio',
  'twilio_whatsapp': 'WhatsApp',

  // ── Public Sector line-of-business systems ───────────────────────────────
  // Canvas nodes resolve logos from their `source` / `channel` value (e.g.
  // 'nec_housing'), so map those raw keys — plus the display-name variants —
  // to the branded icon entries above.
  'nec_housing': 'NEC Housing',
  'nec housing': 'NEC Housing',
  'mri': 'MRI',
  'mri_housing': 'MRI',
  'aareon_qlx': 'Aareon',
  'aareon': 'Aareon',
  'civica_cx_housing': 'Civica',
  'civica_apps_eh': 'Civica',
  'civica': 'Civica',
  // deliveryNode's channel value ('govuk_notify') and paymentNode's
  // provider value ('govuk_pay') — see Autonomy platform Phase 9b/10.
  'govuk_notify': 'GOV.UK Notify',
  'govuk_pay': 'GOV.UK Pay',
  // paymentNode's `provider` value (Payment node category) for the other
  // common UK public-sector payment providers.
  'access_paysuite': 'Access PaySuite',
  'civica_pay': 'Civica Pay',
  'worldpay': 'Worldpay',
  'adelante': 'Adelante',

  // ── Defensive fallbacks for when the AI emits an *object type* as `source` ──
  // HubSpot object-types → parent hub
  'deals': 'HubSpot Sales',
  'deal': 'HubSpot Sales',
  'contacts': 'HubSpot Sales',
  'contact': 'HubSpot Sales',
  'companies': 'HubSpot Sales',
  'company': 'HubSpot Sales',
  'quotes': 'HubSpot Sales',
  'pipelines': 'HubSpot Sales',
  'pipeline': 'HubSpot Sales',
  'tickets': 'HubSpot Service',
  'ticket': 'HubSpot Service',
  'feedback_submissions': 'HubSpot Service',
  'feedback submissions': 'HubSpot Service',
  'feedback': 'HubSpot Service',
  'campaigns': 'HubSpot Marketing',
  'campaign': 'HubSpot Marketing',
  'lists': 'HubSpot Marketing',
  'forms': 'HubSpot Marketing',
  // Notion
  'pages': 'Notion',
  'page': 'Notion',
  'databases': 'Notion',
  'database': 'Notion',
  // Linear / Jira / ADO objects
  'issues': 'Linear',
  'issue': 'Linear',
  'epics': 'Jira',
  'epic': 'Jira',
  'workitems': 'Azure DevOps',
  'work items': 'Azure DevOps',
  'work item': 'Azure DevOps',

  // Internal groups with no external logo
  'flow': null,
  'trigger': null,
  'think outputs': null,
  'aggregator': null,
};

/**
 * Resolve a raw `source` string (as emitted by the AI or a saved node) to the
 * canonical integration display name. If the value isn't in the lookup table
 * we return the original string unchanged so callers can still display it.
 */
export function normalizeNodeSource(system: string | null | undefined): string {
  if (!system) return '';
  const key = system.toLowerCase().trim();
  if (key in nodeSystemNames) {
    return nodeSystemNames[key] ?? system;
  }
  return system;
}

/** Get a product logo URL for a canvas node, or null if none available */
export function getNodeLogo(system: string): string | null {
  if (!system) return null;
  const key = system.toLowerCase().trim();
  if (key in nodeSystemNames) {
    const normalized = nodeSystemNames[key];
    if (normalized === null) return null;
    return getIntegrationIcon(normalized);
  }
  if (integrationIcons[system]) return integrationIcons[system];
  // No blind URL guessing — return null so the node falls back to its default
  // icon instead of rendering a broken <img>.
  return null;
}
