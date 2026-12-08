# 04. Connectors, assets and delivery

This module is the consultant-facing runtime truth for the current implementation.

A connector can exist in several senses:

1. it has a catalogue card;
2. it can be configured on a Canvas node;
3. credentials can be stored;
4. an Edge Function or internal adapter exists;
5. the STAR executor calls that adapter;
6. the result has been proven against a real customer environment.

Only the last three establish executable capability. Never infer runtime maturity from a logo.

---

## 1. Runtime status legend

| Status | Definition |
|---|---|
| **LIVE** | STAR calls a real API or first-party service. |
| **LIVE WITH SETUP** | Handler exists; connection, credentials, templates, permissions or mappings are required. |
| **FIRST-PARTY LIVE** | Native Autonomy capability with persisted data and audit. |
| **FIXTURE-BACKED** | STAR returns deterministic-shaped fixture data or a generated fake record identifier. |
| **DRY-RUN PASSTHROUGH** | STAR completes the node but records that the named channel is not implemented. |
| **CATALOGUE-ONLY** | Appears in the catalogue/palette but has no current STAR handler. |
| **STUB** | Represents a future runtime interaction but does not perform it. |

---

## 2. Data Source runtime matrix

### 2.1 Live and first-party reads

| Connector/source | Status | Data currently available to the procedure | Query behaviour and limits | Writes from the same Canvas connector |
|---|---|---|---|---|
| **HubSpot** | LIVE WITH SETUP | Deals, contacts and companies. Deals may be hydrated with recent notes and emails. | Conditions, pipeline/stage label resolution, lookback for engagement hydration, maximum 100 API results. OAuth token refresh is supported. | HubSpot System Update cards exist, but the current STAR System Update dispatcher does not perform HubSpot writes. Treat writes as configuration-only. |
| **Linear** | LIVE WITH SETUP | Issues, projects, cycles and initiatives from synchronised Linear data. Projects can include child issues. | Status, team, priority, date, delayed-item and relational-depth filters. Limit is bounded by the node configuration. | Linear System Update is available in the palette but is not a live STAR write path at this baseline. |
| **Productboard** | LIVE WITH SETUP | Features, releases, notes, objectives, initiatives and components from synchronised Productboard tables. | Status, name, priority, component, keyword, tag, sentiment, source and lookback filters. | Live Productboard write path through `productboard-write`; available logical action depends on the configured node and integration. Test each action. |
| **Vee / Autonomy internal strategy data** | FIRST-PARTY LIVE | ICP, personas, positioning, value propositions, messaging, battlecards, launch plans, enablement and derived market overview. | Record selector, field masks, lookback and typed child hydration. | Live governed internal write modes: suggest, draft version or patch active, with validation and dry-run options. |
| **MRI Housing / AccuServ** | LIVE WITH SETUP | Canonical data returned by configured read operations. The catalogue models Resident, Tenancy, Property, Asset, Rent Account, Rent Transaction, Job Order, Job Note and Document domains. | Semantic input mapping, required-input validation and operation selection. The real adapter is `mri-housing-execute`; output is marked `fixture: false`. | Live write direction through the same adapter. Catalogue operations include Create Job Order, Append Note and Upload Document. Available operations depend on the configured customer endpoint. |
| **Autonomy casework in the product UI** | FIRST-PARTY LIVE | Cases, case activity, tasks, deadlines, notes, evidence and linked executions are persisted and visible through casework surfaces. | Case reads are first-party platform functions. | The proven Canvas write is typed `CreateCase`; additional first-party case actions exist in the connector contract but should be verified before being used as Canvas operations. |

### HubSpot fields commonly available

**Deals:** deal name, stage, pipeline, amount, close date, owner, probability, description, last sales activity and hydrated engagement summary.

**Contacts:** first name, last name, email, company, job title, lifecycle stage and phone.

**Companies:** name, domain, industry, employee count, annual revenue, city and country.

Use a Data Formatter immediately after a broad CRM read to minimise the fields passed to AI.

### Linear fields commonly available

- title and description;
- status and state type;
- priority and estimate;
- team, project, release and cycle identifiers;
- due date;
- assignee and creator;
- source timestamps.

### Productboard data commonly available

- feature, objective, initiative and component name;
- description;
- status and priority;
- release or component association;
- owner;
- score and effort;
- timeframe;
- tags and custom fields;
- feedback note source and sentiment;
- URL and source timestamps.

---

## 3. Fixture-backed public-service sources

The current executor contains explicit deterministic fixtures for:

| Source | Status | Typical fixture domains |
|---|---|---|
| **NEC Housing** | FIXTURE-BACKED | Tenancy, property, work order and vulnerability flag |
| **CJS Common Platform** | FIXTURE-BACKED | Criminal-justice case context represented by the configured objects |
| **Witness Management** | FIXTURE-BACKED | Witness-management records represented by the configured objects |
| **Victim Support CRM** | FIXTURE-BACKED | Victim-support customer/case context represented by the configured objects |

These nodes validate required semantic inputs and return structured output with `fixture: true`. They are useful for:

- designing an end-to-end service;
- demonstrating mappings;
- testing policy and case behaviour;
- validating a Resident Experience contract;
- specifying the adapter contract.

They are not evidence of a live vendor integration.

Fixture-backed public-sector System Updates similarly return a generated record identifier with `fixture: true`. Do not show that identifier to a client as a real work-order, case or system reference.

---

## 4. Catalogue and configuration-only connectors

The public-service catalogue contains a broad set of credible connector definitions. Most declare readable/writable objects, semantic mappings, actions, sensitivity, dry-run and audit expectations. Unless listed as live above, they should be treated as adapter requirements rather than working execution.

### Housing and property examples

- NEC Housing;
- Aareon QL;
- Civica Cx;
- Rubixx;
- Orchard/MRI variants;
- repairs and contractor systems represented in the catalogue.

### Revenues, benefits, payments and customer systems

- Civica and Capita service systems;
- revenues and benefits platforms represented in the service catalogue;
- payment providers other than GOV.UK Pay;
- CRM and contact-centre systems represented by cards.

### Planning, regulatory and environmental systems

- Idox and other planning systems;
- environmental health and licensing systems;
- waste, highways and field-service platforms;
- social-care systems represented in the catalogue.

### Documents and knowledge

| Connector | Current posture |
|---|---|
| Microsoft SharePoint | Catalogue/configuration stub; no current STAR read/write adapter |
| Microsoft OneDrive | Catalogue/configuration stub |
| Box | Catalogue/configuration stub |
| Google Drive | Catalogue/configuration stub |
| Dropbox Business | Catalogue/configuration stub |
| Confluence | Catalogue/configuration stub |
| Notion | Live page creation through System Update; Data Source read is not a proven STAR path |

### Consultant rule

When a required connector is not live:

1. define the canonical capability and fields;
2. configure a fixture only for transparent design/testing;
3. record the adapter as a delivery dependency;
4. define credentials, scopes, rate limits and audit;
5. build a contract test;
6. replace fixture output with the real adapter;
7. rerun the complete service test suite before launch.

---

## 5. System Update runtime matrix

| System Update channel | Status | Working action |
|---|---|---|
| **Autonomy** | FIRST-PARTY LIVE | Create a case from a selected published case type, map typed properties, validate required fields and allowed values, dry-run, create idempotently and return case ID/reference. |
| **Notion** | LIVE WITH SETUP | Create a page under a configured page or database. Converts headings, bullets, numbered lists, paragraphs and bare URLs into blocks. Up to 100 blocks are written in one request. |
| **Productboard** | LIVE WITH SETUP | Invoke the configured `productboard-write` logical action, including creation/update operations supported by that function. Returns Productboard ID and URL where available. |
| **Vee internal** | FIRST-PARTY LIVE | Suggest, create a draft version or patch an active governed strategy object. Supports dry-run and validation. |
| **MRI Housing** | LIVE WITH SETUP | Execute a configured write operation through `mri-housing-execute`, using semantic input mappings. Catalogue actions include job creation, note append and document upload. |
| **Fixture public-sector channels** | FIXTURE-BACKED | Return a deterministic-shaped confirmation and generated fake record ID. |
| **Other palette channels** | DRY-RUN PASSTHROUGH | Node completes with `dryRun: true` and “not yet implemented”; no external mutation occurs. |

### Important implication

A HubSpot, Linear, Pipedrive, Jira or similar System Update node can be visually configured even when the current STAR dispatcher has no corresponding write branch. Always verify the dispatcher before claiming the update is live.

---

## 6. Autonomy case connector capability

The first-party Autonomy connector declares the following case capabilities.

### Read contract

- Get case;
- search cases;
- read case activity;
- summarise cases.

### Write contract

- create case;
- update typed properties;
- transition case;
- assign case;
- add case note;
- attach evidence;
- link execution;
- create a human task.

### Current proven Canvas action

`CreateCase` is the strongest fully wired Canvas action. It:

- selects a service-scoped published case type;
- validates the exact case-type version;
- verifies schema hash where supplied;
- resolves mappings from runtime context;
- coerces types;
- rejects missing mandatory properties;
- rejects invalid allowed values;
- supports dry-run;
- uses execution/node idempotency;
- returns the durable case and reference;
- records execution provenance.

Treat the broader connector contract as the designed native capability set, but verify individual Canvas handlers before depending on them.

---

## 7. AI and analysis

### Think

Think is live through the AI gateway. It supports provider/model configuration, system brief, variable-aware instruction, creativity and strict missing-context validation.

### Legacy Intelligence

Legacy Intelligence nodes also execute through the AI gateway but should generally be replaced with the newer Think configuration for clearer prompts and variables.

### Reporter

Reporter is live through `reporter-synthesise`. It can create destination-aware reports, including markdown, HTML, Teams/Slack-oriented structures and optional charts. It degrades to a readable source dump when synthesis fails.

### Model qualification

Model labels and gateway mappings can change. A consultant should:

- test the actual configured model in the target environment;
- capture model and prompt provenance;
- avoid promising a provider solely from the label shown in an old procedure;
- use deterministic logic for decisions that do not require AI.

---

## 8. Asset generation runtime matrix

| Asset | Status | What works | Key setup or limitation |
|---|---|---|---|
| **PowerPoint** | LIVE WITH SETUP | Generates a `.pptx` using an admin-uploaded template version, prompt, slide range and optional image URLs. Returns an asset URL. | Requires a valid template version. Test template layouts and text capacity. |
| **Gamma** | LIVE WITH SETUP | Creates a Gamma presentation. May complete immediately or suspend and resume. Returns Gamma URL and metadata. | Requires Gamma service configuration; generation may take minutes. |
| **HeyGen** | LIVE WITH SETUP | Generates avatar video asynchronously, polls status and resumes the execution. | Requires API key, allowed/default avatar and voice. Long renders may take up to the configured poll window. |
| **ElevenLabs** | LIVE WITH SETUP | Generates MP3 speech synchronously, stores it in Supabase Storage and returns a public asset URL. | Requires connected key with text-to-speech permission and a valid voice. |
| **Notion document/page** | LIVE THROUGH SYSTEM UPDATE | Creates a formatted Notion page from upstream content. | Use a Notion System Update node, not the generic Notion asset card. |
| **Word** | CATALOGUE-ONLY / PLACEHOLDER | Card and connector contract exist. | No current file-generation handler in the STAR asset dispatcher. Do not promise a `.docx`. |
| **PDF** | CATALOGUE-ONLY / PLACEHOLDER | Card and Adobe contract exist. | No current PDF asset handler in the STAR dispatcher. |
| **Synthesia** | CATALOGUE-ONLY / PLACEHOLDER | Card and connector contract exist. | No current STAR generation handler. |
| **Generic Claude/OpenAI/Gemini report assets** | PLACEHOLDER AS FILE ASSET | The AI can produce report content through Think/Reporter. | Use Reporter for content; it does not itself create a Word/PDF file. |

### Sending assets

The general working pattern is:

```text
Asset node
→ Gatekeeper where required
→ Delivery message containing {{asset.node-id.url}}
```

Teams, Slack and email reliably deliver message content. Treat the asset URL as a link unless the specific delivery function has been proven to upload an attachment.

---

## 9. Delivery runtime matrix

| Channel | Status | Working behaviour | Consultant notes |
|---|---|---|---|
| **Autonomy content library** | FIRST-PARTY LIVE | Stores generated content with execution provenance. | Useful for internal reusable outputs. |
| **Slack** | LIVE WITH SETUP | Sends message and title through `slack-messaging`. | Confirm workspace/channel integration and failure alerting. |
| **Microsoft Teams** | LIVE WITH SETUP | Sends titled content through `teams-messaging`; supports configured team/channel IDs. | Suitable for approvals and operational briefs. |
| **Email / SendGrid** | LIVE WITH SETUP | Standard or template email, recipients, CC/BCC, subject, from/reply-to and categories. | Validate sender authentication and template IDs. |
| **LinkedIn** | LIVE WITH SETUP | Publishes text or media posts through `linkedin-post`. | Runtime refuses to post unless a completed Gatekeeper exists upstream. |
| **Twilio WhatsApp** | LIVE WITH SETUP | Sends resolved message content to a configured number. | Confirm WhatsApp template/session rules and destination token. |
| **Twilio SMS** | LIVE WITH SETUP | Sends SMS with current message length handling. | Confirm sender, geography and consent. |
| **GOV.UK Notify SMS** | LIVE WITH SETUP | Sends through configured SMS template and resolved recipient. | Missing template/recipient is skipped; attempted failure is recorded. |
| **GOV.UK Notify email** | LIVE WITH SETUP | Sends through configured email template and recipient. | Configure personalisation and template. |
| **GOV.UK Notify letter** | LIVE WITH SETUP | Sends a letter using resolved address lines and template. | Address and template required. |
| **Unknown delivery channel** | DRY-RUN/PENDING | Returns `pending_delivery`. | No external communication occurs. |

### Delivery variable discipline

Delivery fails when unresolved tokens remain in the message or destination. This protects against sending raw `{{token}}` strings or messages with missing identifiers.

### Approval before publication

Use Gatekeeper before:

- LinkedIn;
- sensitive external reports;
- public statements;
- high-impact resident notifications during early rollout;
- messages based on uncertain AI analysis.

---

## 10. Payments

| Provider | Status | Behaviour |
|---|---|---|
| **GOV.UK Pay** | LIVE WITH SETUP | Creates a web or agreement payment, optionally sends the pay link through GOV.UK Notify, suspends the execution and resumes from a payment webhook. |
| Adelante, Civica Pay, Pay360 and other palette providers | NOT WIRED | The Payment node fails clearly rather than processing through the wrong provider. |

### GOV.UK Pay design checklist

- amount mode and currency expectations;
- resolved amount in pounds/pence;
- description and reference prefix;
- return URL behaviour;
- Notify template and resident destination;
- duplicate-payment prevention;
- webhook and resume deployment;
- cancellation, failure and timeout route;
- case update after payment;
- action-specific confirmation and entitlement.

---

## 11. Connection setup checklist

For every live connector:

- [ ] Correct organisation and environment selected.
- [ ] Credentials stored in the expected integration/vault path.
- [ ] Encryption key has not changed since the connection was created.
- [ ] OAuth scopes or API-key permissions cover the exact operation.
- [ ] Vendor object IDs, template IDs or parent IDs exist.
- [ ] Rate limits and retry behaviour are understood.
- [ ] Required semantic inputs are mapped.
- [ ] Output fields are documented and minimised.
- [ ] Runtime access and resident exposure are defined.
- [ ] A dry-run or safe test record is available.
- [ ] XFlow displays request, result and external identifier.
- [ ] A failure route and operational owner exist.

---

## 12. How to qualify a new connector

A connector should progress through these gates:

| Gate | Evidence |
|---|---|
| Catalogue | Objects, actions, sensitivity, auth and audit contract documented |
| Configuration | Connection and operation can be selected in the UI |
| Adapter | Edge Function or internal service translates canonical input/output |
| Executor wiring | Data Source or System Update dispatcher invokes the adapter |
| Contract tests | Required inputs, field mapping, failure and idempotency tested |
| Environment smoke test | Real read/write succeeds in a safe target environment |
| Service test | Full procedure succeeds and failure route is exercised |
| Operational approval | Security, data, service and support owners approve use |
| Production evidence | External IDs, audit and recovery are visible in XFlow/casework |

Only after the final gates should the guide status move to live.
