# 06. Advanced build patterns

This module turns the node reference into reusable solution patterns. Each pattern includes a practical Canvas shape, configuration decisions, current runtime boundaries and testing expectations.

---

## Pattern 1: Multi-system executive briefing

### Outcome

Create an evidence-backed weekly briefing from CRM, delivery and product data; obtain approval; generate a PowerPoint deck; distribute the result through Teams and email.

### Working Canvas

```text
Scheduled/manual trigger
  ├── HubSpot Data Source
  │     └── Data Formatter: deal fields
  ├── Linear Data Source
  │     └── Data Formatter: delayed/high-priority work
  └── Productboard Data Source
        └── Data Formatter: roadmap changes
                ↓
             Reporter
                ↓
     Think: decisions and actions
                ↓
        Human in the Loop
          ├── approved
          │      ├── PowerPoint Asset
          │      │       ├── Teams Delivery
          │      │       └── Email Delivery
          │      └── Notion System Update
          └── rejected
                 └── Think: revise using feedback
```

### Build steps

1. Configure each live Data Source independently.
2. Restrict the read to the relevant reporting period.
3. Use Data Formatter to select only fields needed by the report.
4. Connect the three formatted branches to Reporter.
5. Define the report objective, audience and data density.
6. Use Think after Reporter only where an additional decision/action layer is needed.
7. Add Gatekeeper in Approve mode.
8. Wire rejection back to Think, not to the trigger.
9. Configure a PowerPoint template version and slide range.
10. Include `{{asset.powerpoint-node.url}}` in Teams and email content.
11. Optionally create a Notion page containing the approved narrative.
12. Inspect XFlow for source counts, resolved prompts, report output, approval and asset URL.

### Consultant notes

- The three reads can run in parallel.
- PowerPoint generation is live; Microsoft Word file generation is not currently live.
- To deliver a “report” today, use Reporter content in email/Teams, a Notion page, Gamma or PowerPoint.
- Do not claim that the email contains a binary attachment unless the delivery has been explicitly proven; send the generated URL.
- LinkedIn can replace one delivery branch, but it requires completed human approval.

### Minimum tests

- no CRM records;
- one source fails;
- unresolved field token;
- Reporter degradation;
- approval rejected and revised;
- invalid PowerPoint template;
- Teams succeeds and email fails;
- generated URL appears in the message.

---

## Pattern 2: Per-record AI classification with Loop

### Outcome

Classify or summarise each item in an upstream collection and then produce a consolidated result.

### Working Canvas

```text
Data Source returning records
        ↓
      Loop
        ↓ body
Think: classify {{currentItem}}
        ↓
Loop result
        ↓
Reporter or Think: summarise all iteration results
        ↓
Gatekeeper
        ↓
Delivery
```

### Suitable uses

- classify CRM deals by risk;
- summarise each issue in a delivery backlog;
- extract a theme from each customer-feedback item;
- draft a short case synopsis per record;
- assess each item against a non-binding analytical rubric.

### Configuration

- set a safe maximum iteration count;
- define skip or stop behaviour for item errors;
- reference the current item explicitly;
- keep the per-item prompt short;
- use a lower-cost model for repetitive classification where appropriate;
- aggregate iteration evidence before the final report.

### Critical current limitation

Only Think/legacy Intelligence nodes receive full per-item execution inside the current Loop handler. A System Update, Delivery or other non-AI body node is persisted as a pass-through iteration record rather than performing its normal external action.

Therefore the following pattern is **not yet valid**:

```text
Loop every case
→ send one email per case
→ update one external record per case
```

Use Loop for per-item analysis and perform a single downstream governed action, or build the required iterative external-action runtime before relying on it.

---

## Pattern 3: Housing hazard intake and operational creation

### Outcome

Accept a damp and mould report, assess immediate danger, retrieve property context, create a case, create or update work in MRI and notify the resident.

### Working Canvas

```text
Conversation Trigger
        ↓
Conditions: immediate danger?
  ├── true → Policy check / emergency route → Human review or emergency action
  └── false
          ↓
MRI Data Source: property/tenancy/job context
          ↓
Policy check: determine route
  ├── continue
  │      ↓
  │  Autonomy CreateCase
  │      ↓
  │  MRI System Update: configured job/note operation
  │      ↓
  │  GOV.UK Notify
  │      ↓
  │     End
  └── needs review
         ↓
     Gatekeeper or case task
```

### Design decisions

- Can a report be accepted with address/UPRN only?
- Which MRI operation is available in the target environment?
- Which facts are collected before procedure invocation?
- Which vulnerability data may be retrieved, used internally, confirmed or displayed?
- What creates the statutory/service clock?
- What is the emergency fallback outside operating hours?
- Which reference should be shown to the resident?
- What happens if MRI is unavailable after the Autonomy case is created?

### Recommended transaction order

Where case continuity matters, create the Autonomy case before the external job. Then:

- write the case reference into the job where supported;
- write the external job ID back to the case through an available case action or staff process;
- route MRI failure to an operational task rather than losing the resident report.

### Current boundaries

- MRI read/write adapter is real, but operation availability is customer-specific.
- Runtime capability gateway is not yet universally called by STAR.
- Conversation Handback and Escalation are stubs.
- Collect required evidence before invocation or use a case-led manual follow-up today.

---

## Pattern 4: Governed public communication

### Outcome

Analyse data, draft a public update, require accountable approval and publish through LinkedIn and internal channels.

### Canvas

```text
Data Sources
→ Reporter
→ Think: public wording
→ Gatekeeper: Approve
   ├── approved → LinkedIn Delivery
   │             ├── Teams copy
   │             └── Content Library
   └── rejected → Think revision
```

### Why this works

LinkedIn delivery checks the execution evidence for a completed Gatekeeper. It will refuse to post without one.

### Controls

- provide source evidence to the approver;
- define permitted claims and prohibited wording;
- avoid personal data;
- use a named owner and review SLA;
- store the final approved content;
- test media URL resolution if posting an image/video;
- define what happens when LinkedIn fails after internal delivery succeeds.

---

## Pattern 5: Payment journey with GOV.UK Pay

### Outcome

Create a governed payment, send the resident a secure pay link and resume the procedure after payment status changes.

### Canvas

```text
Conversation Trigger
→ retrieve/bind account
→ Policy/access checks
→ Payment: GOV.UK Pay
→ [execution suspends]
→ payment webhook resumes
→ System Update or case transition
→ GOV.UK Notify receipt/next steps
→ End
```

### Configuration

- fixed or variable amount;
- amount token and unit;
- description;
- reference prefix;
- web or agreement payment type;
- Notify channel, template and recipient;
- success, failure and cancellation routes;
- case/account identifiers;
- action confirmation.

### Security design

Strong identity alone may be insufficient. Bind the exact rent, tax, invoice or service account before creating the payment.

### Current boundaries

Only GOV.UK Pay is wired. Other payment-provider cards fail clearly. The pay-link notification is best-effort; a payment may exist even when Notify delivery fails, so create an operational recovery route.

---

## Pattern 6: AI-generated presentation and video pack

### Outcome

Use one approved source analysis to create a deck, video and audio version, then distribute links.

### Canvas

```text
Data Sources
→ Think: canonical narrative and script
→ Gatekeeper
   ├── PowerPoint Asset
   ├── HeyGen Asset
   └── ElevenLabs Asset
          ↓
      Aggregator: build link pack
          ↓
      Teams and Email
```

### Design principles

- Produce one canonical approved narrative before generating formats.
- Keep PowerPoint prompt, HeyGen script and ElevenLabs script separate where their needs differ.
- Use an Aggregator row for each generated asset URL.
- Drop or visibly flag a failed optional asset rather than blocking every channel where the service permits degradation.
- Remember HeyGen suspends and resumes; downstream nodes run only after completion.
- ElevenLabs stores audio in the `documents` bucket and returns a public URL. Confirm this exposure model is acceptable for the content.

### Not currently available

A single flow cannot yet create a native Word document or PDF file using the generic Word/PDF asset cards. Use PowerPoint, Gamma, Notion, Reporter content or an externally implemented file adapter.

---

## Pattern 7: Resident request to case and staff queue

### Outcome

Accept a request, perform initial automation, then place unresolved work into a durable staff-owned case.

### Canvas

```text
Conversation Trigger
→ validate minimum facts
→ Data Source(s)
→ Policy check
→ Autonomy CreateCase
→ Gatekeeper when immediate approval is needed
→ working notification channel
→ End
```

### Case design

Include:

- reason for human work;
- evidence already gathered;
- policy decision and source evidence;
- external identifiers;
- resident contact preference;
- deadline;
- assigned team;
- next action.

### Why case-first matters

Conversation Escalation is currently a stub. A real case and task is a safer operational hand-off than relying on a visual escalation node.

---

## Pattern 8: Deterministic eligibility and exception routing

### Outcome

Apply explicit service rules and route only ambiguous cases to AI or people.

### Canvas

```text
Trigger/facts
→ Conditions: mandatory facts present?
   ├── no → fail/collect before invocation
   └── yes
        ↓
Router: explicit eligibility thresholds
   ├── eligible → continue
   ├── ineligible → clear response/case outcome
   └── ambiguous → Think analysis → Gatekeeper
```

### Principle

Use deterministic rules first. AI is the exception processor, not a replacement for known eligibility logic.

### Test every boundary

For a threshold of £50,000, test:

- £49,999.99;
- £50,000;
- £50,000.01;
- missing value;
- invalid string;
- negative value;
- different currency or unit where relevant.

---

## Pattern 9: Multi-channel resident confirmation

### Outcome

Send a confirmation using the resident's permitted channel and ensure failure is visible.

### Canvas

```text
Case/System Update
→ Router: preferred channel
   ├── SMS → GOV.UK Notify or Twilio SMS
   ├── Email → GOV.UK Notify or SendGrid
   ├── WhatsApp → Twilio WhatsApp
   ├── Letter → GOV.UK Notify letter
   └── Otherwise → case task/manual contact
```

### Design decisions

- Is the channel verified?
- Is consent or preference stored?
- Which template applies?
- Does the message include sensitive information?
- Does the runtime have the destination value?
- What happens on permanent failure?
- Is a case event or task created?

Do not send a rent balance or sensitive case details merely because a mobile number exists in the trigger.

---

## Pattern 10: Reusable service Routine

### Outcome

Standardise a repeated governed pattern across procedures.

### Example Routine: Create and confirm case

```text
Inputs
- service area
- case type
- title, summary and properties
- resident destination

Internal nodes
- Autonomy CreateCase
- Data Formatter: completion content
- GOV.UK Notify

Outputs
- case ID
- reference
- notification result
```

### Routine governance

- document its input and output contract;
- avoid references to parent-specific node IDs;
- test missing mappings;
- version and communicate changes;
- keep nested Routine depth low;
- ensure XFlow groups internal nodes under the wrapper.

---

## Pattern 11: Safe degraded service

### Outcome

Continue to deliver a useful result when an optional capability fails, without hiding the failure.

### Example

```text
Core report content
→ Gatekeeper
→ PowerPoint Asset
   ├── success → Teams with deck link
   └── failure → Teams with approved text report and “deck unavailable” note
```

### Rules

- Only degrade optional features.
- Never degrade access control, identity, policy or mandatory case creation silently.
- Persist warnings.
- Tell operators what was omitted.
- Create a recovery task where the missing element matters later.

---

## Pattern 12: Controlled improvement from a failed run

### Outcome

Fix a procedure using execution evidence rather than guesswork.

### Method

1. Open the failed execution in XFlow.
2. Identify the first failed node, not only the final status.
3. Inspect input snapshot and resolved variables.
4. Determine whether the failure is configuration, missing context, permission, vendor error, policy or code.
5. Correct the draft procedure or connector setup.
6. Retry from the failed step where safe.
7. Confirm descendants rerun and earlier successful nodes remain cached.
8. Add the scenario to regression evidence.
9. Publish a new version rather than silently altering live behaviour.

---

## Anti-pattern catalogue

| Anti-pattern | Why it fails |
|---|---|
| One giant Think prompt containing every system record | Expensive, hard to explain and likely to expose irrelevant fields |
| Sequential independent data reads | Unnecessary latency |
| Loop with external write node per item | Non-AI body nodes do not perform their full external action today |
| Delay for a 24-hour reminder | Delay is not a durable long-duration scheduler |
| Connector card treated as proof of integration | Many are catalogue/configuration-only |
| Word/PDF asset promised to a client | File handlers are not currently wired |
| Conversation Escalation used as staff transfer | It is a stub |
| Policy copied into AI prompt | Loses deterministic provenance and governance |
| Strong identity used as cross-service entitlement | Does not prove account/claim/property relationship |
| LinkedIn without Gatekeeper | Runtime rejects the post |
| Asset generated but URL not mapped into delivery | Recipient receives no useful output |
| External write before durable case creation | A partial failure can lose operational continuity |
