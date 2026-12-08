/**
 * Connector catalogue — consistent product copy for each connector.
 *
 * Source of truth for the connector card description and the detail page's
 * "What this integration provides" + "How autonomous agents use it" content,
 * transcribed from the research-led Connector Catalogue. Keyed by the
 * connectorRegistry `id`. Connectors without an entry fall back to the
 * structured registry data (read/write objects, mappings) on the detail page.
 *
 * Product functionality is not automatically equivalent to API functionality:
 * anything a deployment advertises as an operational write/trigger must be
 * validated against the customer's licensed modules and supported interface.
 */

export type CapabilityBadge = 'read' | 'write' | 'trigger' | 'approve' | 'evidence';

export interface CatalogueBlock {
  title: string;
  body: string;
}

export interface CatalogueEntry {
  /** One-sentence marketplace card description. */
  description: string;
  /** Optional short display name + product qualifier (e.g. "NEC" + "Housing"). */
  qualifier?: string;
  /** "What this integration provides" capability blocks. */
  provides: CatalogueBlock[];
  /** "How autonomous agents use it" — numbered steps or a short paragraph. */
  agentPattern: string[] | string;
  /** Implemented capability badges shown on the detail header. */
  badges: CapabilityBadge[];
  /** Key governance / integration constraint. */
  constraint?: string;
}

export const CONNECTOR_CATALOGUE: Record<string, CatalogueEntry> = {
  // ── GOV.UK Notify ─────────────────────────────────────────────────────────
  govuk_notify: {
    description: 'Send approved email, SMS and letter communications, personalise them with service data and track delivery outcomes.',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Multichannel notifications', body: 'Send emails, text messages and letters from approved GOV.UK Notify templates as part of an autonomous procedure.' },
      { title: 'Personalised service updates', body: 'Populate approved template variables with case references, appointment details, deadlines, payment links and next steps without allowing agents to invent uncontrolled wording.' },
      { title: 'Scheduled communications', body: 'Schedule reminders and updates for future delivery, such as appointment reminders, evidence deadlines and statutory progress updates.' },
      { title: 'Delivery status', body: 'Retrieve message status so agents can confirm delivery, detect failures and choose an approved fallback channel.' },
      { title: 'Inbound SMS responses', body: 'Receive and process replies where the Notify service has an inbound number, allowing an agent to classify the response and resume the relevant procedure.' },
      { title: 'Communication evidence', body: 'Record the template, channel, recipient, timestamp, notification identifier and delivery outcome in the originating case system.' },
    ],
    agentPattern: [
      'An agent identifies that a resident update is required.',
      'Policy selects the approved template and permitted channel.',
      'The connector sends the personalised notification.',
      'Delivery status is monitored.',
      'Failed delivery triggers an alternative channel or human task.',
      'The outcome is written to the case audit trail.',
    ],
    constraint: 'Messages should be template-governed. Template creation and unrestricted content generation remain an administrative function.',
  },

  // ── GOV.UK Pay ────────────────────────────────────────────────────────────
  govuk_pay: {
    description: 'Create secure payment journeys, monitor payment outcomes and reconcile payments with the originating public-service case.',
    badges: ['read', 'write', 'trigger'],
    provides: [
      { title: 'Payment requests', body: 'Create a payment for a defined amount, description and service reference, then return the hosted payment URL to the resident.' },
      { title: 'Payment status', body: 'Retrieve the current state of a payment so agents can distinguish successful, failed, cancelled and incomplete journeys.' },
      { title: 'Payment events', body: 'Read the event history for a payment to explain what happened and support operational investigation.' },
      { title: 'Real-time payment triggers', body: 'Receive webhook events when payment states change, allowing the procedure to continue immediately after success or failure.' },
      { title: 'Refund initiation', body: 'Create full or partial refunds where the service, user role and approval policy permit them.' },
      { title: 'Recurring-payment agreements', body: 'Use recurring-payment agreements for eligible services where GOV.UK Pay has enabled the capability and the resident has provided the required authority.' },
    ],
    agentPattern: [
      'An agent calculates or retrieves the approved charge.',
      'A governed payment request is created.',
      'The agent sends the hosted payment link through an approved channel.',
      'A webhook resumes the procedure when payment completes.',
      'The source case is updated and a receipt or next step is issued.',
      'Refunds or exceptions pass through policy and approval controls.',
    ],
    constraint: 'The connector must not collect or store card details. Financial thresholds and refunds should support human approval policies.',
  },

  // ── Dynamics 365 ──────────────────────────────────────────────────────────
  dynamics365_customer: {
    description: 'Connect customer, case, task and interaction records so agents can resolve enquiries and keep the corporate CRM current.',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Customer and household context', body: 'Find contacts, accounts, relationships, addresses, communication preferences and locally configured customer attributes.' },
      { title: 'Cases and service requests', body: 'Retrieve, create and update cases, including category, priority, ownership, status, SLA data and resolution details.' },
      { title: 'Activities and interactions', body: 'Read and create notes, emails, phone-call records, appointments and tasks so autonomous activity remains visible to service teams.' },
      { title: 'Documents and evidence', body: "Associate evidence or document references with the appropriate record, subject to the council's storage architecture and permissions." },
      { title: 'Workflow events', body: 'Use Dataverse webhooks, service endpoints or change tracking to start procedures when records are created or changed.' },
      { title: 'Configurable service objects', body: 'Work with council-specific Dataverse tables and relationships rather than restricting the connector to standard CRM entities.' },
    ],
    agentPattern: [
      'An interaction or case event starts a procedure.',
      'The agent assembles customer and case context from related Dataverse records.',
      'Approved actions are completed in specialist systems.',
      'The CRM case, activities and outcome are updated.',
      'Unresolved or high-risk work is assigned to a named team with a complete evidence pack.',
    ],
    constraint: 'Dynamics 365 is an extensible platform. Capability depends on the organisation’s Dataverse schema and security roles.',
  },

  // ── NEC Housing ───────────────────────────────────────────────────────────
  nec_housing: {
    description: 'Connect resident, tenancy, property, rent, repairs and housing-case records to governed end-to-end housing procedures.',
    qualifier: 'Housing',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Residents, households and tenancies', body: 'Retrieve people, household composition, tenancy status, contact details and relationships linked to a tenancy or property.' },
      { title: 'Properties and assets', body: 'Read property hierarchy, address, tenure, responsibility and relevant asset or compliance context.' },
      { title: 'Repairs and appointments', body: 'Retrieve repair requests, work orders, priorities, appointments and completion status; create or update repair activity where the enabled interface permits it.' },
      { title: 'Rent and account context', body: 'Read rent accounts, balances, transactions, arrangements and arrears indicators needed for authorised procedures.' },
      { title: 'Housing cases and interactions', body: 'Retrieve and append case notes, contact history, documents and evidence against the appropriate customer, tenancy or property record.' },
      { title: 'Status-driven procedures', body: 'Start or resume procedures when tenancy, case, repair, appointment or account states change, where event interfaces or integration middleware are available.' },
    ],
    agentPattern: 'An agent can identify the resident and property, determine tenancy and service responsibility, inspect relevant repair or account history, apply an approved housing procedure, raise or update the operational record, communicate the outcome and maintain the audit trail.',
    constraint: 'NEC Housing is a distinct connector from NEC Revenues and Benefits. Writes and triggers must be validated by NEC version, module and licensed API.',
  },

  // ── NEC Revenues and Benefits ─────────────────────────────────────────────
  nec_revenues_benefits: {
    description: 'Connect council tax, business-rates, benefit and support records so agents can answer enquiries, process evidence and progress approved changes.',
    qualifier: 'Revenues & Benefits',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Customer and property accounts', body: 'Find liable parties, properties, account references, occupancy periods and contact details.' },
      { title: 'Council-tax and business-rate balances', body: 'Retrieve charges, payments, instalments, discounts, exemptions, reliefs, recovery stages and current balances.' },
      { title: 'Benefit and support claims', body: 'Read claim status, household and income data, awards, overpayments, suspensions and decision history, subject to role-based permissions.' },
      { title: 'Evidence and changes', body: 'Associate submitted evidence and create or progress changes of circumstance where the supported interface allows.' },
      { title: 'Tasks and processing status', body: 'Retrieve outstanding work, verification requirements and processing states so agents can explain delays and complete routine follow-up.' },
      { title: 'Decision and outcome updates', body: 'Write approved determinations, notes, task outcomes and correspondence references back to the authoritative record where enabled.' },
    ],
    agentPattern: 'The agent identifies the account or claim, retrieves the current authoritative position, checks evidence against an approved procedure, completes routine calculations or classifications only where authorised, records the outcome, and escalates discretionary or appealable decisions.',
    constraint: 'Benefit entitlement, liability, recovery and discretionary-relief decisions require explicit policy gates and human accountability where legislation or local policy demands it.',
  },

  // ── MRI Housing ───────────────────────────────────────────────────────────
  mri_housing: {
    description: "Connect customer, tenancy, property, repairs, rent and asset information through MRI's housing ecosystem.",
    qualifier: 'Housing',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Customer and tenancy view', body: 'Retrieve resident, tenancy, household, contact and communication information from the central housing record.' },
      { title: 'Property and asset context', body: "Read properties, components, safety information and asset-management data made available through the customer's MRI configuration." },
      { title: 'Repairs and service requests', body: 'Retrieve repairs, appointments and work status and create or update supported requests through available MRI APIs.' },
      { title: 'Rent and service-charge context', body: 'Read account balances, transactions, arrangements and service-charge information for approved resident-support procedures.' },
      { title: 'Housing cases and neighbourhood activity', body: 'Access relevant ASB, allocations, visits, feedback, voids or estate-management records where those modules are deployed.' },
      { title: 'Secure data exchange', body: 'Use MRI Information eXchange and customer-specific APIs to exchange data with autonomous procedures and connected systems.' },
    ],
    agentPattern: 'Agents assemble a real-time customer and property view, identify the relevant procedure, take approved operational action, and synchronise the decision, evidence and communication outcome back to MRI.',
    constraint: 'MRI has multiple housing product lines and modules. The implementation profile must record the exact product and API package.',
  },

  // ── Civica Cx Housing ─────────────────────────────────────────────────────
  civica_cx_housing: {
    description: 'Connect housing, repairs, customer, asset and compliance records to autonomous resident-service and operational procedures.',
    qualifier: 'Housing',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Contacts, households and tenancies', body: 'Retrieve contact, household, tenancy, agreement and address information needed to identify the resident and service relationship.' },
      { title: 'Housing cases', body: 'Read and update housing-related cases, interactions, outcomes and assigned actions where enabled.' },
      { title: 'Repairs and contractor activity', body: 'Access repair requests, work orders, appointments, scheduling and job progress across Cx repairs and contractor modules.' },
      { title: 'Assets and compliance', body: 'Retrieve property components, surveys, planned works, safety obligations, servicing and inspection status.' },
      { title: 'Housing needs and homelessness', body: 'Access applications, assessments, advice, prevention activity, allocations and temporary-accommodation context when those modules are deployed.' },
      { title: 'Mobile evidence and updates', body: 'Write notes, photographs, survey results and completion data from field activity into the relevant Cx records, subject to supported APIs.' },
    ],
    agentPattern: 'Agents combine resident, property, case and operational data; classify and progress routine work; dispatch field activity; monitor completion; and update Cx with an auditable decision and evidence trail.',
    constraint: 'Cx is modular. Connector permissions and capability must be declared by module.',
  },

  // ── Liquidlogic ───────────────────────────────────────────────────────────
  liquid_logic: {
    description: 'Connect person, referral, assessment, plan, safeguarding and case records to tightly governed social-care procedures.',
    badges: ['read', 'write', 'approve', 'evidence'],
    provides: [
      { title: 'Person and relationship context', body: 'Retrieve the person record, household and family relationships, addresses, identifiers and allocated practitioners.' },
      { title: 'Referrals and contacts', body: 'Read and create permitted contacts, referrals and presenting-needs information while maintaining source and consent metadata.' },
      { title: 'Assessments and plans', body: 'Retrieve assessments, care or support plans, review dates, outcomes and outstanding actions.' },
      { title: 'Safeguarding context', body: 'Surface safeguarding flags, current concerns and restrictions so agents can apply mandatory escalation and information-handling rules.' },
      { title: 'Tasks, visits and workflow', body: 'Read assigned work, statutory deadlines, visits and workflow status; create approved tasks, notes or follow-up actions where enabled.' },
      { title: 'Case chronology and evidence', body: 'Retrieve the authorised chronology and append structured notes, documents or evidence with provenance and agent identity.' },
    ],
    agentPattern: 'Agents support preparation, coordination, evidence chasing, deadline monitoring and routine updates. They must not autonomously make unreviewed safeguarding, eligibility, capacity, removal, placement or care-package decisions.',
    constraint: 'Default to human approval for material care and safeguarding decisions. Apply strict purpose limitation and field-level access.',
  },

  // ── Mosaic ────────────────────────────────────────────────────────────────
  mosaic_social_care: {
    description: 'Connect social-care contacts, referrals, assessments, plans and case activity to governed agent-assisted workflows.',
    badges: ['read', 'write', 'approve', 'evidence'],
    provides: [
      { title: 'Person and case search', body: 'Find people, relationships, addresses, identifiers, allocated workers and open or historic cases.' },
      { title: 'Contacts and referrals', body: 'Retrieve and, where supported, create structured contacts and referrals with source, reason and urgency.' },
      { title: 'Assessments and support plans', body: 'Read assessments, outcomes, plans, services, reviews and outstanding information requirements.' },
      { title: 'Workflow and statutory dates', body: 'Monitor workflow stages, assignments, visits, review dates and statutory deadlines.' },
      { title: 'Case notes and documents', body: 'Retrieve authorised history and append approved notes, evidence or document references with full provenance.' },
      { title: 'Risk-led escalation', body: 'Surface safeguarding, vulnerability and risk indicators so the autonomous procedure can stop, restrict disclosure and route immediately to an accountable professional.' },
    ],
    agentPattern: 'Use agents for triage support, preparation, coordination, reminders, evidence collation and record updates; retain professional judgement and legally significant decisions with authorised practitioners.',
    constraint: 'Do not market individual read/write actions as available until validated with Access and a representative customer environment.',
  },

  // ── IDOX Planning and Building Control ────────────────────────────────────
  idox_uniform: {
    description: 'Connect applications, properties, consultees, documents, inspections and decisions to end-to-end development-management procedures.',
    qualifier: 'Planning & Building Control',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Applications and sites', body: 'Retrieve applications, types, applicants, agents, site addresses, UPRNs, proposals and key dates.' },
      { title: 'Validation and requirements', body: 'Read validation status and missing information; add approved validation findings, tasks or requests where the enabled interface permits.' },
      { title: 'Plans and supporting documents', body: 'Retrieve indexed plans, forms and evidence and associate new documents with the correct application.' },
      { title: 'Consultations and representations', body: 'Read consultees, consultation deadlines and representations; create or progress consultation activity where enabled.' },
      { title: 'Inspections and enforcement', body: 'Retrieve and update inspection, building-control and enforcement activity, including visit outcomes and follow-up actions.' },
      { title: 'Recommendations and decisions', body: 'Prepare structured officer recommendations, conditions and decision evidence, while reserving delegated or committee decisions for authorised users and policy gates.' },
    ],
    agentPattern: 'Agents can ingest and classify applications, check completeness against rules, chase missing evidence, coordinate consultations, prepare case summaries and update administrative stages. Material planning judgement and statutory decisions remain governed.',
    constraint: 'Separate automated administrative processing from planning judgement.',
  },

  // ── IDOX Public Protection ────────────────────────────────────────────────
  idox_public_protection: {
    description: 'Connect licensing, environmental health, trading standards, private-sector housing and enforcement cases to governed regulatory procedures.',
    qualifier: 'Public Protection',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Applications, complaints and service requests', body: 'Retrieve and create supported regulatory applications, complaints and requests with person, business, premises and service context.' },
      { title: 'Premises, businesses and responsible persons', body: 'Find establishments, properties, licence holders, operators and related history.' },
      { title: 'Inspections and visits', body: 'Retrieve due inspections and risk data; create visit tasks and record approved findings, evidence and follow-up activity.' },
      { title: 'Licences, conditions and renewals', body: 'Read licence status, conditions, expiry and renewal data and progress routine administrative actions where enabled.' },
      { title: 'Investigations and enforcement', body: 'Retrieve case history, notices, offences and actions; prepare evidence and workflow tasks without autonomously exercising coercive powers.' },
      { title: 'Documents, payments and correspondence', body: 'Associate supporting documents, payment references and approved communications with the regulatory case.' },
    ],
    agentPattern: 'Agents can triage incoming reports, check applications, arrange inspections, chase documents, monitor deadlines, draft notices and update routine case states. Formal enforcement, prosecution and discretionary regulatory decisions require authorised approval.',
    constraint: 'Enforcement actions and legally significant notices must pass through explicit authority and approval controls.',
  },

  // ── Planning Portal ───────────────────────────────────────────────────────
  planning_portal: {
    description: "Ingest submitted planning applications, structured question data, fees, plans and supporting documents into the council's planning workflow.",
    badges: ['read', 'trigger'],
    provides: [
      { title: 'Application retrieval', body: 'Retrieve each online application and its application-type identifiers for creation in the appropriate back-office workflow.' },
      { title: 'Structured application data', body: 'Ingest answers from application question sets in standardised formats, reducing re-keying and validation errors.' },
      { title: 'Plans and supporting evidence', body: 'Retrieve uploaded plans, forms and supporting documents with document-type metadata.' },
      { title: 'Amendments', body: 'Detect submitted amendments, amended fields, supporting files and applicant-provided reasons.' },
      { title: 'Fee and submission context', body: 'Retrieve the submission and associated payment context made available through the connector.' },
      { title: 'Intake orchestration', body: 'Route application types to the appropriate IDOX, Arcus, NEC or other planning system and trigger validation procedures.' },
    ],
    agentPattern: 'The connector starts the intake process. Agents classify the submission, map data, check completeness, index documents, identify obvious omissions and create the corresponding planning case. Updates back to Planning Portal should not be assumed universally available.',
    constraint: 'The Planning Portal is an intake channel, not the authoritative planning case-management system.',
  },

  // ── Bartec ────────────────────────────────────────────────────────────────
  bartec_collective: {
    description: 'Connect collection rounds, properties, containers, subscriptions, crews and in-cab outcomes to autonomous waste-service procedures.',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Collection schedules and rounds', body: 'Retrieve service calendars, routes, rounds, stops, crews and planned collection activity.' },
      { title: 'Properties, services and containers', body: 'Read the waste services, container types and subscriptions associated with an address or UPRN.' },
      { title: 'Missed collections and exceptions', body: 'Check in-cab outcomes and exception codes before determining whether a missed-bin report is valid.' },
      { title: 'Service requests and subscriptions', body: 'Create or update supported requests such as missed collections, replacement containers and garden-waste services.' },
      { title: 'Operational progress', body: 'Use real-time or near-real-time vehicle and route information to provide accurate service updates and trigger recovery activity.' },
      { title: 'Completion and compliance evidence', body: 'Write collection outcomes, notes, photos or resolution data and maintain the evidence required for operational reporting and digital waste tracking where deployed.' },
    ],
    agentPattern: 'An agent receives a resident request, checks address eligibility and the actual collection outcome, applies the council’s policy, raises an approved recovery task where justified, updates the record and communicates the decision.',
    constraint: 'Decisions such as whether a return collection is due must use locally configured policy and actual in-cab evidence.',
  },

  // ── ROCC ──────────────────────────────────────────────────────────────────
  rocc_fsm: {
    description: 'Connect housing repairs, diagnostics, appointments, work orders, operatives, materials and completion evidence to autonomous repairs procedures.',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Repair diagnosis and job creation', body: 'Use structured diagnostic data to identify the repair, priority and trade and raise an approved job.' },
      { title: 'Appointments', body: 'Retrieve availability and book, amend or cancel appointments through supported self-service APIs.' },
      { title: 'Work orders and history', body: 'Read current jobs, statuses, previous repairs, notes and property-related repair history.' },
      { title: 'Scheduling and operative progress', body: 'Retrieve assignment, operative and progress data to explain delays and coordinate next actions.' },
      { title: 'Evidence and notes', body: 'Upload images, add notes and associate evidence with the repair or work order.' },
      { title: 'Completion, cost and follow-on work', body: 'Retrieve completion outcomes, costs, materials and follow-on requirements; create approved further work where supported.' },
    ],
    agentPattern: 'An agent diagnoses the issue conversationally, checks property and repair history, applies priority and vulnerability rules, raises the repair, books an appointment, monitors progress, handles approved changes, validates completion evidence and updates the housing system.',
    constraint: 'Emergency prioritisation, vulnerability and disrepair risk require explicit policy gates and escalation.',
  },

  // ── Totalmobile ───────────────────────────────────────────────────────────
  totalmobile: {
    description: 'Connect jobs, appointments, field workers, assets, mobile evidence and completion outcomes across public-service field operations.',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Work and service orders', body: 'Retrieve and create supported jobs with service type, priority, location, skills and required completion data.' },
      { title: 'Scheduling and assignment', body: 'Read resource availability and assignment status and submit approved scheduling or rescheduling actions where enabled.' },
      { title: 'Mobile worker progress', body: 'Track accepted, travelling, arrived, paused and completed states to keep procedures and residents informed.' },
      { title: 'Assets and location', body: 'Retrieve relevant asset, site, GIS and service-history context; synchronise approved asset updates where supported.' },
      { title: 'Forms, evidence and signatures', body: 'Receive structured mobile forms, photographs, notes, measurements and signatures from completed visits.' },
      { title: 'Exceptions and follow-on activity', body: 'Detect failed access, safety issues, incomplete work and follow-on requirements, then start the appropriate recovery procedure.' },
    ],
    agentPattern: 'An agent creates or receives the field task, enriches it with relevant context, coordinates the appointment, monitors execution, responds to exceptions and writes the verified outcome to the originating case or system of record.',
    constraint: 'Totalmobile covers multiple products. The implementation profile must name the modules and supported API contract.',
  },

  // ── CareDirector ──────────────────────────────────────────────────────────
  caredirector: {
    description: 'Connect people, referrals, assessments, plans, services and case activity to governed social-care procedures.',
    badges: ['read', 'write', 'trigger', 'approve', 'evidence'],
    provides: [
      { title: 'Person and relationship context', body: 'Retrieve person records, household and family relationships, identifiers, addresses and allocated practitioners.' },
      { title: 'Contacts and referrals', body: 'Read and, where enabled, create structured contacts and referrals with source, reason, urgency and consent context.' },
      { title: 'Assessments and plans', body: 'Retrieve assessments, outcomes, support plans, review dates and outstanding actions.' },
      { title: 'Services and placements', body: 'Read commissioned services, providers, packages, placements and service status where the deployed modules support them.' },
      { title: 'Workflow and statutory dates', body: 'Monitor assignments, workflow stages, visits, reviews and statutory deadlines.' },
      { title: 'Case chronology and evidence', body: 'Retrieve authorised history and append approved notes, documents or evidence with provenance.' },
    ],
    agentPattern: 'Agents support triage, evidence collection, coordination, deadline monitoring, record preparation and routine updates. Eligibility, safeguarding, capacity, placement and care-package decisions must pass through accountable professional review.',
    constraint: 'Read: functional domain established. Write/trigger: validate against the deployed Advanced/CareDirector integration interfaces and customer configuration.',
  },

  // ── CareFirst ─────────────────────────────────────────────────────────────
  carefirst_social_care: {
    description: 'Connect social-care person, referral, assessment, service and financial records to tightly governed agent-assisted workflows.',
    badges: ['read', 'write', 'trigger', 'approve', 'evidence'],
    provides: [
      { title: 'People and relationships', body: 'Find people, carers, household members, addresses, identifiers and allocated workers.' },
      { title: 'Contacts and referrals', body: 'Retrieve contacts and referrals and create permitted intake records where enabled.' },
      { title: 'Assessments and care plans', body: 'Read assessments, needs, outcomes, plans, reviews and authorised decision history.' },
      { title: 'Services and finance', body: 'Retrieve services, care packages, providers, contributions and relevant financial-assessment context.' },
      { title: 'Tasks and workflow', body: 'Read outstanding work, assignments, review dates and statutory deadlines.' },
      { title: 'Notes and documents', body: 'Append approved case notes and evidence while preserving author, source and timestamp.' },
    ],
    agentPattern: 'Agents can prepare cases, chase information, coordinate services and maintain records. Material care, safeguarding and financial decisions remain subject to explicit policy gates and professional approval.',
    constraint: 'Read/write/trigger support must be validated against the authority’s CareFirst version, hosting model and available Civica interfaces.',
  },

  // ── Eclipse ───────────────────────────────────────────────────────────────
  eclipse_social_care: {
    description: 'Connect social-care, safeguarding, early-years and commissioning records to governed procedures and coordinated casework.',
    badges: ['read', 'write', 'trigger', 'approve', 'evidence'],
    provides: [
      { title: 'Person and case records', body: 'Retrieve people, relationships, addresses, allocated teams and open or historic cases.' },
      { title: 'Referrals and assessments', body: 'Read and create supported referrals, assessments, forms and workflow records.' },
      { title: 'Plans, reviews and outcomes', body: 'Retrieve support plans, review activity, outcomes and outstanding actions.' },
      { title: 'Safeguarding workflows', body: 'Surface risk, safeguarding and restriction data and stop autonomous processing when mandatory escalation applies.' },
      { title: 'Commissioning and placements', body: 'Access supported placement, provider, package and bed-management data where the modules are deployed.' },
      { title: 'API-driven updates', body: 'Create or update permitted records through Eclipse integration services with full agent provenance.' },
    ],
    agentPattern: 'Agents can collate evidence, prepare assessments, monitor deadlines, coordinate providers and update routine workflow states. Professional judgement and coercive or safeguarding decisions remain human-controlled.',
    constraint: 'OLM states that Eclipse APIs can support integration across its functionality; exact entities, commands and events must be validated per deployment.',
  },

  // ── govService ────────────────────────────────────────────────────────────
  govservice: {
    description: 'Connect resident forms, service requests, workflow and case records to automated end-to-end council services.',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Resident submissions', body: 'Retrieve structured form data, attachments, identity context and service references.' },
      { title: 'Service requests', body: 'Create, retrieve and update cases, categories, locations, status, priority and ownership.' },
      { title: 'Workflow progression', body: 'Move cases through configured workflow stages and create approved follow-up actions.' },
      { title: 'Customer communications', body: 'Generate status updates and correspondence from controlled templates or connected channels.' },
      { title: 'Back-office hand-off', body: 'Send requests and data into specialist systems and reconcile the resulting reference and outcome.' },
      { title: 'Integration Manager', body: 'Use configured integrations to exchange information with council applications and data services.' },
    ],
    agentPattern: 'Agents can understand the request, check eligibility, create or update the service case, invoke specialist actions and communicate the result while preserving a single case history.',
    constraint: 'Product and integration capability are evidenced; endpoint-level operations and event mechanisms should be confirmed against the customer’s Granicus configuration.',
  },

  // ── Jadu Connect ──────────────────────────────────────────────────────────
  jadu: {
    description: 'Connect customer, case and workflow records so agents can create, progress and resolve council service requests.',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Cases', body: 'List, filter, create and edit cases using Jadu’s Service API.' },
      { title: 'Workflow transitions', body: 'Move cases through permitted states and trigger configured rules or follow-up actions.' },
      { title: 'People', body: 'Find or create people and associate them with the correct service request.' },
      { title: 'Files and evidence', body: 'Attach files and structured evidence to the relevant case.' },
      { title: 'User-aware permissions', body: 'Execute actions using API-key or OAuth-authenticated permissions tied to Jadu roles and groups.' },
      { title: 'Rules and webhooks', body: 'Start connected actions when cases or workflow events meet configured conditions.' },
    ],
    agentPattern: 'Agents can create a case from an interaction, enrich it with evidence, progress routine workflow, call specialist systems and update the Jadu record with the verified outcome.',
    constraint: 'Jadu publicly documents strong read/write Service API functionality. Webhook and rule coverage should be validated in the target version.',
  },

  // ── Netcall Liberty ───────────────────────────────────────────────────────
  netcall: {
    description: 'Connect low-code workflows, cases, contact-centre interactions and automation across fragmented council systems.',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Case and process data', body: 'Retrieve and update records held in Liberty applications and workflows.' },
      { title: 'Omnichannel interactions', body: 'Use voice, email, messaging and web-interaction context to start or enrich procedures.' },
      { title: 'Workflow orchestration', body: 'Create tasks, route work, progress stages and invoke approved automation.' },
      { title: 'CRM and back-office integration', body: 'Exchange customer and case activity with connected operational systems.' },
      { title: 'Robotic automation', body: 'Use governed RPA where source systems lack suitable APIs, with explicit monitoring and failure handling.' },
      { title: 'Operational events', body: 'Trigger agents from workflow, contact-centre or process events where configured.' },
    ],
    agentPattern: 'Agents can unify interaction context, coordinate work across Liberty and legacy systems, and maintain an auditable case outcome rather than merely answering a question.',
    constraint: 'Platform-level integration is well established; precise object and event contracts depend on the Liberty application built by each customer.',
  },

  // ── EHC Hub ───────────────────────────────────────────────────────────────
  ehc_hub: {
    description: 'Connect EHCP requests, evidence, consultations, plans and statutory deadlines to coordinated SEND procedures.',
    badges: ['read', 'write', 'trigger', 'approve', 'evidence'],
    provides: [
      { title: 'Children and requests', body: 'Retrieve child, parent, education-setting and EHC needs-assessment request details.' },
      { title: 'Evidence collection', body: 'Track professional advice, submitted evidence, missing contributions and due dates.' },
      { title: 'Consultations', body: 'Create and monitor consultations with schools, settings and partner professionals where enabled.' },
      { title: 'Plan development', body: 'Read draft and final plan sections, outcomes, provision and placement information.' },
      { title: 'Statutory timelines', body: 'Monitor assessment, decision, consultation, issue and review deadlines.' },
      { title: 'Family and professional updates', body: 'Record approved updates, requests and decisions and communicate next steps through connected channels.' },
    ],
    agentPattern: 'Agents can coordinate evidence, chase overdue advice, prepare summaries, monitor deadlines and update administrative stages. Statutory decisions, provision and placement judgements require authorised review.',
    constraint: 'Functional scope is clear; external read/write APIs and events require direct IDOX/customer validation.',
  },

  // ── EYES ──────────────────────────────────────────────────────────────────
  eyes_education: {
    description: 'Connect early-years, education and SEND records to coordinated procedures for children, families and providers.',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Child and family records', body: 'Retrieve child, parent, address, setting and relationship information.' },
      { title: 'Early-years entitlements', body: 'Read eligibility, funded-place, provider and attendance context where deployed.' },
      { title: 'SEND case activity', body: 'Retrieve referrals, assessments, plans, reviews, actions and professional involvement.' },
      { title: 'Provider and setting data', body: 'Access provider, school or setting details and service relationships.' },
      { title: 'Tasks and deadlines', body: 'Monitor workflow, evidence requirements, assignments and statutory dates.' },
      { title: 'Notes and evidence', body: 'Append approved notes, documents and outcomes to the correct child or case record.' },
    ],
    agentPattern: 'Agents can support eligibility checks, evidence collection, provider coordination, deadline management and routine record maintenance, while reserving statutory SEND decisions for authorised officers.',
    constraint: 'The precise Liquidlogic Education/EYES integration surface is not sufficiently public; validate all commands and event mechanisms.',
  },

  // ── Synergy ───────────────────────────────────────────────────────────────
  synergy_education: {
    description: 'Connect child, education, SEND, admissions, transport and early-years information to governed education procedures.',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Child and family information', body: 'Retrieve authorised demographic, relationship, address and education-setting records.' },
      { title: 'SEND and EHCP data', body: 'Access relevant needs, assessment, plan, review and professional-involvement information.' },
      { title: 'Admissions and placements', body: 'Retrieve applications, preferences, offers, placements and status where modules are deployed.' },
      { title: 'Education transport', body: 'Read eligibility, route, operator and journey context and create approved tasks where enabled.' },
      { title: 'Early years and providers', body: 'Access provider, entitlement and placement information.' },
      { title: 'REST data access', body: 'Use Synergy’s authorised REST interfaces to retrieve child-level data and integrate with connected services.' },
    ],
    agentPattern: 'Agents can assemble a child-centred view, coordinate evidence and providers, monitor deadlines and progress routine administration. Placement, eligibility and statutory decisions require policy controls and accountable approval.',
    constraint: 'Access documents a REST API for authorised child-information retrieval; write and trigger operations require validation.',
  },

  // ── Oneserve ──────────────────────────────────────────────────────────────
  oneserve: {
    description: 'Connect service requests, jobs, appointments, workforce, assets and evidence to end-to-end field operations.',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Requests and jobs', body: 'Retrieve and create service requests, jobs, priorities and task requirements.' },
      { title: 'Appointments and dispatch', body: 'Read availability, allocate resources and progress approved booking changes where enabled.' },
      { title: 'Workforce status', body: 'Monitor assignment, travel, arrival, work and completion states.' },
      { title: 'Assets and service history', body: 'Retrieve asset, property, maintenance and prior-work context.' },
      { title: 'Mobile forms and evidence', body: 'Receive notes, forms, images, signatures and completion details.' },
      { title: 'Exceptions and follow-on work', body: 'Detect failed access, incomplete work and new defects and create approved recovery actions.' },
    ],
    agentPattern: 'Agents can convert demand into structured work, coordinate delivery and reconcile the verified field outcome into the originating service record.',
    constraint: 'Product integration capability is established, but API endpoints, write operations and real-time events require vendor validation.',
  },

  // ── Alloy ─────────────────────────────────────────────────────────────────
  alloy: {
    description: 'Connect assets, inspections, defects, tasks, locations and service requests across highways, environment and place services.',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Asset register', body: 'Retrieve asset types, hierarchy, location, condition and lifecycle information.' },
      { title: 'Defects and inspections', body: 'Read and create permitted inspections, defects, observations and risk information.' },
      { title: 'Tasks and work', body: 'Create or update tasks, priorities, assignments, deadlines and completion outcomes.' },
      { title: 'Maps and location', body: 'Use GIS geometry, UPRNs, coordinates and spatial relationships to identify the correct asset.' },
      { title: 'Forms and evidence', body: 'Capture structured forms, photographs, notes and measurements.' },
      { title: 'Workflow events', body: 'Start procedures from new defects, failed inspections, overdue work or status changes where configured.' },
    ],
    agentPattern: 'Agents can identify the asset, assess a reported issue against policy, create the appropriate task, coordinate field activity and update condition and completion evidence.',
    constraint: 'Alloy is integration-oriented, but precise APIs, write commands and events must be validated against the deployed CausewayOne/Alloy edition.',
  },

  // ── Confirm ───────────────────────────────────────────────────────────────
  confirm_asset: {
    description: 'Connect highways, street works, inspections, defects, assets and maintenance activity to governed place-service procedures.',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Highway assets', body: 'Retrieve roads, structures, lighting, signs, drainage and other maintained assets.' },
      { title: 'Inspections and defects', body: 'Read inspection schedules, observations, defects, risk and intervention criteria.' },
      { title: 'Works and maintenance', body: 'Create or update supported orders, tasks, priorities and completion records.' },
      { title: 'Street works and permits', body: 'Access notices, permits, occupancy and coordination information where modules are deployed.' },
      { title: 'Customer reports', body: 'Match reported issues to assets or locations and retrieve prior service history.' },
      { title: 'Evidence and audit', body: 'Append approved notes, photos, measurements and decision rationale.' },
    ],
    agentPattern: 'Agents can validate reported issues, determine responsibility and risk, raise work, coordinate inspections and maintain an auditable asset history.',
    constraint: 'Functional scope is strong; Brightly API, write and event coverage should be validated per Confirm implementation.',
  },

  // ── Civica Property Management ────────────────────────────────────────────
  civica_property_management: {
    description: 'Connect public buildings, estates, leases, maintenance, compliance and property records to autonomous property procedures.',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Property portfolio', body: 'Retrieve sites, buildings, spaces, ownership, occupation and responsibility.' },
      { title: 'Leases and agreements', body: 'Read tenancy, lease, licence, rent-review and key-date information where configured.' },
      { title: 'Maintenance and work', body: 'Retrieve planned and reactive work, contractors, costs and completion status.' },
      { title: 'Compliance', body: 'Access inspection, certification, servicing and statutory-compliance records.' },
      { title: 'Documents and evidence', body: 'Retrieve and associate plans, certificates, surveys and correspondence.' },
      { title: 'Tasks and alerts', body: 'Start or update actions for expiries, failed checks, overdue work and property events.' },
    ],
    agentPattern: 'Agents can monitor obligations, coordinate maintenance, chase evidence, prepare renewals and update routine property-management actions.',
    constraint: 'Exact integration capabilities vary by the Civica Property Management product/version; validate interfaces and supported writes.',
  },

  // ── MRI Horizon ───────────────────────────────────────────────────────────
  mri_horizon: {
    description: 'Connect estate, asset, lease, maintenance and property-finance records to governed public-property procedures.',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Properties and assets', body: 'Retrieve buildings, units, land, assets and portfolio hierarchy.' },
      { title: 'Leases and occupancy', body: 'Read tenants, agreements, dates, obligations, reviews and occupancy data.' },
      { title: 'Maintenance and projects', body: 'Access planned/reactive work, projects, suppliers, costs and completion status.' },
      { title: 'Compliance and inspections', body: 'Retrieve certificates, inspections, risks and renewal dates.' },
      { title: 'Financial context', body: 'Read charges, budgets, commitments and property-related transactions where permitted.' },
      { title: 'Documents and workflow', body: 'Associate documents and progress approved tasks, alerts and outcomes.' },
    ],
    agentPattern: 'Agents can assemble property context, monitor obligations, coordinate work and update routine workflow while financial or legal commitments pass through approval.',
    constraint: 'MRI integration capability is established across its ecosystem; Horizon-specific objects and operations require package-level validation.',
  },

  // ── Symology ──────────────────────────────────────────────────────────────
  symology: {
    description: 'Connect street works, permits, inspections, coordination and highway activity to governed network-management procedures.',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Notices and permits', body: 'Retrieve and create supported street-works notices, permit applications and status updates.' },
      { title: 'Works and promoters', body: 'Access works details, locations, timings, promoter and contractor information.' },
      { title: 'Coordination and conflicts', body: 'Identify clashes, restrictions, embargoes and coordination requirements.' },
      { title: 'Inspections and defects', body: 'Retrieve inspection activity, failures, defects and follow-up actions.' },
      { title: 'Charges and penalties', body: 'Read relevant charges, fixed penalties and transaction status where deployed.' },
      { title: 'Events and deadlines', body: 'Trigger procedures from submissions, responses, deadline risk or status changes.' },
    ],
    agentPattern: 'Agents can validate submissions, check conflicts, prepare routine responses, monitor deadlines and update administrative states. Statutory discretion and enforcement decisions remain authorised.',
    constraint: 'Street-works scope is clear; exact APIs, write operations and events require Symology/customer validation.',
  },

  // ── Aareon ────────────────────────────────────────────────────────────────
  aareon_qlx: {
    description: 'Connect residents, tenancies, properties, rents, repairs and housing workflows to autonomous resident services.',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Residents and tenancies', body: 'Retrieve customer, household, tenancy, agreement and contact-preference data.' },
      { title: 'Properties and assets', body: 'Read property hierarchy, components, responsibility and compliance context.' },
      { title: 'Rent accounts', body: 'Retrieve balance, transactions, arrangements and arrears information where authorised.' },
      { title: 'Repairs and appointments', body: 'Access repair requests, work orders, appointments and status and create updates where supported.' },
      { title: 'Cases and interactions', body: 'Read and append supported case notes, contacts, documents and outcomes.' },
      { title: 'Workflow changes', body: 'Start procedures from changes to tenancy, repair, account or case status where integration permits.' },
    ],
    agentPattern: 'Agents can answer resident questions, establish responsibility, raise or progress routine work, communicate outcomes and keep Aareon current.',
    constraint: 'Aareon product scope is clear; API surface differs across QL, QL Yuneo and HomeMaster deployments and must be validated.',
  },

  // ── Rubixx ────────────────────────────────────────────────────────────────
  rubixx_housing: {
    description: 'Connect housing, customer, property and operational records through a modern cloud housing platform.',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Customer and tenancy records', body: 'Retrieve resident, household, tenancy and contact information.' },
      { title: 'Properties and assets', body: 'Access property, component and responsibility context.' },
      { title: 'Rent and financial data', body: 'Read balances, transactions and agreed payment arrangements where authorised.' },
      { title: 'Repairs and service requests', body: 'Retrieve and update supported repairs, tasks and service status.' },
      { title: 'Cases and communications', body: 'Record contacts, notes, evidence and outcomes against the correct entity.' },
      { title: 'Cloud workflow and integration', body: 'Use available cloud interfaces to coordinate autonomous procedures with connected services.' },
    ],
    agentPattern: 'Agents can assemble housing context, carry out approved actions and synchronise decisions, evidence and communications back to Rubixx.',
    constraint: 'Public technical detail is limited; all APIs, write operations and trigger mechanisms require direct vendor validation.',
  },

  // ── govDelivery ───────────────────────────────────────────────────────────
  govdelivery: {
    description: 'Send targeted public-service email and messaging campaigns and synchronise subscription and delivery data.',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Subscriber profiles', body: 'Create, update and retrieve subscriber records and channel preferences through supported APIs.' },
      { title: 'Topics and subscriptions', body: 'Manage subscriptions to service topics, alerts and audience groups.' },
      { title: 'Targeted communications', body: 'Send approved updates to defined audiences using controlled content and segmentation.' },
      { title: 'Delivery and engagement', body: 'Retrieve delivery, bounce, open and click information where available.' },
      { title: 'Preference management', body: 'Respect opt-in, opt-out and communication preference changes.' },
      { title: 'Operational triggers', body: 'Start communications from service events and write engagement outcomes back to the source process.' },
    ],
    agentPattern: 'Agents can identify the eligible audience, select approved content, initiate communications and use delivery outcomes to trigger follow-up or channel fallback.',
    constraint: 'Granicus documents subscriber APIs; campaign-send, event and analytics interfaces should be confirmed for the licensed govDelivery package.',
  },

  // ── Microsoft Teams ───────────────────────────────────────────────────────
  ms_teams_public_sector: {
    description: 'Connect teams, channels, chats, meetings and approvals to human-in-the-loop public-service procedures.',
    badges: ['read', 'write', 'trigger', 'approve'],
    provides: [
      { title: 'Teams and channels', body: 'Find permitted teams and channels and post structured operational updates.' },
      { title: 'Chats and messages', body: 'Send or retrieve approved chat content through Microsoft Graph subject to application permissions.' },
      { title: 'Approvals and adaptive cards', body: 'Present decisions, evidence and actions to accountable staff and capture structured responses.' },
      { title: 'Meetings and collaboration', body: 'Create meetings or share context for complex cases requiring multidisciplinary discussion.' },
      { title: 'Files and links', body: 'Share governed references to evidence or case workspaces without duplicating sensitive data unnecessarily.' },
      { title: 'Event-driven escalation', body: 'Notify the correct team when risk, safeguarding, legal judgement or service failure requires intervention.' },
    ],
    agentPattern: 'Agents use Teams primarily as a collaboration and approval surface, not as the authoritative system of record. Every decision should be reconciled back to the source case.',
    constraint: 'Microsoft Graph supports rich read/write operations; exact permissions, retention and event subscriptions depend on tenant policy.',
  },

  // ── Slack ─────────────────────────────────────────────────────────────────
  slack_public_sector: {
    description: 'Connect channels, messages, workflows and approvals to operational agent procedures and team collaboration.',
    badges: ['read', 'write', 'trigger', 'approve'],
    provides: [
      { title: 'Channels and conversations', body: 'Find permitted channels and post structured updates or requests.' },
      { title: 'Messages and threads', body: 'Read authorised context and create replies that preserve the operational conversation.' },
      { title: 'Interactive approvals', body: 'Use buttons, forms or workflow steps to capture human decisions and structured inputs.' },
      { title: 'User and group routing', body: 'Identify the appropriate team or accountable person for escalation.' },
      { title: 'Workflow events', body: 'Start or resume procedures from app mentions, messages, reactions or workflow actions.' },
      { title: 'Audit reconciliation', body: 'Write decisions and outcomes back to the authoritative service record.' },
    ],
    agentPattern: 'Agents can ask for review, deliver concise case context and capture approvals, while Slack remains a collaboration layer rather than the master case file.',
    constraint: 'Slack APIs and events are mature; data access is constrained by workspace permissions, app scopes and retention settings.',
  },

  // ── WhatsApp ──────────────────────────────────────────────────────────────
  whatsapp_public_sector: {
    description: 'Hold secure, two-way resident conversations and exchange approved messages, media and service updates.',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Outbound templates', body: 'Send approved WhatsApp templates for reminders, status updates and requests for information.' },
      { title: 'Two-way conversations', body: 'Receive resident messages and continue an authenticated or appropriately verified service conversation.' },
      { title: 'Media and evidence', body: 'Receive or send supported images, documents and other media with malware and content controls.' },
      { title: 'Delivery and read status', body: 'Track message delivery and read events where available.' },
      { title: 'Conversation hand-off', body: 'Transfer the conversation and complete context to a human adviser when risk or judgement requires it.' },
      { title: 'Case synchronisation', body: 'Associate messages, evidence and outcomes with the correct resident and source case.' },
    ],
    agentPattern: 'Agents can conduct routine conversational procedures, request missing information, send updates and complete actions, while identity confidence and safeguarding rules control what can be disclosed or decided.',
    constraint: 'WhatsApp Business Platform supports messaging, templates, media and webhooks. Exact implementation may use Meta Cloud API or an approved provider.',
  },

  // ── Adelante ──────────────────────────────────────────────────────────────
  adelante: {
    description: 'Connect council payment, income and cash-receipting activity to service procedures and financial reconciliation.',
    badges: ['read', 'write', 'trigger'],
    provides: [
      { title: 'Payment requests', body: 'Create or initiate supported payment journeys for defined services and references.' },
      { title: 'Income allocation', body: 'Associate payments with the correct account, invoice, service or case reference.' },
      { title: 'Payment status', body: 'Retrieve successful, failed, pending or reversed transaction outcomes.' },
      { title: 'Refund and adjustment workflows', body: 'Initiate permitted refunds or adjustments subject to financial approval controls.' },
      { title: 'Receipting and reconciliation', body: 'Record receipts and reconcile transactions with finance and operational systems.' },
      { title: 'Channel support', body: 'Use the configured web, contact-centre, automated-telephone or in-person payment channels.' },
    ],
    agentPattern: 'Agents can calculate or retrieve an approved charge, initiate the payment journey, monitor completion and update the source case and financial reference.',
    constraint: 'Adelante product capability is established; exact API commands, events and product naming vary and require vendor/customer validation.',
  },

  // ── Civica Pay ────────────────────────────────────────────────────────────
  civica_pay: {
    description: 'Connect council payment journeys, transaction status and income allocation to governed service procedures.',
    badges: ['read', 'write', 'trigger'],
    provides: [
      { title: 'Payment initiation', body: 'Create supported payment requests with amount, service and reference context.' },
      { title: 'Payment status', body: 'Retrieve transaction status and outcome for the originating procedure.' },
      { title: 'Income coding', body: 'Associate payments with the correct fund, account, invoice or service code.' },
      { title: 'Refunds and reversals', body: 'Initiate approved refund or reversal activity where the interface permits.' },
      { title: 'Receipts and audit', body: 'Capture receipt identifiers, timestamps and reconciliation information.' },
      { title: 'Multichannel payments', body: 'Coordinate online, telephone or other configured Civica payment channels.' },
    ],
    agentPattern: 'Agents can request payment, observe the result and progress the relevant service only once the authoritative payment outcome is confirmed.',
    constraint: 'Public endpoint-level documentation is limited; validate all read/write, refund and event operations.',
  },

  // ── Pay360 ────────────────────────────────────────────────────────────────
  pay360: {
    description: 'Connect secure payment journeys, transaction outcomes and income reconciliation across council services.',
    badges: ['read', 'write', 'trigger'],
    provides: [
      { title: 'Hosted payments', body: 'Create supported hosted or embedded payment journeys without exposing card details to the agent platform.' },
      { title: 'Transaction retrieval', body: 'Read payment status, reference and relevant outcome metadata.' },
      { title: 'Refunds', body: 'Initiate full or partial refunds where permitted and approved.' },
      { title: 'Tokenised or recurring payments', body: 'Use supported mandates or tokenised arrangements for eligible services.' },
      { title: 'Income management', body: 'Allocate and reconcile transactions with service and finance references.' },
      { title: 'Payment events', body: 'Respond to supported transaction-status callbacks or scheduled reconciliation.' },
    ],
    agentPattern: 'Agents can initiate a compliant payment journey, wait for confirmation, update the service case and trigger approved recovery or follow-up when payment fails.',
    constraint: 'Pay360/Access PaySuite capabilities vary by contracted products. API and webhook coverage must be validated.',
  },

  // ── Arcus — Planning & Building Control ───────────────────────────────────
  arcus_planning: {
    description: 'Connect planning, building-control, land, document and workflow records to end-to-end development procedures.',
    qualifier: 'Planning & Building Control',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Applications and sites', body: 'Retrieve applications, applicants, agents, proposals, addresses, UPRNs and key dates.' },
      { title: 'Validation', body: 'Read validation checks and missing information and add approved findings or tasks where supported.' },
      { title: 'Documents and plans', body: 'Retrieve indexed plans and supporting evidence and associate new documents with the case.' },
      { title: 'Consultations', body: 'Read and progress consultees, responses and consultation deadlines where enabled.' },
      { title: 'Inspections and enforcement', body: 'Access site visits, inspection results, conditions and follow-up activity.' },
      { title: 'Recommendations and decisions', body: 'Prepare structured recommendations and update administrative stages while keeping statutory judgement authorised.' },
    ],
    agentPattern: 'Agents can ingest, classify and validate applications, coordinate consultations, chase evidence, prepare summaries and update routine case states.',
    constraint: 'Arcus is a modern cloud regulatory platform, but exact APIs, writes and events require direct validation.',
  },

  // ── MasterGov — Planning ──────────────────────────────────────────────────
  mastergov: {
    description: 'Connect applications, land, documents, consultations and decisions to governed planning and building-control workflows.',
    qualifier: 'Planning',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Applications and properties', body: 'Retrieve application, applicant, agent, site and property information.' },
      { title: 'Validation and workflow', body: 'Read requirements, status and tasks and progress approved administrative stages.' },
      { title: 'Plans and documents', body: 'Retrieve and attach supporting documents with correct classification.' },
      { title: 'Consultations and representations', body: 'Monitor consultees, responses, publicity and deadline status.' },
      { title: 'Inspections and conditions', body: 'Read and update supported inspection and condition activity.' },
      { title: 'Decision preparation', body: 'Generate case summaries and draft structured recommendations for authorised review.' },
    ],
    agentPattern: 'Agents can automate intake, evidence checks, coordination and routine updates without replacing professional planning judgement.',
    constraint: 'DEF/MasterGov technical integration detail is limited publicly; validate all APIs, write commands and events.',
  },

  // ── NEC — Planning ────────────────────────────────────────────────────────
  nec_planning: {
    description: 'Connect planning applications, sites, documents, consultations, enforcement and decisions to governed procedures.',
    qualifier: 'Planning',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Applications and sites', body: 'Retrieve application, applicant, agent, site, proposal and date information.' },
      { title: 'Validation', body: 'Read validation status and requirements and record approved administrative outcomes where enabled.' },
      { title: 'Documents and plans', body: 'Access submitted documents, plans, correspondence and evidence.' },
      { title: 'Consultations', body: 'Retrieve consultees, responses and deadline status and create supported consultation actions.' },
      { title: 'Enforcement and inspections', body: 'Access complaints, cases, visits, notices and follow-up activity where modules are deployed.' },
      { title: 'Decision workflow', body: 'Update routine workflow and prepare recommendations while preserving authorised decision-making.' },
    ],
    agentPattern: 'Agents can coordinate intake, validation, consultations, evidence and deadlines, then write verified administrative progress back to NEC.',
    constraint: 'Functional domain is established; exact NEC APIs, write operations and event support require product/version validation.',
  },

  // ── Civica Cx — Regulatory Services ───────────────────────────────────────
  civica_apps_eh: {
    description: 'Connect licensing, environmental health, trading standards, private-sector housing and enforcement records to agent procedures.',
    qualifier: 'Regulatory Services',
    badges: ['read', 'write', 'trigger', 'approve', 'evidence'],
    provides: [
      { title: 'Cases and requests', body: 'Retrieve and create supported complaints, applications and regulatory cases.' },
      { title: 'Contacts, businesses and premises', body: 'Access people, entities, addresses and case relationships.' },
      { title: 'Licensing', body: 'Read licence types, applications, conditions, status, renewals and hearings where deployed.' },
      { title: 'Visits and inspections', body: 'Retrieve due work and record supported findings, ratings and follow-up actions.' },
      { title: 'Enforcement', body: 'Read notices, offences, tasks and evidence and prepare actions for authorised approval.' },
      { title: 'Payments and documents', body: 'Associate fees, payment references, documents and correspondence with the case.' },
    ],
    agentPattern: 'Agents can conduct administrative processing, arrange visits, maintain records and surface risk while coercive powers remain human-controlled.',
    constraint: 'Module capability is clear; external API commands and events must be validated against the deployed Cx Regulatory configuration.',
  },

  // ── Civica — Revenues & Benefits ──────────────────────────────────────────
  civica_revenues_benefits: {
    description: 'Connect council-tax, business-rates, benefits and support records to governed resident and processing procedures.',
    qualifier: 'Revenues & Benefits',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Accounts and properties', body: 'Retrieve liable parties, properties, occupancy, account references and contact information.' },
      { title: 'Charges and balances', body: 'Read charges, payments, instalments, discounts, exemptions, reliefs and balances.' },
      { title: 'Claims and awards', body: 'Retrieve benefit or support claims, award status, suspensions, overpayments and decision history.' },
      { title: 'Evidence and changes', body: 'Associate evidence and create or progress supported changes of circumstance where enabled.' },
      { title: 'Recovery and arrangements', body: 'Read recovery stage, notices and payment arrangements and prepare approved next actions.' },
      { title: 'Tasks and outcomes', body: 'Retrieve outstanding processing tasks and record approved notes, decisions and correspondence references.' },
    ],
    agentPattern: 'Agents can answer account questions, identify missing evidence, progress routine changes and update processing outcomes, while appealable, discretionary or recovery decisions remain governed.',
    constraint: 'Functional scope is established; exact Civica APIs, writes and events require customer/version validation.',
  },

  // ── MRI — Revenues & Benefits ─────────────────────────────────────────────
  mri_revenues_benefits: {
    description: 'Connect council-tax, business-rates, benefit and support data to autonomous enquiry and processing procedures.',
    qualifier: 'Revenues & Benefits',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Customer and account records', body: 'Find liable people, organisations, properties and account references.' },
      { title: 'Billing and balances', body: 'Retrieve charges, transactions, instalments, reliefs, discounts and current balances.' },
      { title: 'Claims and support', body: 'Read claim, award, household, income and overpayment context where authorised.' },
      { title: 'Evidence and changes', body: 'Link evidence and progress supported changes of circumstance through available interfaces.' },
      { title: 'Recovery status', body: 'Read recovery, arrangements, notices and enforcement-stage context.' },
      { title: 'Processing workflow', body: 'Retrieve tasks and record approved decisions, notes and communication outcomes.' },
    ],
    agentPattern: 'Agents can assemble the authoritative position, complete routine checks, chase evidence, update records and communicate outcomes under policy control.',
    constraint: 'MRI integration capability exists across its ecosystem, but exact Revenues & Benefits APIs and events require product-package validation.',
  },

  // ── AMCS ──────────────────────────────────────────────────────────────────
  amcs: {
    description: 'Connect customers, contracts, containers, routes, vehicles, collections and recycling operations to autonomous waste procedures.',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Customers and services', body: 'Retrieve customer, property, contract, subscription and service information.' },
      { title: 'Containers and assets', body: 'Access container type, identifier, ownership, location and service history.' },
      { title: 'Routes and schedules', body: 'Retrieve rounds, stops, planned service dates, crews and route status.' },
      { title: 'Collection outcomes', body: 'Read completed, missed, contaminated or exception outcomes and supporting evidence.' },
      { title: 'Requests and orders', body: 'Create or update supported service requests, deliveries, exchanges and recovery work.' },
      { title: 'Operational events', body: 'Trigger procedures from route, collection, vehicle, customer or exception changes where enabled.' },
    ],
    agentPattern: 'Agents can validate resident requests against real operational data, create approved service actions and communicate accurate outcomes.',
    constraint: 'AMCS is integration-capable; exact APIs, command coverage and real-time events depend on modules and deployment.',
  },

  // ── Routeware ─────────────────────────────────────────────────────────────
  routeware: {
    description: 'Connect routes, vehicles, in-cab activity, collections and resident-service data to automated waste operations.',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Routes and stops', body: 'Retrieve collection routes, stops, schedules and assigned vehicles or crews.' },
      { title: 'In-cab outcomes', body: 'Read service completion, exception codes, timestamps and location evidence.' },
      { title: 'Vehicle context', body: 'Access supported location, telematics and route-progress information.' },
      { title: 'Resident requests', body: 'Validate missed collections and other requests against actual operational outcomes.' },
      { title: 'Recovery actions', body: 'Create supported return, container or service tasks where enabled.' },
      { title: 'Performance events', body: 'Trigger procedures from missed stops, delays, exceptions or completed routes.' },
    ],
    agentPattern: 'Agents can determine what actually happened, apply local missed-collection policy, raise justified recovery action and update the resident.',
    constraint: 'Product capability is established; exact external APIs, writes and events require Routeware deployment validation.',
  },

  // ── Whitespace ────────────────────────────────────────────────────────────
  whitespace_waste: {
    description: 'Connect waste contracts, rounds, properties, containers, in-cab outcomes and service requests to governed procedures.',
    badges: ['read', 'write', 'trigger', 'evidence'],
    provides: [
      { title: 'Properties and services', body: 'Retrieve addresses, service configuration, subscriptions and entitlement context.' },
      { title: 'Rounds and schedules', body: 'Access collection calendars, routes, crews and planned activity.' },
      { title: 'Containers', body: 'Read container types, identifiers, deliveries, replacements and service history.' },
      { title: 'In-cab outcomes', body: 'Retrieve completion and exception data used to validate resident reports.' },
      { title: 'Requests and work', body: 'Create or update supported missed-collection, container and assisted-collection activity.' },
      { title: 'Operational reporting', body: 'Reconcile completion, exceptions and recovery outcomes for service and performance records.' },
    ],
    agentPattern: 'Agents can validate requests against crew data, apply policy, raise approved work, monitor completion and communicate the result.',
    constraint: 'Whitespace’s operational scope is clear; APIs, write commands and events require vendor/customer validation.',
  },
};

export function getConnectorCatalogue(id: string | undefined): CatalogueEntry | undefined {
  return id ? CONNECTOR_CATALOGUE[id] : undefined;
}

export const CAPABILITY_BADGE_LABEL: Record<CapabilityBadge, string> = {
  read: 'Read',
  write: 'Write',
  trigger: 'Trigger',
  approve: 'Approve',
  evidence: 'Evidence',
};
