# PRD 03: Journey Performance and Sparklines

**Status:** Implementation-ready  
**Depends on:** Published versioned Resident Experience, conversation sessions/tasks/events, Service submission/Procedure invocation events  
**Primary surfaces:** Service Builder → Resident Experience, journey-level monitoring

## 1. Problem

Resident Experience is currently designed and published without a concise operational view of how the live journey performs.

A service owner needs to know whether the experience is actually reducing resident effort and successfully reaching the Procedure boundary, not merely whether it passed design-time readiness checks.

The product therefore needs journey-level monitoring that can answer:

- How many residents start and complete the journey?
- How long does completion take?
- Where is automation reducing effort?
- How often does AI need clarification?
- How often are connector-backed interactions successful versus falling back?
- How often does the journey require human support?
- Does submission successfully start the linked Procedure?
- Did performance change after a new Resident Experience version was published?

The initial implementation should remain compact. It should not become a full BI product and should not introduce per-step analytics or Step Intelligence yet.

## 2. Outcome

Every published Resident Experience exposes a small, trustworthy **Journey performance** area with:

- headline performance measures;
- small trend sparklines;
- date-range and version context;
- enough supporting measures to diagnose material changes;
- no fabricated data and no unnecessary resident content in telemetry.

The default authoring experience remains focused on design. Monitoring should be visible but secondary, for example as a compact performance strip near the journey header and an expandable Journey performance section.

## 3. Scope boundary

### Included in this increment

- journey-level metrics;
- sparklines/trends;
- version-aware performance;
- channel filtering where the runtime records channel;
- automation/connector/human-hand-off measures;
- Procedure-start reliability;
- privacy-conscious structured telemetry;
- operational empty states and data-quality indicators.

### Explicitly deferred

- per-step conversion funnels;
- per-step success, confidence, escalation or timing analytics;
- Step Intelligence analytics drawer;
- arbitrary drill-down to raw resident conversation content;
- cohort-builder/BI functionality;
- causal claims about why a metric changed;
- automatic production optimisation of the journey without designer approval.

## 4. Headline journey metrics

Show four primary cards with a current value and sparkline for the selected period.

Recommended defaults:

1. **Completion rate**
   - completed Resident Experience sessions / eligible started sessions;
   - display percentage and daily/weekly sparkline.

2. **Median completion time**
   - median elapsed time from journey start to completed resident submission;
   - use median rather than mean as the primary measure to reduce distortion from abandoned or long-idle sessions;
   - optionally show average in expanded details.

3. **Human hand-off rate**
   - sessions requiring human support before submission / eligible started sessions.

4. **Procedure start success**
   - successful linked Procedure invocations / valid resident submissions expected to trigger a Procedure.

A fifth card, **Resident satisfaction**, may be shown only when a real feedback/satisfaction signal exists for the journey. Do not infer satisfaction from completion or sentiment.

## 5. Supporting measures

The expanded Journey performance area should additionally show:

- journeys started;
- journeys completed;
- abandonment rate;
- average resident interactions per completed journey;
- semantic facts resolved per completed journey;
- percentage of facts retrieved automatically;
- percentage confirmed from retrieved data;
- percentage AI-interpreted/derived;
- clarification rate;
- connector-powered session rate;
- connector fallback rate;
- connector error rate;
- review-to-submit conversion;
- Procedure invocation latency;
- Procedure invocation failure rate;
- human support rate;
- completion by channel where channel metadata exists.

These measures should be labelled operationally and avoid implying business outcome causation.

## 6. UX requirements

### 6.1 Compact journey strip

Near the top of Resident Experience, when sufficient live data exists, show a compact strip such as:

| Card | Example |
|---|---|
| Completion rate | `78%` + sparkline |
| Median completion time | `6m 24s` + sparkline |
| Human hand-off rate | `4%` + sparkline |
| Procedure start success | `99.2%` + sparkline |

The strip must not push the ordered journey far below the fold.

### 6.2 Journey performance disclosure

Add a collapsed **Journey performance** disclosure below the journey-level design/intelligence summary.

Expanded content can show:

- headline metrics;
- automation mix;
- connector reliability;
- Procedure-start reliability;
- trends by selected time range;
- current published version and comparison version;
- data-quality caveats.

### 6.3 Filters

Support:

- 7 days;
- 30 days default;
- 90 days;
- custom range;
- published Resident Experience version;
- channel where available.

Do not blend incompatible journey versions without clearly indicating aggregation.

### 6.4 Empty and low-volume states

If insufficient live data exists, show:

> `No live journey data yet`

or:

> `Not enough completed journeys to show a reliable trend`

Never render fake sparklines or placeholder percentages that look real.

## 7. Sparkline behaviour

Sparklines are lightweight trend indicators, not analytical charts.

Requirements:

- one series only per card;
- no decorative axes by default;
- tooltip or accessible text exposes period/value;
- use daily buckets for 7/30-day ranges and weekly buckets for longer ranges where appropriate;
- show neutral empty state when buckets are sparse;
- do not infer a positive/negative semantic colour purely from direction unless the metric has an explicit desirable direction;
- percentage cards should preserve a stable 0–100 interpretation internally even if the sparkline auto-scales visually.

## 8. Event model

Existing `conversation_events` should be the default raw telemetry surface where practical. Extend the event vocabulary/payload rather than creating a parallel unstructured analytics log.

Minimum event types for journey analytics:

```text
journey_started
interaction_presented
resident_input_received
fact_candidate_created
fact_resolved
fact_confirmed
clarification_requested
connector_requested
connector_succeeded
connector_failed
fallback_used
human_support_requested
review_started
review_completed
submission_attempted
submission_completed
procedure_invocation_started
procedure_invocation_succeeded
procedure_invocation_failed
journey_completed
journey_abandoned
feedback_received
```

Where existing runtime event names already represent these states, reuse them and normalise in the analytics projection rather than duplicating events.

## 9. Telemetry payload requirements

Analytics-relevant event payloads should use structured identifiers, for example:

```ts
{
  organizationId: string;
  serviceId: string;
  procedureId: string;
  residentExperienceVersion: number | string;
  invocationContractVersion?: number;
  sessionId: string;
  taskId?: string;
  channel?: string;
  interactionKey?: string;
  componentKey?: string;
  semanticKeys?: string[];
  acquisitionMethod?: string;
  connectorRef?: string;
  capabilityRef?: string;
  durationMs?: number;
  outcome?: 'success' | 'failure' | 'fallback' | 'abandoned';
  reasonCode?: string;
}
```

Do not copy raw resident free text, uploaded evidence content, full addresses or other unnecessary personal data into analytics payloads.

## 10. Session eligibility and metric definitions

Metrics must use explicit denominator rules.

### 10.1 Started journey

A session counts as started when the published Service/Resident Experience is entered and the runtime records `journey_started`, not merely when a preview page is rendered.

Authoring preview/test sessions must be flagged and excluded by default.

### 10.2 Completed journey

A journey is complete when the configured resident completion state is reached after the required submission behaviour. If the Service is configured not to start a Procedure, completion can still be valid.

### 10.3 Abandonment

A session is abandoned when:

- it was started;
- it has not reached completion;
- it has no active/waiting state that intentionally spans a long period;
- an agreed inactivity threshold has elapsed.

The threshold should be configuration-aware rather than globally assuming every journey is synchronous.

### 10.4 Procedure start success

Only include submissions whose configured trigger requires Procedure start.

Success denominator:

`valid submissions expected to start the Procedure`

Numerator:

`those submissions with confirmed Procedure invocation success`

This prevents Services with no Procedure trigger from distorting the metric.

## 11. Data projection

Avoid running expensive raw event scans directly from the authoring UI.

Provide a governed analytics projection, for example:

- a view/materialized view for daily journey aggregates;
- an RPC returning metric series for one Service/Resident Experience version and date range;
- optional background aggregation if event volumes justify it.

Conceptual daily aggregate dimensions:

- organization;
- service;
- Procedure;
- Resident Experience version;
- channel;
- date.

Conceptual measures:

- starts;
- completions;
- abandonments;
- completion duration distribution/median support;
- interaction count;
- facts resolved by acquisition method;
- clarifications;
- connector requests/successes/failures/fallbacks;
- human support requests;
- submission attempts/completions;
- Procedure invocation attempts/successes/failures;
- feedback response count and score where available.

## 12. Version-aware interpretation

Every event must be attributable to the Resident Experience version used by the session.

When a new version is published:

- existing active sessions remain attributed to the version they started with;
- new sessions use the new published version;
- performance UI defaults to current published version where possible;
- designer may compare current versus previous version;
- the UI must never suggest that a new design caused a change when it is only showing correlation.

## 13. Journey Intelligence measures

Expose a small set of metrics specifically relevant to the agentic/deterministic operating model:

### 13.1 Automation share

Percentage of resolved facts that did not require direct resident asking:

`Retrieve + Confirm-from-retrieval + governed Derive / total resolved facts`

This should be labelled clearly; it is not equivalent to business-process automation.

### 13.2 Clarification rate

Percentage of started sessions where Journey Intelligence requested at least one bounded clarification.

High clarification may indicate ambiguous source data, weak journey design or genuinely complex demand. The product should not automatically classify it as bad.

### 13.3 Connector fallback rate

Percentage of connector-backed interactions that required their configured fallback.

This helps distinguish resident-experience design problems from system-integration reliability.

### 13.4 Human support rate

Percentage of sessions that invoked a human-support/human-review route before resident submission.

Again, a higher rate may be appropriate for sensitive services and must not automatically be scored as failure.

## 14. Privacy, retention and audit

- Journey analytics must respect organization isolation/RLS.
- Analytics payloads should contain identifiers and categorical outcomes, not raw resident narrative by default.
- Access to detailed event telemetry should follow existing operational/audit permissions.
- Retention should align with existing conversation/audit retention policy rather than introducing an indefinite shadow store.
- If feedback is collected, record consent/context required by the service's feedback design.

## 15. Alerts and optimisation

No automated journey mutation is in scope.

Future capability may recommend a design review when trends materially deteriorate, but this increment should only surface evidence such as:

- completion down versus prior period;
- connector fallback elevated;
- Procedure invocation failures increased;
- clarification rate materially changed.

Any design change remains explicit and designer-approved.

## 16. Acceptance criteria

1. A published Resident Experience shows journey-level performance when live telemetry exists.
2. Completion rate, median completion time, human hand-off rate and Procedure-start success have compact sparklines.
3. Authoring preview/test sessions are excluded from live metrics by default.
4. Metrics can be filtered by date range and Resident Experience version.
5. Existing sessions remain attributed to the version with which they started.
6. No raw resident narrative is required in the analytics event payloads.
7. Connector success/failure/fallback and clarification events are measurable.
8. Procedure-start success uses only submissions configured to trigger a Procedure as its denominator.
9. Empty/low-volume states never display fabricated values or trends.
10. Resident satisfaction appears only when a genuine feedback measure exists.
11. No per-step analytics or Step Intelligence UI is introduced in this increment.
12. Analytics queries use an aggregate/projection path suitable for the authoring UI rather than repeatedly scanning unbounded raw events.

## 17. Housing Complaints reference dashboard

For a mature Housing Complaints Resident Experience, the journey-level UI might show:

- Completion rate: 78% with 30-day sparkline;
- Median completion time: 6m 24s with trend;
- Human support rate: 4%;
- Procedure start success: 99.2%;
- 5 facts retrieved/confirmed automatically on average;
- 3 AI-interpreted facts on average;
- 2 connector-powered interactions per journey;
- connector fallback rate for MRI Housing;
- clarification rate for ambiguous complaint descriptions/property matches.

These values are illustrative UX examples only. Production values must always come from measured journey telemetry.