# 03. Procedure Canvas masterclass

The Canvas is the most important authoring surface in Autonomy. It is not merely a diagram. It is the persisted graph executed by the STAR runtime and observed through XFlow.

This module teaches how to build procedures that are legible, executable and recoverable.

---

## 1. How a Canvas runs

A procedure Canvas is a directed graph of nodes and edges.

The executor:

1. loads the persisted procedure definition;
2. flattens reusable Routine nodes into the graph;
3. topologically sorts the graph into dependency levels;
4. runs independent nodes in the same level in parallel;
5. carries outputs into the runtime context;
6. applies branch gating so non-selected routes are skipped;
7. persists each node execution;
8. suspends for supported asynchronous or approval steps;
9. resumes from persisted outputs;
10. calculates final success or failure from the node evidence.

### Design implication

Two nodes placed visually beside one another are not automatically parallel. They are parallel only when their incoming dependencies allow them to occupy the same execution level.

```text
Trigger
  ├── HubSpot read ─────┐
  ├── Linear read ──────┼── Aggregator
  └── Productboard read ┘
```

The three reads can execute concurrently. The Aggregator waits for all connected upstream nodes.

---

## 2. Node families

| Family | Purpose | Current runtime posture |
|---|---|---|
| Trigger | Start the flow and expose initial variables | Live for manual/system trigger payload and conversation trigger; provider-specific triggers depend on their integration |
| Conversation | Represent resident orchestration and transitions | Mixed: orchestration occurs before STAR execution; several Canvas nodes are markers or stubs |
| Data Source | Retrieve data | Live for selected sources; fixture or fallback for others |
| THINK | Analyse, classify, draft and transform with AI | Live with model gateway and credit controls |
| Assets | Generate files or media | Live for PowerPoint, Gamma, HeyGen and ElevenLabs; others vary |
| Logic | Branch, merge, iterate, format, pause and review | Mostly live, with important Loop and Delay constraints |
| Policy check | Evaluate approved policy decisions | Live through the policy runtime |
| System Update | Create or modify external or first-party records | Live for selected channels; fixture or dry-run for others |
| Delivery | Communicate content and asset links | Live for selected channels |
| Payment | Create and wait for a payment | GOV.UK Pay live; other providers not wired |
| End | Mark intended completion of a route | Live |

---

## 3. Variables and runtime context

Outputs are exposed to downstream nodes using variable tokens.

### Common namespaces

| Namespace | Typical token | Meaning |
|---|---|---|
| Trigger | `{{trigger.postcode}}` | Field received in the trigger payload |
| Data Source | `{{datasource.node-id.output}}` | Serialised output from a Data Source node |
| Data Source typed field | `{{datasource.node-id.property.address}}` | Canonical field where the connector exposes typed data |
| Think | `{{think.node-id.output}}` | AI content produced by a Think node |
| Asset | `{{asset.node-id.url}}` | URL of a generated asset |
| Aggregator | `{{aggregator.node-id.output}}` | Assembled content |
| Reporter | `{{report.node-id.payload}}` | Structured or rendered report output |
| System Update | `{{systemUpdate.node-id.pageUrl}}` | Result of a write, for example a Notion page URL |
| Loop | `{{currentItem.field}}` and `{{currentIndex}}` | Current collection item and index inside a Loop |
| Upstream fallback | `{{upstream_output}}` | Most recent AI or assembled content |

The interface normally creates pills for these values. The executor resolves the underlying token.

### Strict resolution

Think and Delivery nodes fail when required tokens remain unresolved. This is deliberate. It is safer to stop with `MISSING_CONTEXT` than to allow AI to invent missing records, identifiers or facts.

### Builder discipline

- Name nodes clearly; token pickers and XFlow become easier to understand.
- Connect every referenced node upstream of the consumer.
- Do not copy raw node IDs between procedures without checking them.
- Prefer typed connector fields over parsing a large JSON string in the prompt.
- Use Data Formatter to reduce wide records before sending them to AI.
- Inspect the resolved prompt in XFlow when output is surprising.

---

## 4. Triggers

### Manual and system trigger

A trigger payload is spread into the `trigger` namespace. This is suitable for manual tests, webhooks and other invocations that can supply structured fields.

### Conversation trigger

The conversation orchestrator supplies captured resident facts in the trigger payload. The operational procedure can then use them through `{{trigger.field}}` tokens.

### Trigger design checklist

- What event starts the procedure?
- Can the same event be delivered twice?
- What is the idempotency key?
- Which fields are guaranteed?
- Which fields are personal or sensitive?
- What happens when a mandatory field is absent?
- Does the event identify an organisation and service area?
- Does the flow need to create a case immediately?

The executor prevents duplicate concurrent executions for the same STAR, but a service still needs an event-level idempotency design for external writes.

---

## 5. Data Sources

Use a Data Source node to retrieve information, not to perform an update.

Configure:

- source or connector;
- object/domain;
- conditions and lookback;
- maximum records;
- semantic input mappings;
- required inputs;
- output fields;
- runtime purpose.

### Multi-source design

Read independent sources in parallel and combine them later.

```text
Trigger
  ├── CRM data
  ├── delivery backlog
  ├── product roadmap
  └── resident/system record
        ↓
Data Formatters
        ↓
Aggregator or Reporter
```

Do not daisy-chain independent reads. It increases latency and suggests a dependency that does not exist.

The exact live Data Sources are listed in the runtime matrix.

---

## 6. THINK nodes

A Think node is a controlled AI reasoning or content-generation step.

### Configure five things

1. **System brief**: the role, boundaries and output standard.
2. **Instruction**: the specific task, including variable pills.
3. **Provider/model**: choose based on complexity, latency and cost.
4. **Creativity**: lower for extraction and classification; higher for drafting.
5. **Failure route**: decide whether a failed or low-confidence result stops, retries or enters review.

### Good instruction pattern

```text
Using:
- {{datasource.crm.records}}
- {{datasource.delivery.records}}
- {{datasource.roadmap.records}}

Identify the five material delivery risks for the next 30 days.
For each risk provide evidence, impact, owner and recommended action.
Do not infer a fact that is absent from the source data.
Return structured markdown suitable for an executive report.
```

### Use AI for

- synthesis across sources;
- classification where rules are not readily enumerable;
- summarisation;
- drafting resident or staff content;
- extracting themes;
- report narratives;
- translating structured evidence into an accessible explanation.

### Do not use AI for

- explicit numeric thresholds;
- permission decisions;
- identity or entitlement checks;
- policy publication;
- irreversible writes without review;
- calculations that can be deterministic;
- inventing vendor fields.

### Human correction loop

A Gatekeeper rejection can route back to a selected upstream node. The rejection reason is injected into the AI prompt on the retry. Wire the rejected edge deliberately; otherwise the runtime uses a broader legacy reset of AI, asset and delivery nodes.

---

## 7. Conditions and Router

### Conditions

Use Conditions for a true/false branch.

Examples:

```text
{{trigger.amount}} > 50000
{{datasource.mri.balance}} < 0
{{trigger.immediate_danger}} == true
```

The evaluator supports comparisons, equality, presence and simple string inclusion.

### Router

Use Router for several named outcomes. Structured branches are evaluated in order; the first match wins, otherwise the default branch runs.

Examples:

- emergency / urgent / standard / otherwise;
- EMEA / AMER / APAC / otherwise;
- eligible / more evidence / manual review / ineligible.

Router supports numeric, text, date, collection and presence operators, including ranges and recent-date tests.

### Agentic branching

Conditions and Router can also use an AI-assisted prompt. The runtime sends a context snapshot to an agentic condition evaluator and receives a boolean result and reasoning.

Use agentic mode only where:

- semantic judgement is necessary;
- evidence is supplied;
- the consequence is proportionate;
- a false or failed evaluation has a safe route;
- important decisions can be reviewed.

For policy or access, use Policy checks and deterministic controls instead.

---

## 8. Policy checks

A Policy check references a target decision from the approved Train model.

At runtime it calls the policy evaluator with:

- organisation;
- execution;
- policy/decision key;
- accumulated runtime context.

The output includes:

- allow, deny or needs-review decision;
- reason;
- pinned policy pack and model;
- rules evaluated;
- source references;
- missing facts;
- decision outputs.

### Current branch behaviour

The current Canvas has two source routes. `allow` continues. Both `deny` and `needs_review` currently take the conservative non-allow route. Design that branch to create a genuine human review or safe exception path.

### Builder rule

Do not manually reproduce approved policy logic in a free-text AI prompt. Use the Policy check and make its required facts available upstream.

---

## 9. Human in the Loop

The Gatekeeper node supports:

- **Auto**: continue without a pause;
- **Approve/Review**: persist an approval wait and suspend the execution;
- notification to Teams or Slack where configured;
- reviewer rationale;
- rejection and upstream retry.

### Use it for

- legally material judgement;
- externally published content;
- high-impact system updates;
- ambiguous policy outcomes;
- early deployment assurance;
- quality sampling.

### Configure the operating model

A Gatekeeper is incomplete unless you know:

- which team receives it;
- who may approve;
- response SLA;
- what evidence is shown;
- what approval means;
- what rejection does;
- what happens if no one responds.

A Canvas pause without an operational queue is a service outage designed in advance.

---

## 10. Aggregator

Aggregator has two useful modes.

### Content Assembler

Configure rows containing text and variable segments, with separators such as a horizontal rule, newline, bullet or no separator. Unresolved rows are dropped rather than leaked into delivery.

Use this to create a deterministic combined briefing:

```text
# Customer risk
{{think.customer-risk.output}}

---

# Delivery risk
{{think.delivery-risk.output}}
```

### Edge merge

For older nodes without rows, Aggregator concatenates content from its actual incoming, non-skipped branches.

### What Aggregator does not do

- It does not calculate totals.
- It does not deduplicate records.
- It does not semantically reconcile contradictions.
- It does not automatically parse arbitrary objects.

Use Data Formatter for selection and shape changes, or Think/Reporter for synthesis.

---

## 11. Data Formatter

Data Formatter has two main uses.

### Extract specific data

Select fields from an upstream record collection. The output remains a collection but contains only the chosen fields.

This reduces:

- prompt size;
- accidental sensitive-field exposure;
- irrelevant context;
- downstream mapping complexity.

### Message template

Create a text or JSON-like payload using variable tokens.

Example:

```json
{
  "case_reference": "{{systemUpdate.create-case.reference}}",
  "property": "{{datasource.mri.property.address}}",
  "route": "{{policy-route.decision}}"
}
```

Data Formatter is not a scripting environment. Use explicit graph logic or a Think node for more complex transformations.

---

## 12. Reporter

Reporter turns upstream data into an audience-aware, destination-aware report.

It can:

- accept one source or bundle several incoming sources;
- use a report objective;
- target an audience such as executive or operational;
- choose a format automatically from the next Delivery or System Update node;
- render markdown, HTML, Slack blocks, Teams cards or Mermaid-oriented content;
- create chart URLs where supported;
- expose structured output through the `report` namespace;
- degrade to a readable payload dump if synthesis fails.

### Reporter versus Think

Use **Think** when you need a reasoning step that will feed further decisions or assets.

Use **Reporter** when the primary outcome is a consumable report adapted to a destination.

A common pattern is:

```text
Several Data Sources
→ Data Formatters
→ Reporter
→ Gatekeeper
→ Teams and Email
```

---

## 13. Loop

Loop reads an upstream array from a node's `records` or `data` field. It exposes:

- `{{currentItem}}`;
- `{{currentItem.field}}`;
- `{{currentIndex}}`.

It caps iterations at 100 and records success and failure per item.

### Working use today

The runtime genuinely executes Think or legacy Intelligence nodes once per item. This is useful for:

- classifying each case or CRM record;
- drafting a personalised summary per record;
- scoring or extracting information per item;
- producing an iteration result set for later synthesis.

### Important limitation

Non-AI nodes directly connected as Loop body nodes currently persist pass-through iteration records rather than performing their full normal external action. Therefore, do **not** rely on the current Loop to send one email, create one ticket or update one system record per item.

For now:

1. use Loop for per-item AI processing;
2. inspect the iteration outputs;
3. aggregate or report after the Loop;
4. use a single governed downstream write/delivery;
5. treat per-item external action as a follow-on runtime enhancement.

This is stricter than the older logic-node guide and reflects the current executor.

---

## 14. Delay and asynchronous waits

### Delay node

The current Delay handler is suitable only for short execution pauses. It records the configured minutes, but actual in-function waiting is bounded and not a durable hours-or-days scheduler.

Do not use Delay for:

- a 24-hour resident chase;
- a statutory deadline;
- an appointment wait;
- long-running external callbacks.

### Durable asynchronous patterns

Use capabilities that explicitly suspend and resume the execution, such as:

- Gatekeeper approval;
- HeyGen generation;
- Gamma generation;
- GOV.UK Pay;
- provider callbacks with a wired resume function.

The database now contains durable procedure wait-state contracts for resident answers, evidence, assurance, human review, connector callbacks, payments, appointments and scheduled time. Full operational wiring for every wait type is not yet complete.

---

## 15. Routine nodes

A Routine groups a reusable subgraph. The executor flattens Routine contents into the parent DAG and records parent-child node relationships for XFlow.

Use Routines for stable repeated patterns such as:

- retrieve and verify property context;
- create case and link execution;
- prepare and approve an executive report;
- send a governed multi-channel confirmation.

### Routine design rules

- Keep inputs and outputs explicit.
- Avoid hidden dependencies on a node outside the Routine.
- Give internal nodes meaningful names.
- Do not create deeply nested Routines; flattening is bounded.
- Test the Routine in more than one parent procedure.
- Version changes carefully because many services may depend on the pattern.

---

## 16. System updates

A System Update node performs a write or action. Configure:

- connector/channel;
- object/domain;
- logical action;
- semantic input mappings;
- dry-run;
- intent and expected effect;
- recovery behaviour.

Before enabling a write, answer:

1. Is the runtime handler real?
2. Is the operation idempotent?
3. Does it require approval?
4. What is the external identifier?
5. How is a partial failure recovered?
6. What data may be written?
7. What evidence will be stored?
8. Does the case need updating too?

The current live and fixture-backed System Updates are listed in the connector module.

---

## 17. Assets and Delivery

An Asset node creates something. A Delivery node communicates content or a link.

```text
Think or Reporter
→ PowerPoint asset
→ Gatekeeper
→ Teams message containing {{asset.deck.url}}
```

A generated file is not automatically attached to every delivery channel. The reliable general pattern is to put the generated asset URL in the message body.

For LinkedIn, the runtime requires evidence of a completed Gatekeeper before it will publish.

---

## 18. Execution recovery

### Cached completion

Completed node outputs are reused when an execution resumes. The runtime reconstructs namespaces such as `datasource`, `think` and `asset` so downstream tokens still resolve.

### Step retry

A retry resets the selected node and its descendants. Earlier successful nodes remain cached.

### Approval rejection

A wired rejected edge can reset a targeted upstream route. Use this for controlled redrafting.

### Failure design

A consultant should decide whether each failure:

- stops the execution;
- uses a fallback branch;
- retries;
- creates a case task;
- requires human review;
- continues with reduced functionality;
- sends an operational alert.

Do not depend on generic “continue anyway” behaviour for sensitive writes.

---

## 19. Canvas review checklist

- [ ] The outcome and completion condition are clear.
- [ ] Every node has a meaningful label.
- [ ] Independent reads are parallelised.
- [ ] Variables resolve only from connected ancestors.
- [ ] Deterministic rules are not delegated unnecessarily to AI.
- [ ] Policy decisions use Policy checks.
- [ ] Non-allow policy routes reach genuine review or safe failure.
- [ ] Sensitive writes have approval and recovery where needed.
- [ ] Connector status has been checked against the runtime matrix.
- [ ] Loop is not being used for unsupported per-item external writes.
- [ ] Delay is not being used as a durable scheduler.
- [ ] Stub conversation nodes are not being presented as real interactions.
- [ ] Case creation captures continuing work.
- [ ] Asset links are mapped into delivery content.
- [ ] Branches have explicit names and otherwise routes.
- [ ] XFlow will contain enough information to explain the result.
