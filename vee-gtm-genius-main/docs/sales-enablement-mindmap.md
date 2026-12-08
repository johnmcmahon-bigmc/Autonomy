# Made Tech Autonomy — Sales Enablement Mind Map

One picture of how the product's elements relate, for sales conversations.
Two machine-readable formats are below — **Mermaid** (paste into Mermaid Live,
Miro, Lucidchart, draw.io, Whimsical, Notion, GitHub) and a **tab-indented
outline** (import into XMind, MindMeister, MindNode, FreeMind) — followed by a
one-line definition of every element for the person presenting it.

---

## Format 1 — Mermaid mindmap

```mermaid
mindmap
  root((Made Tech Autonomy<br/>for Public Services))
    Service Areas
      Housing
      Revenues and Benefits
      Planning
      Waste
      Adult Social Care
    Conversational Front Door
      Resident Message
      Intent Router
      Capture and Clarify
      Procedure Invocation
      Conversation Response
      Conversation Handback
      Conversation Escalation
    Procedures
      Procedure Registry
      Versions and status
      When to use / not use
      Input contract
      Policy and connector bindings
    Agent Flows on Canvas
      Data Sources
      Think
      Policy Gates
      System Updates
      Delivery
      Human in the Loop
      Routines and sub-canvases
    Knowledge
      Policy documents
      Service standards
      Resident FAQs
      Call scripts
      Website sync
      Resolved cases
      Citation and review cycle
    Guidance
      Tone and reading age
      Plain English
      Prohibited wording
      When to say I don't know
      When to clarify
      When to escalate
    Policies
      Central policy repository
      Per-service bindings
      Statutory basis
      Must and must-not rules
      Severity and human gates
      Enforced by Policy Gate nodes
    Ontology APSO
      Civic Core
      Domain Packs
      Tenant Overlays
      Sensitivity and retention
      Source system mappings
    Escalation
      Named destinations
      Triggers
      SLA targets
      Handover summary
    Connectors
      Citizen channels
        GOV.UK Notify
        GOV.UK Pay
      Housing systems
        NEC Housing
        Aareon QL
        MRI
        Civica Cx
        ROCC
        MEARS
      Revenues and Benefits
        Capita Academy
        Northgate
      Planning
        Idox Uniform
        Arcus
      Waste
        Bartec Collective
        Whitespace
    Lifecycle
      Train
      Canvas
      Test
      Publish
      Understand
      Monitor
    Governance and Assurance
      Audit spine
      Versioned changes
      Dry-run before write
      Propose never auto-apply
      Scorecards and monitors
```

---

## Format 2 — Tab-indented outline (XMind / MindMeister / MindNode import)

```text
Made Tech Autonomy for Public Services
	Service Areas
		Housing
		Revenues & Benefits
		Planning
		Waste
		Adult Social Care
	Conversational Front Door
		Resident Message
		Intent Router
		Capture / Clarify
		Procedure Invocation
		Conversation Response
		Conversation Handback
		Conversation Escalation
	Procedures
		Procedure Registry
		Versions & status
		When to use / when not to use
		Input contract
		Policy & connector bindings
	Agent Flows on Canvas
		Data Sources
		Think
		Policy Gates
		System Updates
		Delivery
		Human in the Loop
		Routines & sub-canvases
	Knowledge
		Policy documents
		Service standards
		Resident FAQs
		Call scripts
		Website sync
		Resolved cases
		Citation & review cycle
	Guidance
		Tone & reading age
		Plain English
		Prohibited wording
		When to say "I don't know"
		When to clarify
		When to escalate
	Policies
		Central policy repository
		Per-service bindings
		Statutory basis
		Must / must-not rules
		Severity & human gates
		Enforced by Policy Gate nodes
	Ontology (APSO)
		Civic Core
		Domain Packs
		Tenant Overlays
		Sensitivity & retention
		Source system mappings
	Escalation
		Named destinations
		Triggers
		SLA targets
		Handover summary
	Connectors
		Citizen channels
			GOV.UK Notify
			GOV.UK Pay
		Housing systems
			NEC Housing
			Aareon QL
			MRI
			Civica Cx
			ROCC
			MEARS
		Revenues & Benefits
			Capita Academy
			Northgate
		Planning
			Idox Uniform
			Arcus
		Waste
			Bartec Collective
			Whitespace
	Lifecycle
		Train
		Canvas
		Test
		Publish
		Understand
		Monitor
	Governance & Assurance
		Audit spine
		Versioned changes
		Dry-run before write
		Propose, never auto-apply
		Scorecards & monitors
```

---

## Speaker's key — one line per element

| Element | What to say |
|---|---|
| **Service Area** | A self-contained operational domain (Housing, Planning…) with its own systems, policies, guidance and metrics — so services never step on each other. |
| **Conversational Front Door** | The citizen-facing conversation: understands the request, collects what's needed, and starts the right procedure — one entry for every service. |
| **Intent Router** | Doesn't guess from 500 flat intents — it retrieves the best-matching *procedure* from a governed registry. |
| **Capture / Clarify** | Collects exactly the fields, consent and evidence the procedure's input contract requires — skipping anything already known. |
| **Procedure Invocation** | The handoff moment: conversation ends, governed execution begins; the resident doesn't wait. |
| **Conversation Handback** | Mid-flow, the system can come back and ask the resident for something (a photo, a time slot) and then resume. |
| **Procedure** | A versioned, governed way a service is delivered — with when-to-use rules, an input contract, and policy bindings. The unit sales should talk about. |
| **Agent Flow / Canvas** | The visual, auditable workflow behind each procedure: read systems, think, check policy, write back, notify. |
| **Policy Gate** | A hard guardrail on the canvas referencing a real policy object (e.g. Awaab's Law) — allow or deny, never advisory text. |
| **Knowledge** | The approved sources the agent answers from — with owners, validity windows, citation rules and review cycles. It never freestyles. |
| **Guidance** | The behaviour profile: tone, reading age ~9, plain English, prohibited wording, and when to clarify or hand to a human. |
| **Policies** | A central repository of must/must-not rules with statutory bases; each service binds the ones it must respect. |
| **Ontology (APSO)** | The shared language — civic core objects reused everywhere, domain packs per service, local tenant overlays — that makes systems, procedures and policies interoperable. |
| **Escalation** | Transfer of *responsibility* for a live case to a named human team, with a trigger, SLA and full handover summary. Different from approval. |
| **Connectors** | Governed links to the systems councils already run — declared read/write objects, dry-run before any real write, full audit. |
| **GOV.UK Notify / Pay** | The government channels for messages, letters and payments — residents keep the channels they trust. |
| **NEC / Aareon QL / MRI / Civica Cx / ROCC / MEARS** | The housing management and repairs/contractor systems Autonomy reads from and writes to — no rip-and-replace. |
| **Capita Academy / Northgate** | Revenues & Benefits systems of record. |
| **Idox Uniform / Arcus** | Planning back offices. |
| **Bartec / Whitespace** | Waste rounds and in-cab systems. |
| **Lifecycle (Train → Monitor)** | The operating rhythm: teach it, build it, test it, publish it safely, understand outcomes, and improve with human-approved changes only. |
| **Governance & Assurance** | Everything material is versioned, reconstructable for an ombudsman, dry-run before write, and never self-modifying. |

**The one-sentence pitch that ties the map together:**
> *Keep your website and systems. Autonomy becomes the conversational front
> door and the governed operating layer across them — every answer grounded,
> every action policied, every change human-approved and auditable.*
