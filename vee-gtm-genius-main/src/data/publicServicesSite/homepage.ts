// Homepage copy — sourced verbatim from PRD 3, guardrails from PRD 19.
// UK English throughout.

export const HOMEPAGE = {
  meta: {
    title: 'Made Tech Autonomy | Autonomous Public Services',
    description:
      'A governed service operating layer for public services, combining one conversational front door with auditable execution across systems, policy and teams.',
    canonical: 'https://veehq.com/',
  },
  hero: {
    eyebrow: 'Autonomous Public Services',
    headline: 'AI that helps the public sector get things done',
    subhead:
      'One governed AI operating system to automate citizen conversations, staff-assisted service journeys, and back-office processes.',
    body:
      "Made Tech Autonomy helps public organisations move beyond websites, forms, inboxes and siloed case systems to resolving issues and delivering outcomes. \n\nIt interprets and understands what someone needs, applies policy, checks systems of record, gathers the right information, and proactively keeps people in the loop. \n\nHumans stay in control of judgement, risk and consequential decisions.",
    ctaLabel: 'Sign in',
    proofLine:
      '🇬🇧 Built for UK public services: sovereign, governed, auditable and human-accountable.',
    videoCaption: 'Autonomy Placeholder Video',
  },
  problem: {
    heading: 'Public services are silo not citizen centric',
    body: [
      'Most public services still expect people know which department does what and to search, read, interpret, choose, fill in, wait and chase.',
      'Internally public sector staff bridge the gaps between websites, portals, CRMs, case systems, line-of-business applications, spreadsheets, emails and policy documents.',
      'A recipe that results in avoidable contact, duplicated work, slow resolution and poor visibility of what is really happening.',
    ],
  },
  comparison: {
    heading: "Traditional systems record the work.\nAutonomy does the work.",
    rows: [
      { saas: 'A user navigates a website, portal or form',       aps: 'A user has a conversation through their channel of choice' },
      { saas: 'Staff interpret what the person needs when it arrives', aps: 'Autonomy classifies intent and selects the right procedure' },
      { saas: 'Updating case records is the central focus',                      aps: 'Resolving outcomes is the focus' },
      { saas: 'Staff navigate multiple systems',              aps: 'Autonomy pulls and pushes data via Connectors' },
      { saas: 'Automation is point-based',                      aps: 'Procedures are end-to-end, versioned and governed' },
      { saas: 'Policy sits in documents and training',          aps: 'Policy is embedded in agentic flows' },
      { saas: 'Updates depend on people chasing',               aps: 'The service proactively requests, updates and resolves' },
      { saas: 'Human effort is the default',                    aps: 'Human judgement is reserved for exceptions' },
    ] as { saas: string; aps: string }[],
    summary: 'Case management organises work. Made Tech Autonomy orchestrates and completes it.',
  },
  howItWorks: {
    heading: "One front door.\u00a0\nGoverned execution underneath.\n",
    cards: [
      { title: 'Understand intent',    body: 'Detect whether someone is asking a question, reporting an issue, chasing progress, making a transaction, raising a complaint or signalling an emergency.' },
      { title: 'Gather what matters',  body: 'Ask only for the information needed, use known data where possible, request evidence where required and authenticate at the right moment.' },
      { title: 'Use governed context', body: 'Ground responses and decisions in approved content, policy, procedures, service standards, ontology-backed data and local guidance.' },
      { title: 'Run the procedure',    body: 'Hand off to an auditable DAG that can check systems, apply policy, create cases, update records, request evidence, send messages and escalate exceptions.' },
      { title: 'Humanise the exception', body: 'Route cases to people where confidence is low, vulnerability is present, risk is high or a consequential decision needs human judgement.' },
      { title: 'Account for every step', body: 'Record what happened, why it happened, what policy applied, what data was used and where a human approved or changed the path.' },
    ],
  },
  lifecycle: {
    heading: 'Built for the full lifecycle of autonomous service delivery',
    cards: [
      { title: 'Train',    body: 'Connect approved content, policies, procedures, service standards, tone rules and knowledge sources.' },
      { title: 'Canvas',   body: 'Design governed service procedures using conversation nodes, data sources, policy gates, AI reasoning, system updates and escalation.' },
      { title: 'Test',     body: 'Simulate edge cases, vulnerable-user journeys, statutory thresholds and unsafe responses before anything goes live.' },
      { title: 'Publish',    body: 'Control which procedures are live, for which service area, channel, audience and environment.' },
      { title: 'Monitor',    body: 'Measure resolution, escalation, evidence completeness, policy compliance, statutory clocks and cost per outcome.' },
      { title: 'Understand', body: 'Use an admin-facing AI operator to diagnose failures and propose human-approved improvements.' },
    ],
  },
  useCases: {
    heading: 'Built for high-volume, rule-driven and policy-bound public services work',
  },
  whyMadeTech: {
    heading: 'Designed for public services, not generic support',
    body: [
      'Generic AI agents are optimised for customer support. Public services need more.',
      'They need statutory accountability, data minimisation, safeguarding, accessibility, evidence, audit, secure integration and the ability to explain decisions long after they were made.',
      'Made Tech Autonomy is designed around those constraints from the start.',
    ],
    trustCards: [
      { title: 'UK public-sector expertise',              body: 'Deep experience delivering statutory services with UK councils, housing providers, NHS organisations, police forces and central government departments.' },
      { title: 'Sovereign and assured architecture',      body: 'Designed for UK data residency, information governance, security assurance and OFFICIAL / OFFICIAL-SENSITIVE environments.' },
      { title: 'Existing public-service delivery capability', body: 'Backed by teams that already build, run and support live digital public services end-to-end.' },
      { title: 'Data, AI, cloud and engineering depth',   body: 'A single partner across data platforms, AI, cloud engineering and service design — not a bolt-on chatbot.' },
      { title: 'Human accountability by design',          body: 'Humans remain responsible for judgement, risk and consequential decisions; the platform makes their decisions traceable and reviewable.' },
    ],
  },
  closingCta: {
    heading: 'Service delivery. Done.',
    body: "One conversational front door. Governed execution underneath.\u00a0\nHuman accountability throughout.\n",
    ctaLabel: 'Sign in',
  },
};
