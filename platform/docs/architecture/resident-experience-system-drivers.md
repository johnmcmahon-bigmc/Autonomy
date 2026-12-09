# How Autonomy drives the resident experience

These diagrams show how the configurable elements of Autonomy determine what a resident can do, what the service asks, what decisions are made, which systems are read or updated, when a person must intervene and what the resident sees next.

## 1. From platform configuration to resident experience

```mermaid
flowchart LR
  subgraph AUTHOR[Service design and governance]
    SA[Service area<br/>Housing, Waste, Revenues and Benefits, Social Care, etc.]
    TRAIN[Train<br/>Policies, legislation, local guidance, service standards, knowledge and tone]
    PROC[Procedures<br/>Governed Procedure Canvas / DAG]
    CASECFG[Case configuration<br/>Case types, typed properties, statuses, transitions and SLAs]
    CONN[Connectors<br/>Permitted data reads and system updates]
    OUT[Outcome catalogue<br/>Resident and service outcomes]
    EXP[Experience configuration<br/>Channels, branding, discoverability and content]
  end

  subgraph RELEASE[Published runtime contract]
    MANIFEST[Resident capability manifest<br/>Label, description, channels, intent and exclusions]
    CONTRACT[Invocation contract<br/>Required assurance, facts, decisions, completion condition and permitted tools]
    POLICY[Published policy pack and decision model]
    CASEVER[Published case-type version]
    TOOLSET[Scoped connector permissions]
    REL[Release<br/>Versioned and assured configuration]
  end

  subgraph RUNTIME[Resident interaction and governed execution]
    RES[Resident starts on web, SMS, WhatsApp or phone]
    DISCOVER[Intent recognition and procedure discovery]
    ID[Identity confidence gate<br/>Anonymous, property match or step-up]
    CAPTURE[Progressive fact capture<br/>Ask only what is missing]
    READ[Read from systems<br/>Resident, property, tenancy, case and service data]
    EVIDENCE[Capture evidence<br/>Photos, documents and conversation transcript]
    DAG[Execute governed procedure]
    DECIDE[Policy and deterministic decisions]
    WRITE[Update systems<br/>Create or update cases, jobs, appointments and records]
    GATE{Human review required?}
    TASK[Visible Gatekeeper task<br/>Caseworker reviews evidence, policy context and decision options]
    RESUME[Resume the suspended execution]
  end

  subgraph UX[What the resident experiences]
    QUESTIONS[Relevant questions in plain language]
    NEXT[Clear next step and timescale]
    CONFIRM[Confirmation and real case reference]
    STATUS[Live status, appointments and updates]
    HANDOFF[Safe human handoff where judgement is required]
    RESULT[Structured resident outcome]
  end

  subgraph CONTROL[Operational assurance]
    XFLOW[XFlow<br/>End-to-end execution trace]
    AUDIT[Audit log and evidence chain]
    CASES[Cases and human work queue]
    METRICS[Outcomes, SLA and service performance]
    ASSURE[Assurance, testing and release controls]
  end

  SA --> PROC
  SA --> CASECFG
  SA --> EXP
  TRAIN --> POLICY
  TRAIN --> MANIFEST
  PROC --> CONTRACT
  CASECFG --> CASEVER
  CONN --> TOOLSET
  OUT --> CONTRACT
  EXP --> MANIFEST
  MANIFEST --> REL
  CONTRACT --> REL
  POLICY --> REL
  CASEVER --> REL
  TOOLSET --> REL

  REL --> DISCOVER
  RES --> DISCOVER
  DISCOVER --> ID
  ID --> CAPTURE
  CAPTURE --> QUESTIONS
  CAPTURE --> READ
  CAPTURE --> EVIDENCE
  READ --> DAG
  EVIDENCE --> DAG
  DAG --> DECIDE
  DECIDE --> WRITE
  DECIDE --> GATE
  GATE -- No --> NEXT
  GATE -- Yes --> TASK
  TASK --> HANDOFF
  TASK --> RESUME
  RESUME --> WRITE
  WRITE --> CONFIRM
  WRITE --> STATUS
  NEXT --> RESULT
  CONFIRM --> RESULT
  STATUS --> RESULT
  HANDOFF --> RESULT

  DAG --> XFLOW
  DECIDE --> AUDIT
  WRITE --> AUDIT
  TASK --> CASES
  WRITE --> CASES
  XFLOW --> METRICS
  AUDIT --> METRICS
  CASES --> METRICS
  METRICS --> ASSURE
  ASSURE -. governed change .-> AUTHOR
```

### Architectural point

The resident interface is not a separately hard-coded journey. It is a runtime projection of published service configuration: Train governs interpretation and decisions; Procedures govern sequencing; Case Types govern the durable record and staff workflow; Connectors govern what may be read or changed; the Experience layer governs how the capability is presented; XFlow, Cases and Audit make the resulting execution inspectable.

## 2. Damp and Mould procedure example

```mermaid
flowchart TD
  subgraph CONFIG[Published Damp and Mould capability]
    T1[Train sources<br/>Awaab's Law policy pack, local Damp and Mould policy, vulnerability rules, service standards and tone]
    P1[Procedure Canvas<br/>Report Damp and Mould]
    M1[Resident capability manifest<br/>Intent examples, exclusions, supported channels and resident wording]
    I1[Invocation contract<br/>Required facts, assurance, target decisions, permitted tools and completion condition]
    C1[Housing Hazard case type<br/>Hazard, property, household, investigation, works, evidence, statuses and deadlines]
    D1[Connectors<br/>Housing system, Autonomy Cases, scheduling, evidence and notifications]
  end

  subgraph RESIDENT[Resident experience]
    R1[Resident: "There is mould spreading across my bathroom ceiling"]
    R2[Confirm address and identity confidence]
    R3[Ask only missing questions<br/>Location, extent, immediate danger, health risk, household vulnerability and access]
    R4[Request photos or other evidence]
    R5[Show acknowledgement, case reference, next action and policy-derived timescale]
    R6[Provide appointment, progress notifications and safe contact route]
    R7[Confirm works and follow-up outcome]
  end

  subgraph EXEC[Governed Damp and Mould execution]
    E1[Recognise Damp and Mould intent]
    E2[Read tenancy, property and previous reports]
    E3[Combine resident answers, system data and evidence]
    E4[Evaluate published policy rules]
    E5{Risk classification clear?}
    E6[Classify emergency, significant, routine or out of scope]
    E7{Human review condition met?<br/>Vulnerability, ambiguity, conflict or exceptional risk}
    E8[Create visible Gatekeeper task in the case]
    E9[Caseworker reviews evidence and policy context]
    E10[Resume execution with recorded decision]
    E11[Create or update Autonomy Housing Hazard case]
    E12[Start policy-derived deadlines and escalation controls]
    E13[Create inspection or repair action in housing / works system]
    E14[Book or request appointment]
    E15[Send resident confirmation and updates]
    E16[Record investigation, works, completion and follow-up]
  end

  subgraph OPS[Staff and assurance experience]
    O1[Cases<br/>Priority, SLA, evidence, assignments and next action]
    O2[XFlow<br/>Specific end-to-end procedure execution]
    O3[Audit<br/>Pinned policy, facts, decisions, tool calls and human rationale]
    O4[Outcomes<br/>Resolved hazard, resident kept informed and statutory performance]
  end

  T1 --> M1
  T1 --> I1
  T1 --> E4
  P1 --> I1
  C1 --> E11
  D1 --> E2
  D1 --> E11
  D1 --> E13
  D1 --> E14
  D1 --> E15

  R1 --> E1
  M1 --> E1
  E1 --> R2
  R2 --> E2
  I1 --> R3
  E2 --> R3
  R3 --> R4
  R4 --> E3
  E3 --> E4
  E4 --> E5
  E5 -- Yes --> E6
  E5 -- No --> E7
  E6 --> E7
  E7 -- Yes --> E8
  E8 --> E9
  E9 --> E10
  E10 --> E11
  E7 -- No --> E11
  E11 --> E12
  E12 --> E13
  E13 --> E14
  E14 --> E15
  E15 --> R5
  R5 --> R6
  E13 --> E16
  E16 --> R7

  E8 --> O1
  E11 --> O1
  E1 --> O2
  E2 --> O2
  E4 --> O2
  E15 --> O2
  E4 --> O3
  E9 --> O3
  E11 --> O3
  E13 --> O3
  E16 --> O4
```

### What changes dynamically

Changing a published policy rule changes classification, deadlines, escalation and the explanation given to the resident. Changing the Procedure Canvas changes the sequence of capture, decisions and actions. Changing the Housing Hazard case type changes the fields and staff workflow. Changing connector configuration changes which records can be retrieved or updated. Changing the resident capability or Experience configuration changes how the service is discovered and presented, without rebuilding a separate Damp and Mould front end.
