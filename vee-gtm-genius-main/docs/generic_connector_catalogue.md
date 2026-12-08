# Generic Connector Catalogue
## Autonomous Public Services — document, content and delivery integrations

**Status:** Research-led phase-0 catalogue  
**Purpose:** Define the cross-cutting connectors that should be available to Autonomy procedures as Data Sources and System Updates, alongside the existing Asset and Delivery nodes.  
**Important:** A product capability is not automatically an enabled API capability. Any read, write or trigger must be validated against the customer's licence, tenant configuration, scopes, retention rules and vendor-supported interface before it is presented as operational.

---

## Common capability model

Each connector should support a governed combination of:

- **Read:** retrieve authoritative files, records, messages, templates, assets or delivery outcomes.
- **Decide:** allow an agent to apply approved policy and procedural rules using that context.
- **Write back:** create or update documents, records, generated assets, messages or publications.
- **Trigger:** start or resume a procedure when content, delivery state or an inbound event changes.
- **Reconcile:** confirm that an action completed and preserve the resulting identifier, version and status.
- **Escalate:** route publication, disclosure, safeguarding, legal or reputational decisions to an accountable person.

The live UI must show only implemented and validated operations. Every stub in this catalogue defaults to **Coming soon**, with write actions requiring dry-run and approval controls.

---

# Documents and Knowledge

## 1. Microsoft SharePoint

**Category:** Documents and knowledge  
**Essential:** Yes  
**Display name:** Microsoft SharePoint

### Card description

Search governed organisational knowledge, retrieve documents and list records, and write approved files, pages and structured updates back to SharePoint.

### What this integration provides

- **Sites and libraries:** discover permitted sites, document libraries, folders and files.
- **Search and retrieval:** find policy, procedure and evidence content while respecting Microsoft 365 permissions.
- **Lists and structured records:** read and update approved SharePoint list items used as lightweight operational records.
- **Document lifecycle:** upload, replace, move and version files in the correct library and folder.
- **Pages and knowledge:** create or update approved pages for controlled knowledge publication.
- **Change events:** use Microsoft Graph change notifications or scheduled delta processing to resume procedures when content changes.

### Autonomous-agent pattern

An agent identifies the required site and content scope, retrieves the current authoritative version, applies the governing procedure, proposes or performs an approved update, records the resulting item and version identifiers, and routes retention, disclosure or permission exceptions for human review.

### Integration surface

- **Read:** sites, drives, files, folders, lists, list items and pages
- **Write:** files, folders, list items and pages
- **Trigger:** change notifications or scheduled delta processing; **Validate** by resource type and tenant configuration
- **Confidence:** **High** for Microsoft Graph read/write primitives; **Medium** for a universal event profile
- **Key constraint:** Use least-privilege application or delegated scopes. Do not bypass SharePoint permissions, sensitivity labels, retention policies or records-management controls.

---

## 2. Microsoft OneDrive

**Category:** Documents and knowledge  
**Essential:** No  
**Display name:** Microsoft OneDrive

### Card description

Retrieve, create and manage governed files in Microsoft 365 drives while preserving versions, permissions and audit evidence.

### What this integration provides

- **Drive discovery:** access approved user, group or service drives.
- **File search and retrieval:** locate and download permitted files and metadata.
- **File creation and update:** upload new content or replace an existing file with version safeguards.
- **Folder operations:** create and move folders and files within approved locations.
- **Sharing controls:** create approved sharing links or permissions where policy permits.
- **Version reconciliation:** record the authoritative file identifier, ETag and resulting version after a write.

### Autonomous-agent pattern

The procedure selects an approved drive and destination, checks for an existing file, creates or updates the asset using an idempotent command, validates the resulting version and access scope, and records the outcome against the originating case.

### Integration surface

- **Read:** drives, files, folders, permissions and versions
- **Write:** files, folders and permissions
- **Trigger:** Microsoft Graph change notifications or delta queries; **Validate**
- **Confidence:** **High** for file operations; **Medium** for deployment-wide event behaviour
- **Key constraint:** OneDrive is often personal storage. Prefer service-owned or group-owned locations for operational records and prohibit autonomous sharing outside approved domains.

---

## 3. Box

**Category:** Documents and knowledge  
**Essential:** Yes  
**Display name:** Box

### Card description

Search governed content, retrieve evidence and manage files, folders, metadata and secure evidence requests in Box.

### What this integration provides

- **Content search:** find permitted files, folders and metadata across the enterprise content estate.
- **Evidence retrieval:** download the authoritative file version and its provenance.
- **File and folder management:** upload files, create folders, move content and preserve version history.
- **Structured metadata:** read and apply approved metadata templates for classification, case reference and retention.
- **Secure evidence collection:** create governed file requests for residents, suppliers or partner organisations.
- **Webhook events:** resume procedures when files, folders, metadata or collaborations change.

### Autonomous-agent pattern

An agent locates the correct case folder or creates one from an approved structure, retrieves or uploads evidence, applies required metadata, validates the resulting file version, and writes the Box identifier and event outcome to the case audit trail.

### Integration surface

- **Read:** files, folders, metadata, collaborations, file requests and versions
- **Write:** files, folders, metadata, collaborations and file requests
- **Trigger:** Box webhooks; validate event scope and delivery configuration
- **Confidence:** **High**
- **Key constraint:** Respect enterprise governance, legal holds, retention, classification and collaboration restrictions. Prevent an agent from broadening access without explicit authority.

---

## 4. Google Drive

**Category:** Documents and knowledge  
**Essential:** No  
**Display name:** Google Drive

### Card description

Search, retrieve and manage governed files and permissions across Google Workspace shared drives and approved folders.

### What this integration provides

- **Shared-drive context:** discover approved shared drives and folders.
- **File search:** locate content by metadata, parent, type and accessible scope.
- **Content retrieval:** download files or export supported Google Workspace formats.
- **File writes:** create, upload, update or move files with revision checks.
- **Permission management:** create narrowly scoped permissions where an approval policy allows it.
- **Change detection:** use the Drive changes collection and push notifications to identify updates.

### Autonomous-agent pattern

The agent searches the permitted shared-drive scope, retrieves the current file and revision, performs an approved create or update, validates the resulting revision and permissions, and records the Drive file identifier against the procedure and case.

### Integration surface

- **Read:** drives, files, folders, permissions, revisions and changes
- **Write:** files, folders and permissions
- **Trigger:** changes collection and push notifications
- **Confidence:** **High**
- **Key constraint:** Operational records should use shared drives rather than an individual's My Drive. Restrict permission changes and external sharing by policy.

---

## 5. Dropbox Business

**Category:** Documents and knowledge  
**Essential:** No  
**Display name:** Dropbox Business

### Card description

Search, retrieve and manage files, folders and approved sharing links in a governed Dropbox Business namespace.

### What this integration provides

- **Namespace-aware search:** find content in approved team spaces and folders.
- **File retrieval:** download the current file revision and metadata.
- **Upload and update:** create or replace files using revision safeguards.
- **Move and organise:** create folders and move approved content.
- **Controlled sharing:** create or revoke links within approved visibility rules.
- **Change processing:** use cursor-based listing and webhooks to detect content changes.

### Autonomous-agent pattern

An agent resolves the approved team namespace and path, reads the current revision, performs an idempotent file command, reconciles the resulting revision and link scope, and stores the outcome in the originating audit trail.

### Integration surface

- **Read:** files, folders, metadata, revisions and shared links
- **Write:** files, folders and shared links
- **Trigger:** webhooks plus cursor-based change retrieval
- **Confidence:** **High**
- **Key constraint:** Never infer a path from untrusted resident input. Enforce approved root folders, sharing scopes and revision conflict handling.

---

## 6. Notion

**Category:** Documents and knowledge  
**Essential:** No  
**Display name:** Notion

### Card description

Search approved workspace knowledge and create or update governed pages, blocks and structured records in Notion.

### What this integration provides

- **Workspace search:** find pages and data sources shared with the integration.
- **Page retrieval:** read page properties and content blocks.
- **Structured data:** query and update approved data-source or database records.
- **Page creation:** create pages under a controlled parent with approved properties.
- **Content updates:** append blocks or update page properties without overwriting unrelated content.
- **Webhook events:** respond to supported page and data-source changes.

### Autonomous-agent pattern

The procedure searches only content explicitly shared with the integration, retrieves the current page or data-source state, proposes or performs a governed update, records the resulting object identifiers and routes publication-sensitive content through approval.

### Integration surface

- **Read:** pages, data sources, databases, blocks and users
- **Write:** pages, data-source records and blocks
- **Trigger:** Notion webhooks for supported events
- **Confidence:** **High**
- **Key constraint:** The integration can only access content shared with it. Page creation and updates must preserve the workspace's ownership, property schema and publication controls.

---

## 7. Confluence

**Category:** Documents and knowledge  
**Essential:** No  
**Display name:** Confluence

### Card description

Search organisational knowledge and create or update governed pages, labels and attachments in approved Confluence spaces.

### What this integration provides

- **Space discovery:** identify approved spaces and content boundaries.
- **Knowledge search:** find pages, blog posts and attachments using permitted search interfaces.
- **Page retrieval:** read current content, labels and version metadata.
- **Page creation and update:** create or revise pages with explicit parent and version control.
- **Attachments:** retrieve or add approved supporting files.
- **Change events:** use Atlassian webhooks or scheduled change detection where configured.

### Autonomous-agent pattern

An agent locates the relevant controlled space and current page version, applies the approved content change, submits the next version, validates the result and records the source evidence, page ID and version in the audit trail.

### Integration surface

- **Read:** spaces, pages, blog posts, attachments, labels and versions
- **Write:** pages, attachments and labels
- **Trigger:** Atlassian webhooks; **Validate** by deployment and event type
- **Confidence:** **High** for content operations; **Medium** for a standard event contract
- **Key constraint:** Require explicit space allow-lists and current version numbers. Avoid autonomous publication of policy or guidance without the appropriate content owner approval.

---

# Content Generation

## 8. Gamma

**Category:** Content generation  
**Essential:** No  
**Display name:** Gamma

### Card description

Generate presentation assets from governed briefs and track the resulting output through review and publication.

### What this integration provides

- **Templates and themes:** select an approved presentation structure and brand treatment.
- **Structured generation:** create a presentation from a controlled brief, evidence set and audience definition.
- **Generation status:** retrieve asynchronous job or asset state where the enabled interface permits it.
- **Asset retrieval:** obtain the generated presentation or export reference.
- **Review workflow:** route the draft through a human approval gate before external use.
- **Evidence linkage:** retain the source brief, inputs, template and output identifier.

### Autonomous-agent pattern

An agent assembles an evidence-backed brief, selects an approved template, generates the presentation in dry-run mode, routes it for review, then records the accepted asset and publication destination.

### Integration surface

- **Read:** presentations, templates and generation status; **Validate**
- **Write:** create presentation; **Validate** against the licensed API
- **Trigger:** completion or failure event where supported; otherwise polling
- **Confidence:** **Medium**
- **Key constraint:** Do not present a generation interface as operational until the customer's Gamma plan and supported API have been validated.

---

## 9. Microsoft PowerPoint

**Category:** Content generation  
**Essential:** No  
**Display name:** Microsoft PowerPoint

### Card description

Create governed PowerPoint presentations from approved templates, evidence and procedural outputs, then store them in Microsoft 365.

### What this integration provides

- **Template selection:** use an approved corporate or service template.
- **Structured slide creation:** turn a controlled outline and evidence set into slides.
- **Charts and tables:** populate presentation elements from procedure outputs.
- **Package validation:** verify that the generated PPTX can be opened and contains the expected slide range.
- **Microsoft 365 storage:** save the file to an approved SharePoint or OneDrive location.
- **Version and approval evidence:** record the output file, version, template and approver.

### Autonomous-agent pattern

The procedure constructs an evidence-backed presentation brief, generates a PPTX using an approved template, validates the package, stores it in the authorised Microsoft 365 location and routes publication-sensitive content for review.

### Integration surface

- **Read:** presentations, slides, templates and files; implementation dependent
- **Write:** create and store presentations; implementation dependent
- **Trigger:** storage or approval events rather than a universal PowerPoint event API
- **Confidence:** **Medium**
- **Key constraint:** Treat PowerPoint generation and Microsoft 365 storage as separate governed operations even when presented as one user action.

---

## 10. Microsoft Word

**Category:** Content generation  
**Essential:** No  
**Display name:** Microsoft Word

### Card description

Generate governed Word documents from approved templates and case evidence, then store and version them in Microsoft 365.

### What this integration provides

- **Template-driven documents:** populate approved letters, reports, notices and evidence packs.
- **Structured content:** insert case fields, tables, decisions and provenance.
- **Package validation:** ensure the DOCX opens and required sections are present.
- **Document storage:** save to an approved SharePoint or OneDrive destination.
- **Version control:** preserve the resulting item and version identifiers.
- **Approval workflow:** require review for legal, policy, safeguarding or externally published documents.

### Autonomous-agent pattern

An agent selects the correct document template, populates only approved fields and evidence, validates the generated package, stores it in the governed destination and records the output and approval state against the case.

### Integration surface

- **Read:** documents, templates and files; implementation dependent
- **Write:** create and store documents; implementation dependent
- **Trigger:** storage or approval events
- **Confidence:** **Medium**
- **Key constraint:** Do not allow free-form generation to bypass template, wording, accessibility or legal-approval controls.

---

## 11. Adobe PDF Services

**Category:** Content generation and document processing  
**Essential:** No  
**Display name:** Adobe PDF Services

### Card description

Create, combine, extract and OCR governed PDF evidence while preserving source provenance and output integrity.

### What this integration provides

- **PDF creation:** convert approved source content into a PDF output.
- **Combine and organise:** merge evidence files in a controlled order.
- **Text and structure extraction:** retrieve text and document structure for analysis.
- **OCR:** make scanned evidence machine-readable where permitted.
- **Asynchronous job status:** monitor processing and retrieve the completed asset.
- **Integrity evidence:** record source files, operation, job identifier and output checksum.

### Autonomous-agent pattern

The procedure identifies the approved source documents, starts the required processing job, monitors completion, validates the output and checksum, stores the result in the evidence destination and records provenance in the audit trail.

### Integration surface

- **Read:** PDFs, pages, form fields, extraction results and job status
- **Write:** create, combine and OCR PDFs
- **Trigger:** asynchronous job completion through supported status mechanisms
- **Confidence:** **High**
- **Key constraint:** Never treat OCR or extraction as authoritative without confidence, source-page linkage and a review route for material decisions.

---

## 12. HeyGen

**Category:** Content generation  
**Essential:** No  
**Display name:** HeyGen

### Card description

Generate approved avatar-led videos from governed scripts, voices and templates, with review before publication.

### What this integration provides

- **Avatar and voice selection:** select an approved avatar, language and voice.
- **Template-led generation:** use controlled brand and layout templates.
- **Scripted video creation:** generate a video from approved procedural or campaign copy.
- **Generation status:** monitor the render where the licensed interface exposes it.
- **Asset retrieval:** retrieve or reference the completed video.
- **Publication approval:** route sensitive or public-facing content through accountable review.

### Autonomous-agent pattern

An agent creates a source-linked script, selects an approved avatar and voice, submits a dry-run generation, validates the completed asset and accessibility requirements, and only then routes it to an authorised destination.

### Integration surface

- **Read:** avatars, voices, templates, videos and generation status; **Validate**
- **Write:** generate video; **Validate** against licensed API and plan
- **Trigger:** completion/failure event or polling; **Validate**
- **Confidence:** **Medium**
- **Key constraint:** Require explicit consent and brand controls for avatars, cloned voices and personal data. Generated public communications need review.

---

## 13. Synthesia

**Category:** Content generation  
**Essential:** No  
**Display name:** Synthesia

### Card description

Generate and update governed avatar videos from approved templates and scripts, and resume procedures from render webhooks.

### What this integration provides

- **Templates and avatars:** use approved video templates and available avatars.
- **Video generation:** create a video from a structured, approved script.
- **Video updates:** create a revised version where the API and plan support it.
- **Status retrieval:** inspect video generation state.
- **Webhook events:** receive completion and failure events.
- **Controlled publication:** retain script, template, avatar and approval provenance.

### Autonomous-agent pattern

The agent prepares an evidence-backed script, submits the generation using an approved template, waits for the webhook result, validates the output, routes it through publication approval and records the accepted asset.

### Integration surface

- **Read:** videos, templates, avatars, status and webhook events
- **Write:** create or update videos
- **Trigger:** video completion/failure webhooks
- **Confidence:** **High** for core API pattern; validate plan-specific operations
- **Key constraint:** Public-facing or personalised videos require approval, accessibility review and strict controls on avatar and voice use.

---

## 14. ElevenLabs

**Category:** Content generation  
**Essential:** No  
**Display name:** ElevenLabs

### Card description

Generate approved speech assets from governed text, models and voices while preserving voice and content provenance.

### What this integration provides

- **Voice catalogue:** list voices available to the authorised account.
- **Model selection:** select an approved language or speech model.
- **Text-to-speech:** create an audio asset from controlled text.
- **Generation history:** retrieve prior generation metadata where available.
- **Asset storage:** pass the completed audio to an approved evidence or publication destination.
- **Provenance:** record text, model, voice, output identifier and permitted use.

### Autonomous-agent pattern

An agent selects approved text and voice settings, generates the audio in a governed procedure, validates duration and output, routes sensitive uses for review and stores the asset with complete provenance.

### Integration surface

- **Read:** voices, models, audio metadata and generation history
- **Write:** generate speech/audio
- **Trigger:** completion is generally synchronous or job-specific; **Validate**
- **Confidence:** **High** for text-to-speech; **Medium** for a common event pattern
- **Key constraint:** Voice cloning or identifiable voice use must require explicit authority and consent. Prevent deceptive or unapproved impersonation.

---

# Communications and Delivery

## 15. Twilio SMS

**Category:** Notifications and communications  
**Essential:** Yes  
**Display name:** Twilio SMS

### Card description

Send, receive and track governed SMS communications using approved senders, content and delivery controls.

### What this integration provides

- **Outbound SMS:** send approved messages to a validated destination.
- **Scheduled SMS:** schedule a message where the account and messaging service support it.
- **Inbound messages:** receive and classify replies through configured webhooks.
- **Delivery status:** process queued, sent, delivered, failed and undelivered outcomes.
- **Media and evidence:** associate supported inbound media and message identifiers with the case.
- **Fallback routing:** trigger an alternative channel or human task after permanent failure.

### Autonomous-agent pattern

Policy selects the permitted sender and content pattern, the connector sends the message, status callbacks reconcile delivery, inbound replies resume the procedure and the complete communication event is written to the audit trail.

### Integration surface

- **Read:** messages, statuses, inbound messages and media
- **Write:** send and schedule SMS
- **Trigger:** inbound message and status callback webhooks
- **Confidence:** **High**
- **Key constraint:** Enforce consent, opt-out, sender, destination-country and content rules. Retry only transient failures and suppress repeated permanent failures.

---

## 16. Twilio WhatsApp

**Category:** Notifications and communications  
**Essential:** Yes  
**Display name:** Twilio WhatsApp

### Card description

Send, receive and track governed WhatsApp conversations through Twilio, using approved templates and session rules.

### What this integration provides

- **Outbound messages:** send approved free-form messages within the permitted customer-service session.
- **Template messages:** send pre-approved templates outside the session window.
- **Inbound messages:** receive replies and media through Twilio webhooks.
- **Status callbacks:** reconcile sent, delivered, read and failed states where exposed.
- **Conversation continuation:** resume the originating procedure from an inbound response.
- **Evidence:** record sender, recipient, template or content source, message SID and outcome.

### Autonomous-agent pattern

The procedure verifies channel consent and session state, selects an approved template or permitted response, sends the message, reconciles status callbacks, classifies the reply and continues or escalates the case.

### Integration surface

- **Read:** messages, statuses, inbound messages and media
- **Write:** send session messages and approved templates
- **Trigger:** inbound message and status callback webhooks
- **Confidence:** **High**
- **Key constraint:** Enforce WhatsApp template, session, consent and business-policy requirements. Do not let an agent invent unrestricted outbound content.

---

## 17. Twilio SendGrid

**Category:** Notifications and communications  
**Essential:** No  
**Display name:** Twilio SendGrid

### Card description

Send governed transactional email and use delivery events to reconcile bounces, complaints and successful delivery.

### What this integration provides

- **Transactional email:** send approved email content or templates.
- **Dynamic templates:** populate controlled variables from service and case data.
- **Delivery events:** process delivered, deferred, bounced, dropped, opened and complaint events where configured.
- **Suppression awareness:** check and respect account suppression behaviour.
- **Failure routing:** trigger an alternate channel or human task after permanent failure.
- **Communication evidence:** record template, recipient, message identifier and event sequence.

### Autonomous-agent pattern

An approved template and recipient are selected, the email is sent, the Event Webhook reconciles delivery, permanent failures update contact-channel state and the full event chain is attached to the case.

### Integration surface

- **Read:** templates, delivery events and suppressions
- **Write:** send email
- **Trigger:** Event Webhook
- **Confidence:** **High**
- **Key constraint:** Use authenticated sending domains, approved templates and suppression controls. Do not treat opens as proof that a resident received or understood a statutory communication.

---

## 18. Microsoft Teams

**Category:** Collaboration and delivery  
**Essential:** No  
**Display name:** Microsoft Teams

### Card description

Read approved channel context, post governed updates and trigger procedures from permitted Teams message events.

### What this integration provides

- **Teams and channels:** identify approved collaboration destinations.
- **Channel messages:** retrieve permitted messages and replies.
- **Governed posting:** post an approved update or alert to a selected channel.
- **Thread continuation:** add a reply to the appropriate conversation where supported.
- **Change notifications:** receive message events through Microsoft Graph subscriptions where configured.
- **Audit linkage:** record team, channel, message identifier, procedure and outcome.

### Autonomous-agent pattern

The procedure resolves an approved team and channel, constructs a policy-compliant message, posts it with an idempotency safeguard, records the resulting message identifier and resumes from permitted change notifications when collaboration input is required.

### Integration surface

- **Read:** teams, channels, messages and replies
- **Write:** channel messages and replies
- **Trigger:** Microsoft Graph change notifications; **Validate** by resource and permission model
- **Confidence:** **High** for message operations; **Medium** for a common subscription profile
- **Key constraint:** Use explicit channel allow-lists. Prevent disclosure of resident or case data into broadly accessible collaboration spaces.

---

## 19. Slack

**Category:** Collaboration and delivery  
**Essential:** No  
**Display name:** Slack

### Card description

Read approved channel context, post governed messages and resume procedures from permitted Slack events.

### What this integration provides

- **Channel discovery:** identify channels available to the authorised app.
- **Message retrieval:** read permitted history and thread replies.
- **Governed posting:** post approved alerts, summaries and tasks.
- **Thread updates:** continue a specific discussion without creating duplicate posts.
- **Event subscriptions:** receive configured message and app events.
- **Audit linkage:** preserve workspace, channel, message timestamp, procedure and outcome.

### Autonomous-agent pattern

The agent selects an approved channel, posts a controlled message, records the resulting message timestamp, processes configured events and routes any resident-sensitive or operationally material response back into the governed case procedure.

### Integration surface

- **Read:** channels, messages, replies and permitted users
- **Write:** messages and replies
- **Trigger:** Slack Events API
- **Confidence:** **High**
- **Key constraint:** Apply channel allow-lists and data-loss controls. Never infer that a private case may be discussed in a channel merely because the app can access it.

---

## 20. LinkedIn

**Category:** Social publication  
**Essential:** No  
**Display name:** LinkedIn

### Card description

Read approved organisation-post context and publish governed organisation updates through an explicit communications approval step.

### What this integration provides

- **Organisation context:** resolve the approved organisation identity and authorisation.
- **Post retrieval:** read posts available to the authorised application.
- **Engagement metadata:** retrieve supported social metadata for an approved post.
- **Organisation posting:** create a text, article or media post where product access permits it.
- **Comment activity:** create or read approved comment interactions where supported.
- **Publication evidence:** record authorisation context, content asset, post identifier and outcome.

### Autonomous-agent pattern

An agent assembles an evidence-backed draft, confirms the organisation and permitted publishing identity, routes the content through communications approval, publishes once using an idempotency safeguard and records the resulting post identifier.

### Integration surface

- **Read:** organisations, posts, comments and social metadata
- **Write:** organisation posts and comments; **Validate** against LinkedIn product access
- **Trigger:** notifications/webhooks depend on approved LinkedIn products; **Validate**
- **Confidence:** **High** for documented post APIs; **Medium** for universal product eligibility
- **Key constraint:** LinkedIn API access is product and permission controlled. No autonomous external publication without explicit communications authority and approval.

---

## 21. X

**Category:** Social publication and monitoring  
**Essential:** No  
**Display name:** X

### Card description

Search approved public-post context, read mentions and publish governed posts or replies through explicit communications approval.

### What this integration provides

- **Post retrieval:** retrieve a post and supported public metrics.
- **Search:** search recent or permitted posts subject to the organisation's API access tier.
- **Mention context:** retrieve permitted mentions or account activity.
- **Post creation:** publish an approved post from the authorised account.
- **Replies:** post a governed reply to a specific conversation.
- **Event processing:** use available account-activity or webhook mechanisms where enabled.

### Autonomous-agent pattern

The procedure gathers relevant public context, drafts a response or publication grounded in approved information, requires communications approval, publishes once with duplicate protection and records the account, post identifier and result.

### Integration surface

- **Read:** posts, users, search results, mentions and available metrics
- **Write:** create posts and replies
- **Trigger:** webhook/account-activity capability depends on access tier and enabled product; **Validate**
- **Confidence:** **High** for documented post creation and retrieval; **Medium** for deployment-wide webhook availability
- **Key constraint:** External publication must always have explicit account authority, moderation rules, approval and an emergency stop. API access and limits vary by tier.

---

# Product presentation

## Marketplace card

Show:

- display name and vendor
- one-sentence card description
- cross-cutting category
- Essential or Coming soon badge
- connection state
- capability icons for Read, Write and Trigger
- “View details”

## Connector detail page

Show:

1. **What this integration provides** — the connector's capability blocks.
2. **Agent actions** — the exact implemented read, write, trigger and reconcile operations.
3. **Governance** — approval gates, restricted data and prohibited autonomous actions.
4. **Connected modules** — tenant, plan, product and API profile.
5. **Connection health** — last validation, successful read/write, webhook state and error rate.
6. **Permissions** — scopes, service account, allow-lists and field/content restrictions.
7. **Audit** — recent agent actions with procedure, reason, source evidence, object version and outcome.

---

# Engineering recommendations

## 1. Keep primitives and connectors distinct

An **Asset** node creates content. A **System Update** stores or publishes it. A **Delivery** node sends it. A connector may support more than one surface, but the procedure should still expose the separate governed actions.

Example:

```text
Reporter → PowerPoint asset → SharePoint system update → Teams delivery
```

## 2. Generate canvas nodes from one connector contract

Do not maintain a separate hardcoded Autonomy list. The same connector manifest should drive:

- Data Source nodes
- System Update nodes
- optional Delivery nodes
- marketplace cards
- detail pages
- connection health
- runtime operation allow-lists

## 3. Declare operations, not generic connectivity

```yaml
operations:
  read:
    - file.search
    - file.get
  write:
    - file.upload
    - metadata.update
  triggers:
    - file.changed
  restricted:
    - permission.external_share
    - publication.external
```

## 4. Treat every write as a governed command

A write should carry:

- procedure ID and version
- initiating user or event
- agent identity and version
- policy or rule applied
- source evidence
- proposed command
- approval status
- idempotency key
- source-system response
- resulting record or file version

## 5. Do not claim event support without an event contract

Label the actual mechanism:

- webhook
- change notification
- event bus
- delta query
- scheduled polling
- file import
- asynchronous job polling

## 6. Validate before enabling

A connector should remain a stub until it passes:

- contract and licence validation
- credential and scope validation
- sandbox read test
- sandbox write test
- trigger or polling test
- permission and data-loss test
- audit reconstruction test
- failure, retry and idempotency test
- customer acceptance

---

# Research sources

## Microsoft

- Microsoft Graph SharePoint sites, lists and drives documentation
- Microsoft Graph driveItem and file APIs
- Microsoft Graph change notifications and delta query documentation
- Microsoft Graph Teams messages and change notifications documentation

## Content and document platforms

- Box Platform files, folders, metadata and webhooks documentation
- Google Drive API files, changes and push notifications documentation
- Dropbox API files, list-folder cursors and webhooks documentation
- Notion API pages, data sources, blocks and webhooks documentation
- Atlassian Confluence Cloud REST API and webhook documentation
- Adobe PDF Services API documentation

## Communications and publication

- Twilio Programmable Messaging API, status callback and WhatsApp documentation
- Twilio SendGrid Mail Send API and Event Webhook documentation
- Slack Web API, conversations history and Events API documentation
- LinkedIn Posts API and Social Metadata API documentation
- X API posts, search and webhook documentation
- Synthesia API video and webhook documentation

Detailed endpoint availability, product access and rate limits must be revalidated during implementation; vendor APIs and commercial access tiers can change.
