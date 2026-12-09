// Registry of every image/video placeholder on the public marketing site.
// Assets are supplied later — the ImagePlaceholder component reads this
// registry to render a labelled dashed-border slot with the right aspect,
// alt text and generation prompt (drives the PRD 20 image production brief).

export type ImageSlotId =
  | 'homepage.hero.video'
  | 'homepage.saas-vs-aps'
  | 'homepage.conversation-to-execution'
  | 'homepage.platform-lifecycle'
  | 'homepage.why-made-tech'
  | 'use-case.central-government.hero'
  | 'use-case.housing.hero'
  | 'use-case.local-government.hero'
  | 'use-case.nhs.hero'
  | 'use-case.policing.hero'
  | 'use-case.education.hero';

export interface ImageSlot {
  id: ImageSlotId;
  page: string;
  section: string;
  alt: string;
  aspect: '16/9' | '4/3' | '3/2' | '1/1';
  prompt: string;
  kind: 'image' | 'video-still';
}

export const IMAGE_SLOTS: Record<ImageSlotId, ImageSlot> = {
  'homepage.hero.video': {
    id: 'homepage.hero.video',
    page: 'Homepage',
    section: 'Hero',
    alt: 'A central service operating layer connected to multiple public-service domains.',
    aspect: '16/9',
    kind: 'video-still',
    prompt:
      'Premium isometric 3D illustration on white/pale grey. A central glass service operating layer connected by soft green connection lines to multiple public-service domains — housing, council, hospital, police, government building. Made Tech green accent glow. No robot or AI-brain cliché. No embedded text.',
  },
  'homepage.saas-vs-aps': {
    id: 'homepage.saas-vs-aps',
    page: 'Homepage',
    section: 'Traditional SaaS vs APS',
    alt: 'Traditional case management on the left, Autonomous Public Services on the right.',
    aspect: '16/9',
    kind: 'image',
    prompt:
      'Split composition. Left: fragmented public-service software — forms, portals, spreadsheets, case files stacked awkwardly. Right: a single conversational front door orchestrating governed procedures across systems. Isometric, white/pale-grey, Made Tech green accent.',
  },
  'homepage.conversation-to-execution': {
    id: 'homepage.conversation-to-execution',
    page: 'Homepage',
    section: 'How it works',
    alt: 'A conversation flowing into a governed execution DAG behind the scenes.',
    aspect: '16/9',
    kind: 'image',
    prompt:
      'Isometric scene: a resident conversation bubble on the left flows into a governed, versioned procedure DAG on the right — policy gates, connectors, human escalation node. Soft green connection lines. Glass UI panels.',
  },
  'homepage.platform-lifecycle': {
    id: 'homepage.platform-lifecycle',
    page: 'Homepage',
    section: 'Platform lifecycle',
    alt: 'Train, Canvas, Test, Publish, Monitor and Understand arranged as a lifecycle hub.',
    aspect: '3/2',
    kind: 'image',
    prompt:
      'Isometric hub-and-spoke: six labelled glass panels arranged around a central platform core — Train, Canvas, Test, Publish, Monitor, Understand. White/pale grey, Made Tech green highlights.',
  },
  'homepage.why-made-tech': {
    id: 'homepage.why-made-tech',
    page: 'Homepage',
    section: 'Why Made Tech',
    alt: 'Governance, assurance and human oversight visualised as a calm, precise scene.',
    aspect: '4/3',
    kind: 'image',
    prompt:
      'Isometric assurance visual — audit trail, policy check, human approval step. Calm, precise, minimal, Made Tech green accents on white.',
  },
  'use-case.central-government.hero': {
    id: 'use-case.central-government.hero',
    page: 'Central Government',
    section: 'Hero',
    alt: 'A central government department running governed digital service routines.',
    aspect: '16/9',
    kind: 'image',
    prompt:
      'Isometric government building scene with governed casework flowing through connected glass panels: eligibility, evidence, correspondence, decisions. Made Tech green accent, white/pale-grey.',
  },
  'use-case.housing.hero': {
    id: 'use-case.housing.hero',
    page: 'Housing',
    section: 'Hero',
    alt: 'A housing provider running a resident-facing conversational front door and governed repair procedures.',
    aspect: '16/9',
    kind: 'image',
    prompt:
      'Isometric housing block with a resident conversation bubble feeding into governed procedures: damp and mould, repairs, inspections, evidence. Soft green connection lines, glass panels, white/pale-grey.',
  },
  'use-case.local-government.hero': {
    id: 'use-case.local-government.hero',
    page: 'Local Government',
    section: 'Hero',
    alt: 'A council building with one conversational front door across many services.',
    aspect: '16/9',
    kind: 'image',
    prompt:
      'Isometric council scene: one conversational front door on the left connects to multiple service tiles — bins, council tax, benefits, planning, complaints. Made Tech green accent, white/pale-grey, glass UI.',
  },
  'use-case.nhs.hero': {
    id: 'use-case.nhs.hero',
    page: 'NHS',
    section: 'Hero',
    alt: 'An NHS building with non-clinical operational workflows running through governed procedures.',
    aspect: '16/9',
    kind: 'image',
    prompt:
      'Isometric NHS building. Non-clinical operational panels: appointments, referrals, documents, PALS. Human oversight badge visible. Calm palette, Made Tech green accent.',
  },
  'use-case.policing.hero': {
    id: 'use-case.policing.hero',
    page: 'Policing',
    section: 'Hero',
    alt: 'A police station running governed non-emergency contact, evidence intake and routing.',
    aspect: '16/9',
    kind: 'image',
    prompt:
      'Isometric police station scene: non-emergency contact, evidence intake, routing to team, safeguarding escalation. Human oversight badge. White/pale-grey, Made Tech green.',
  },
  'use-case.education.hero': {
    id: 'use-case.education.hero',
    page: 'Education',
    section: 'Hero',
    alt: 'A school or college running governed admissions, attendance, SEND and parental communication procedures.',
    aspect: '16/9',
    kind: 'image',
    prompt:
      'Isometric school and local-authority education scene: admissions, attendance, SEND casework, parental communication and safeguarding routed through governed glass panels. Human oversight badge. White/pale-grey, Made Tech green accent.',
  },
};
