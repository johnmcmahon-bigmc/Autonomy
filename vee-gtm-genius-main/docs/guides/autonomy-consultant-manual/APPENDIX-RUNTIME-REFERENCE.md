# Appendix: runtime reference

Use this appendix during workshops and Canvas builds. The detailed explanations and limitations remain in the main modules.

---

## A. Node runtime reference

| Node | Primary output | Status | Important boundary |
|---|---|---|---|
| Trigger | Trigger payload | LIVE | Provider-specific source still requires its integration |
| Conversation Trigger | Captured resident fields | LIVE | Invoked by the conversation orchestrator |
| Intent Router | Delegated trace | MARKER | Intent already routed before STAR execution |
| Capture / Clarify | Delegated trace | MARKER | Progressive capture occurs before STAR execution |
| Procedure Invocation | Delegated trace | MARKER | Does not currently start a child execution inside STAR |
| Conversation Handback | Stub trace | STUB | Does not contact/wait for resident |
| Conversation Escalation | Stub trace | STUB | Does not transfer responsibility to a team |
| Data Source | Records/canonical data | MIXED | Check connector runtime matrix |
| Think | AI content | LIVE WITH SETUP | Fails unresolved tokens; model gateway required |
| Legacy Intelligence | AI content | LIVE WITH SETUP | Prefer Think for new procedures |
| Policy check | Decision/evidence/branch | LIVE | Needs review currently takes non-allow route |
| Conditions | Boolean/branch | LIVE | Use for explicit deterministic tests |
| Router | Named branch | LIVE | First matching branch, otherwise fallback |
| Agentic Condition/Router | AI boolean and reasoning | LIVE WITH SETUP | Not for permission or binding policy |
| Aggregator | Assembled content | LIVE | Joins content; does not calculate/deduplicate |
| Data Formatter | Selected records or formatted text | LIVE | Not a general scripting engine |
| Reporter | Destination-aware report | LIVE WITH SETUP | Degrades to source dump on synthesis failure |
| Loop | Iteration results | PARTIAL LIVE | Full per-item execution only for Think/legacy AI body nodes |
| Delay | Recorded delay | SHORT-PAUSE ONLY | Not durable for hours/days |
| Routine | Flattened subgraph | LIVE | Keep inputs/outputs explicit; bounded nesting |
| Gatekeeper | Approval wait/result | LIVE | Requires real operator/queue and resume route |
| Autonomy CreateCase | Case/reference | FIRST-PARTY LIVE | Selected published case schema is revalidated |
| Notion System Update | Page ID/URL | LIVE WITH SETUP | Creates page; parent must be shared |
| Productboard System Update | External result | LIVE WITH SETUP | Test the configured logical action |
| Vee System Update | Governed suggestion/version/patch | FIRST-PARTY LIVE | Write mode and validation matter |
| MRI System Update | Canonical response | LIVE WITH SETUP | Customer operation and mappings required |
| Other System Update | Dry-run note or fixture | MIXED | Check output for `fixture` or `dryRun` |
| PowerPoint Asset | Asset URL | LIVE WITH SETUP | Template version required |
| Gamma Asset | Presentation URL | LIVE WITH SETUP | May suspend/resume |
| HeyGen Asset | Video URL | LIVE WITH SETUP | Async; avatar/voice/API key required |
| ElevenLabs Asset | MP3 URL | LIVE WITH SETUP | Public storage URL; validate sensitivity |
| Word Asset | Placeholder | NOT LIVE | No `.docx` generator in current dispatcher |
| PDF Asset | Placeholder | NOT LIVE | No PDF generator in current dispatcher |
| Synthesia Asset | Placeholder | NOT LIVE | No current generation handler |
| GOV.UK Pay | Payment ID/link | LIVE WITH SETUP | Suspends until webhook resume |
| Slack Delivery | Delivery result | LIVE WITH SETUP | Integration required |
| Teams Delivery | Delivery result | LIVE WITH SETUP | Integration and optional team/channel IDs |
| Email Delivery | Message ID | LIVE WITH SETUP | SendGrid connection/templates |
| LinkedIn Delivery | Post result | LIVE WITH SETUP | Completed Gatekeeper required |
| WhatsApp/SMS Delivery | Message result | LIVE WITH SETUP | Twilio integration/destination |
| GOV.UK Notify | Per-channel results | LIVE WITH SETUP | SMS/email/letter templates and recipients |
| Content Library | Registered item | FIRST-PARTY LIVE | Stores content, not necessarily a file |
| End | Completion marker | LIVE | Does not replace case completion obligations |

---

## B. Current live connector summary

| Capability | Read | Write/action | Delivery/asset |
|---|---:|---:|---:|
| HubSpot | Yes: deals, contacts, companies | No current STAR write | No |
| Linear | Yes: issues, projects, cycles, initiatives | No current STAR write | No |
| Productboard | Yes: multiple product objects | Yes through productboard-write | No |
| Vee internal | Yes | Yes | Content library |
| MRI Housing | Yes, configured operations | Yes, configured operations | No |
| Autonomy cases | Casework UI and native services | CreateCase proven in Canvas | Case references |
| Notion | No proven STAR read | Create page | Page URL |
| Slack | No procedure Data Source | No record write | Message |
| Teams | No procedure Data Source | No record write | Message |
| SendGrid | No procedure Data Source | No record write | Email |
| Twilio | No general message read in STAR | No system-record write | WhatsApp/SMS |
| GOV.UK Notify | No read | No system-record write | SMS/email/letter |
| LinkedIn | No read | Publish after approval | Post |
| GOV.UK Pay | Payment creation/status workflow | Create payment | Pay link/receipt flow |
| PowerPoint | Template read is internal to generator | Generate presentation | Asset URL |
| Gamma | Generation service | Generate presentation | Asset URL |
| HeyGen | Generation/status service | Generate video | Asset URL |
| ElevenLabs | Voice generation service | Generate speech | MP3 URL |
| NEC Housing | Fixture | Fixture | No |
| CJS Common Platform | Fixture | Fixture | No |
| Witness Management | Fixture | Fixture | No |
| Victim Support CRM | Fixture | Fixture | No |

---

## C. MRI Housing catalogue domains

The customer-specific adapter determines exact operations. The connector contract currently models:

### Read domains

- Resident;
- Tenancy;
- Property;
- Asset;
- Rent Account;
- Rent Transaction;
- Job Order;
- Job Note;
- Document.

### Write domains

- Job Order;
- Job Note;
- Document.

### Named actions

- Read Resident/Tenancy;
- Read Property;
- Read Rent Account;
- Read Rent Transactions;
- Read Job;
- Create Job Order;
- Append Note;
- Upload Document.

Always confirm the operation is implemented and permitted in the target AccuServ/MRI environment.

---

## D. Autonomy case contract

### Native reads declared

- GetCase;
- SearchCases;
- ReadCaseActivity;
- SummariseCases.

### Native writes declared

- CreateCase;
- UpdateCaseProperties;
- TransitionCase;
- AssignCase;
- AddCaseNote;
- AttachEvidence;
- LinkExecution;
- CreateHumanTask.

`CreateCase` is the currently proven typed Canvas action. Verify the runtime path before using the other declared actions as procedure nodes.

---

## E. Variable token reference

| Output | Token pattern |
|---|---|
| Trigger field | `{{trigger.field_name}}` |
| Data Source full output | `{{datasource.node-id.output}}` |
| Data Source field | `{{datasource.node-id.field_name}}` |
| Think output | `{{think.node-id.output}}` |
| Aggregated content | `{{aggregator.node-id.output}}` |
| Reporter payload | `{{report.node-id.payload}}` |
| Asset URL | `{{asset.node-id.url}}` |
| Notion page URL | `{{systemUpdate.node-id.pageUrl}}` |
| Created case reference | `{{systemUpdate.node-id.reference}}` |
| Loop item field | `{{currentItem.field_name}}` |
| Loop index | `{{currentIndex}}` |
| Latest upstream content | `{{upstream_output}}` |

The actual node identifier is procedure-specific. Use the variable picker instead of typing tokens where possible.

---

## F. Assurance reference

### Identity levels

| Level | Meaning |
|---|---|
| I0 | Anonymous |
| I1 | Context established |
| I2 | Person/relationship matched |
| I3 | Verified person or trusted contact |
| I4 | Strongly verified identity |

### Claim types

- identity;
- contact;
- relationship;
- resource binding;
- action confirmation.

### Runtime access results

| Result | Meaning |
|---|---|
| allow | All requirements satisfied |
| allow_filtered | Capability allowed, prohibited/unpermitted fields removed |
| step_up | Additional identity, relationship or resource proof required |
| human_review | A person must decide or assist |
| deny | Capability must not run |

---

## G. Quick design decision table

| Need | Preferred node/capability |
|---|---|
| Explicit yes/no rule | Conditions |
| Several explicit routes | Router |
| Governed policy decision | Policy check |
| Semantic analysis | Think |
| Destination-ready report | Reporter |
| Join several text outputs | Aggregator |
| Restrict record fields | Data Formatter |
| Per-item AI processing | Loop + Think |
| Human approval | Gatekeeper |
| Long-running operational work | Autonomy case and task |
| Generate deck | PowerPoint or Gamma |
| Generate video | HeyGen |
| Generate audio | ElevenLabs |
| Create internal knowledge page | Notion System Update |
| Resident SMS/email/letter | GOV.UK Notify |
| General email | SendGrid Delivery |
| Team alert | Teams or Slack Delivery |
| Public social post | Gatekeeper + LinkedIn |
| Payment | GOV.UK Pay |
| Hours/days wait | Do not use current Delay; implement/wire durable wait pattern |
| Ask resident after invocation | Do not rely on Handback stub; capture earlier or use case-led follow-up |

---

## H. Pre-publish red flags

Stop and review when any of these are present:

- a required route contains a stub node;
- a production claim depends on fixture output;
- a System Update returns `dryRun: true` without a deliberate dry-run design;
- a sensitive connector has no access/entitlement design;
- a Loop contains external-action nodes expected to run per item;
- Delay is configured for a long wait;
- unresolved tokens appear in preview/debug output;
- policy needs-review is routed to automatic continuation;
- a Gatekeeper has no owner;
- a service obligation has no durable case;
- Word/PDF/Synthesia output is promised without a real adapter;
- asset links are not included in delivery;
- LinkedIn has no upstream approval;
- the release record omits policy, Canvas, case or Resident Experience versions.
