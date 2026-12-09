import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from "@/components/icons/ds";
import SEO from '@/components/SEO';
import { PublicHeader } from '@/components/layout/PublicHeader';

export interface ChangelogEntry {
  slug: string;
  title: string;
  description: string;
  tag?: string;
  author?: string;
  authorLinkedIn?: string;
  readTime?: number;
  /** Full PLG release note article in markdown (rendered on detail page) */
  content?: string;
}

/** Hero image for each month — same galaxy art used on the Horizons landing tile.
 *  Single source of truth shared by ChangelogMonth and ChangelogItem heroes. */
export const MONTH_HERO_IMAGES: Record<string, string> = {
  'may-2026': '/assets/images/changelog/galaxy-may-2026.png',
  'apr-2026': '/assets/images/changelog/galaxy-0.png',
  'mar-2026': '/assets/images/changelog/galaxy-1.png',
  'feb-2026': '/assets/images/changelog/galaxy-2.png',
  'jan-2026': '/assets/images/changelog/galaxy-3.png',
  'dec-2025': '/assets/images/changelog/galaxy-4.png',
  'nov-2025': '/assets/images/changelog/galaxy-5.png',
};

export const CHANGELOG_DATA: Record<string, { label: string; entries: ChangelogEntry[] }> = {
  'nov-2025': {
    label: 'November 2025',
    entries: [
      {
        slug: 'visual-canvas-builder',
        title: 'Visual Canvas Builder',
        tag: 'Core Platform',
        readTime: 3,
        description: 'Introducing the drag-and-drop agent canvas — a visual workflow builder that lets you construct complex multi-step agent routines without writing code. Connect data sources, AI models, and delivery channels in minutes.',
        content: `## Build Intelligent Workflows Without Writing a Line of Code

The Visual Canvas Builder is the foundation of Vee — a drag-and-drop environment where you design autonomous agent workflows by connecting nodes on an infinite canvas. No code, no configuration files, just visual logic.

<!-- Visual Asset Brief: Show a completed canvas with 6-8 connected nodes forming a real workflow, zoomed to show node labels and connection lines clearly. -->

## What's New

- **Drag-and-drop canvas** — Place data source, AI reasoning, transformation, and delivery nodes onto an infinite workspace and connect them with simple edge drawing
- **Eight node categories** — Triggers, Data Sources, Think (AI), Assets, Logic, System Updates, Delivery, and End nodes give you the full vocabulary for any workflow
- **Real-time validation** — The canvas validates connections as you build, highlighting incompatible node pairings and missing required fields before you save
- **Auto-layout** — One click neatly arranges your nodes when the canvas gets complex, preserving all connections while improving readability
- **Undo/redo** — Full history support so you can experiment freely without fear of losing progress

## How to Get Started

1. Navigate to Workspace and click "Build an Agent" or open an existing agent from My Agents
2. Drag nodes from the left-hand library panel onto the canvas
3. Connect nodes by drawing edges between output and input ports, then configure each node's settings

## The Fine Print

- Canvases currently support up to 50 nodes per workflow — sufficient for the vast majority of use cases
- Collaborative editing (multiple users on one canvas simultaneously) is on the roadmap`,
      },
      {
        slug: 'chat-based-agent-flow-building',
        title: 'Chat-Based Agent Building',
        tag: 'AI',
        readTime: 2,
        description: 'Describe an agent workflow in plain English and Vee builds the canvas for you. Type what you need and the system constructs the full flow — nodes, connections, and configuration included.',
        content: `## Describe What You Need — Vee Builds It

You can now create complete agent workflows by simply describing what you want in natural language. Type a brief into the workspace chat and Vee generates a fully configured canvas with the right nodes, connections, and settings.

<!-- Visual Asset Brief: Screen recording showing a user typing a natural-language brief and the canvas assembling itself in real time. -->

## What's New

- **Natural-language canvas generation** — Describe your workflow in plain English (e.g. "Build an agent that pulls closed-lost deals from HubSpot weekly and sends a Slack summary to the sales team") and Vee constructs the corresponding canvas
- **Intelligent node selection** — The system automatically selects the correct data sources, AI models, and delivery channels based on your description
- **Editable output** — The generated canvas is fully editable, so you can refine, add nodes, or adjust settings after generation

## How to Get Started

1. Open the Workspace and type your workflow description into the chat panel
2. Review the generated canvas on the right-hand side
3. Fine-tune any node settings, then save and activate your agent

## The Fine Print

- Generation works best with clear, specific descriptions — vague prompts may produce incomplete flows
- Complex multi-branch workflows may require manual adjustments after generation`,
      },
      {
        slug: 'trigger-types',
        title: 'Schedule, Webhook & Event Triggers',
        tag: 'Core Platform',
        readTime: 2,
        description: 'Three trigger types give your agents the ability to run on a schedule, respond to external webhooks, or react to system data changes in real time.',
        content: `## Run Agents on Your Terms — Scheduled, Event-Driven, or On-Demand

Triggers are the starting point of every agent workflow. With three distinct trigger types, you control exactly when and how your agents execute.

<!-- Visual Asset Brief: Show the trigger selection panel with all three trigger types displayed as cards with icons. -->

## What's New

- **Schedule triggers** — Run agents on a recurring cadence: hourly, daily, weekly, or custom cron expressions for precise timing
- **Webhook triggers** — Expose a unique URL that external systems can POST to, kicking off an agent run with the payload as context
- **System data change triggers** — React to changes in connected integrations (e.g. a new deal created in HubSpot or a status change in Linear) to run agents in real time

## How to Get Started

1. Open any agent canvas and drag a Trigger node from the library
2. Select your trigger type and configure the schedule, webhook URL, or data change conditions
3. Save the agent — it will begin executing according to the trigger rules immediately

## The Fine Print

- Schedule triggers have a minimum interval of one hour
- Webhook URLs are unique per agent and can be regenerated if compromised`,
      },
      {
        slug: 'conditions-nodes',
        title: 'Conditional Logic Nodes',
        tag: 'Flow Logic',
        readTime: 2,
        description: 'If/else branching logic for your agent workflows. Route data down different paths based on conditions, enabling agents that respond intelligently to varying inputs.',
        content: `## Make Your Agents React Intelligently with If/Else Logic

Conditions nodes introduce binary branching to your workflows. Evaluate any upstream data against rules you define, then route execution down the appropriate path.

<!-- Visual Asset Brief: Show a canvas with a Conditions node splitting into two branches — one labelled "True" and one "False" — each leading to different downstream nodes. -->

## What's New

- **Binary gate evaluation** — Define conditions using field comparisons (equals, contains, greater than, etc.) against upstream node outputs
- **True/false branching** — Each condition node has two output ports, routing data to entirely different workflow branches
- **Chainable logic** — Stack multiple condition nodes in sequence for complex decision trees

## How to Get Started

1. Drag a Conditions node from the Logic section of the node library onto your canvas
2. Configure the condition rule (e.g. "If deal amount > £10,000")
3. Connect the True and False output ports to their respective downstream nodes

## The Fine Print

- Conditions evaluate against the output of the immediately preceding node
- Nested AND/OR logic within a single node is planned for a future release`,
      },
      {
        slug: 'router-nodes',
        title: 'Multi-Branch Router Nodes',
        tag: 'Flow Logic',
        readTime: 2,
        description: 'Route agent execution across up to 20 parallel branches based on configurable rules. Perfect for workflows that need to fan out to multiple teams or channels simultaneously.',
        content: `## Fan Out Your Workflows Across Multiple Paths

Router nodes let you split a single workflow into up to 20 parallel branches, each with its own routing logic. Send different data to different teams, channels, or downstream processes — all from one decision point.

<!-- Visual Asset Brief: Show a Router node with 4-5 outgoing branches, each labelled with a different team or channel name. -->

## What's New

- **Multi-branch routing** — Define up to 20 parallel output branches from a single node, each with its own label and routing condition
- **Rule-based distribution** — Assign conditions to each branch (e.g. region, deal size, team) to control which data flows where
- **Default fallback** — Configure a catch-all branch for data that does not match any explicit rule

## How to Get Started

1. Drag a Router node from the Logic section onto your canvas
2. Add branches and configure the routing condition for each
3. Connect each branch output to its downstream nodes

## The Fine Print

- Maximum of 20 branches per Router node
- All branches execute in parallel — there is no guaranteed ordering between them`,
      },
      {
        slug: 'hubspot-integration',
        title: 'HubSpot CRM Integration',
        tag: 'Integration',
        readTime: 3,
        description: 'Native bi-directional HubSpot CRM integration enabling automatic deal sync, contact enrichment, and pipeline intelligence. Agents can now read and write directly to HubSpot.',
        content: `## Connect Your CRM to Intelligent, Automated Workflows

The HubSpot integration brings your entire CRM into Vee, enabling agents to read deals, contacts, companies, tickets, and more — then write back updates, create records, and trigger actions automatically.

<!-- Visual Asset Brief: Show a HubSpot Data Source node configured to pull deals, with a preview table showing real deal data. -->

## What's New

- **Bi-directional sync** — Read from and write to HubSpot Deals, Contacts, Companies, Tickets, and custom objects
- **Natural-language queries** — Describe what data you need in plain English (e.g. "Find all deals over £50k closing this month") and Vee translates it into the correct HubSpot API call
- **Pipeline intelligence** — Agents can monitor pipeline changes, detect stalled deals, and trigger automated follow-up workflows
- **OAuth connection** — Secure, token-based authentication with automatic refresh — no API keys to manage

## How to Get Started

1. Navigate to Settings → Integrations and click Connect on the HubSpot card
2. Authorise the connection via HubSpot's OAuth flow
3. Drag a HubSpot Data Source node onto any canvas to start querying your CRM data

## The Fine Print

- Requires a HubSpot account with API access (Professional tier or above recommended)
- Rate limits are managed automatically — Vee queues requests to stay within HubSpot's API thresholds`,
      },
      {
        slug: 'stripe-integration',
        title: 'Stripe Revenue Integration',
        tag: 'Integration',
        readTime: 2,
        description: 'Connected Stripe for revenue intelligence, enabling agents to correlate billing events with GTM motions and surface expansion opportunities automatically.',
        content: `## Turn Billing Data into GTM Intelligence

The Stripe integration connects your revenue data to the Vee intelligence graph. Agents can now pull subscription data, invoice history, and payment events to power revenue-aware workflows.

<!-- Visual Asset Brief: Show a Stripe Data Source node with a preview table displaying subscription and MRR data. -->

## What's New

- **Subscription and invoice sync** — Pull active subscriptions, invoices, charges, and customer records from Stripe
- **Revenue context for agents** — Downstream AI nodes can reference billing data when generating insights, enabling revenue-aware analysis
- **Event-driven triggers** — React to Stripe events (e.g. subscription cancelled, payment failed) to kick off retention or recovery workflows

## How to Get Started

1. Navigate to Settings → Integrations and connect your Stripe account
2. Drag a Stripe Data Source node onto any canvas to query billing data
3. Combine with AI Think nodes to generate revenue insights automatically

## The Fine Print

- Read-only integration — Vee does not create charges or modify subscriptions
- Requires Stripe API key with read permissions`,
      },
      {
        slug: 'slack-integration',
        title: 'Slack Messaging Integration',
        tag: 'Integration',
        readTime: 2,
        description: 'Native Slack integration for agent delivery. Send formatted messages, alerts, and reports to any Slack channel or user directly from your agent workflows.',
        content: `## Deliver Agent Outputs Where Your Team Already Works

The Slack integration turns any Slack channel into a delivery endpoint for your agents. Send formatted summaries, alerts, approvals, and reports — automatically, on schedule, or triggered by events.

<!-- Visual Asset Brief: Show a Slack message in a channel containing a formatted agent output with bold headers, bullet points, and an action link. -->

## What's New

- **Channel delivery** — Send agent outputs to any public or private Slack channel your workspace has access to
- **Rich formatting** — Messages support bold text, bullet points, code blocks, and links for scannable, professional outputs
- **Dynamic channel selection** — Choose the destination channel per agent, or let upstream data determine the target dynamically

## How to Get Started

1. Navigate to Settings → Integrations and connect your Slack workspace via OAuth
2. Drag a Slack Delivery node onto your canvas and select the target channel
3. Map the message content from upstream node outputs

## The Fine Print

- Requires Slack workspace admin approval for the initial OAuth connection
- Direct messages to individual users are supported alongside channel posting`,
      },
      {
        slug: 'microsoft-teams-integration',
        title: 'Microsoft Teams Integration',
        tag: 'Integration',
        readTime: 2,
        description: 'Enterprise-ready Microsoft Teams integration for agent delivery. Push alerts, reports, and summaries to Teams channels directly from automated workflows.',
        content: `## Reach Enterprise Teams on the Platform They Use Daily

For organisations running on the Microsoft ecosystem, the Teams integration ensures agent outputs land where teams collaborate. Send formatted messages to any Teams channel from your Vee agent workflows.

<!-- Visual Asset Brief: Show a Teams channel with a Vee agent message containing a formatted summary with headers and bullet points. -->

## What's New

- **Channel posting** — Deliver agent outputs to any Microsoft Teams channel in your organisation
- **Rich card formatting** — Messages render as structured Adaptive Cards with headers, sections, and action buttons
- **Secure OAuth flow** — Connect via Microsoft's enterprise OAuth with automatic token refresh

## How to Get Started

1. Navigate to Settings → Integrations and connect Microsoft Teams
2. Drag a Teams Delivery node onto your canvas and select the target channel
3. Configure the message template and map content from upstream nodes

## The Fine Print

- Requires Microsoft 365 admin consent for the initial app registration
- Posting to private channels requires the Vee bot to be added as a member`,
      },
      {
        slug: 'openai-integration',
        title: 'OpenAI Model Integration',
        tag: 'AI',
        readTime: 2,
        description: 'OpenAI powers the Think nodes in your agent workflows. Use GPT models for text generation, analysis, summarisation, and reasoning within any automated flow.',
        content: `## Add World-Class AI Reasoning to Every Workflow

OpenAI's GPT models are available as Think nodes on the Vee canvas. Use them for text generation, data analysis, summarisation, classification, and any reasoning task your agents require.

<!-- Visual Asset Brief: Show a Think node configured with OpenAI, displaying a system prompt and a preview of generated output. -->

## What's New

- **Think node integration** — Drop an OpenAI Think node onto any canvas to add AI reasoning at any point in your workflow
- **Configurable system prompts** — Define the AI's role, tone, and output format via system prompts tailored to your use case
- **Variable injection** — Reference upstream data using @mentions, so the AI reasons over real context from your connected tools
- **Streaming output** — Results stream in real time during execution for immediate visibility

## How to Get Started

1. Drag a Think node from the AI Models section onto your canvas and select OpenAI
2. Write your system prompt and map upstream variables into the user prompt
3. Connect the output to downstream nodes for delivery, system updates, or further processing

## The Fine Print

- Requires an OpenAI API key configured in Settings → Integrations
- Token usage is metered against your OpenAI account billing`,
      },
      {
        slug: 'claude-anthropic-integration',
        title: 'Claude (Anthropic) Integration',
        tag: 'AI',
        readTime: 2,
        description: 'Anthropic\'s Claude model is available as a Think node for agent workflows. Ideal for nuanced analysis, long-context reasoning, and structured output generation.',
        content: `## Bring Anthropic's Claude into Your Agent Workflows

Claude by Anthropic is available as a Think node provider on the Vee canvas. Known for nuanced reasoning and long-context handling, Claude excels at analysis-heavy workflows where depth matters.

<!-- Visual Asset Brief: Show a Think node configured with Claude, with the model selector dropdown visible and a system prompt filled in. -->

## What's New

- **Claude Think nodes** — Add Claude-powered reasoning to any point in your agent workflow
- **Long-context support** — Claude handles extensive input contexts, making it ideal for document analysis, multi-source synthesis, and detailed report generation
- **Structured outputs** — Configure Claude to return JSON, markdown tables, or formatted text that downstream nodes can parse reliably

## How to Get Started

1. Drag a Think node onto your canvas and select Claude from the model dropdown
2. Configure your system prompt and map upstream data variables
3. Connect the output to delivery or system update nodes

## The Fine Print

- Requires an Anthropic API key configured in Settings → Integrations
- Token usage is billed to your Anthropic account`,
      },
    ],
  },
  'dec-2025': {
    label: 'December 2025',
    entries: [
      {
        slug: 'agent-categories-pipeline-architecture',
        title: 'Agent Pipeline Architecture',
        tag: 'Core Platform',
        readTime: 3,
        description: 'Introducing the Signal → Think → Create → Deliver pipeline architecture. A clear mental model for how agents process data through each stage of execution.',
        content: `## A Clear Mental Model for Intelligent Automation

The agent pipeline architecture gives every workflow a consistent structure: Signal (capture data), Think (analyse with AI), Create (generate outputs), and Deliver (distribute to channels). This four-stage model makes complex automation intuitive.

<!-- Visual Asset Brief: Show an infographic or diagram of the four pipeline stages — Signal, Think, Create, Deliver — with icons and brief descriptions for each. -->

## What's New

- **Four-stage pipeline** — Every agent follows the Signal → Think → Create → Deliver pattern, providing a predictable structure that scales from simple alerts to complex multi-step workflows
- **Stage-based node library** — The canvas node library is organised by pipeline stage, making it intuitive to find the right node for each phase of your workflow
- **Direction tagging** — Agents are categorised by cross-functional direction (e.g. Sales → Product, Product → Marketing) so you can browse by the team alignment they serve

## How to Get Started

1. Open any agent canvas — the node library on the left is already organised by pipeline stage
2. Build your workflow by adding nodes in the natural Signal → Think → Create → Deliver sequence
3. Browse agents in the Discover marketplace filtered by direction to find pre-built templates that match your needs

## The Fine Print

- The pipeline model is a conceptual framework — you are not restricted to a strict linear ordering if your use case requires branching or looping`,
      },
      {
        slug: 'discover-agent-marketplace',
        title: 'Discover Agent Marketplace',
        tag: 'Marketplace',
        readTime: 3,
        description: 'Launched the Discover marketplace with 150+ pre-built agents spanning eight categories. Find, preview, and deploy production-ready agents in a single click.',
        content: `## 150+ Pre-Built Agents, Ready to Deploy

The Discover marketplace is your starting point for agent-powered automation. Browse 150+ professionally designed agents across Market Intelligence, Sales Orchestration, Product Discovery, Engineering Alignment, Asset Generation, Customer Success, Agentic Commerce, and Workspace Orchestration.

<!-- Visual Asset Brief: Show the Discover page with agent cards in a grid, category pills visible at the top, and one card expanded to show the description and "Add to My Agents" button. -->

## What's New

- **Categorised browsing** — Eight categories with sub-filters let you find the right agent in seconds
- **One-click deployment** — Click "Add to My Agents" to copy any marketplace agent into your workspace, fully configured and ready to customise
- **Agent previews** — Each card shows the primary integration, key benefit, and trigger type before you commit
- **Search** — Full-text search across agent names, descriptions, and integration types

## How to Get Started

1. Navigate to the Discover tab in the Workspace sidebar
2. Browse by category or use the search bar to find agents matching your use case
3. Click "Add to My Agents" to deploy, then customise the configuration to suit your workflows

## The Fine Print

- Marketplace agents are templates — you own the copy and can modify it freely
- New agents are added to the marketplace regularly`,
      },
      {
        slug: 'agent-templates',
        title: 'Pre-Built Agent Templates',
        tag: 'Marketplace',
        readTime: 2,
        description: 'Eleven professionally designed agent templates covering the most common GTM workflows. From loss analysis to launch orchestration, get started in seconds.',
        content: `## Start with a Proven Workflow, Then Make It Yours

Agent templates are production-ready workflows designed for the most common GTM use cases. Each template comes pre-configured with the right nodes, connections, and prompts — just connect your integrations and go.

<!-- Visual Asset Brief: Show the template selection panel with 3-4 template cards, each displaying an icon, name, and one-line description. -->

## What's New

- **Eleven templates** — Covering Enablement Engine, Loss Analyst, Intel Scout, Launch Pilot, Expansion Scout, Strategic North Star, Revenue Sentinel, Knowledge Curator, Executive Shield, Incident Commander, and Roadmap Sync
- **Full canvas pre-built** — Each template includes complete node configurations, system prompts, and delivery channel setups
- **One-click creation** — Select a template and Vee creates a new agent with the full canvas ready to edit

## How to Get Started

1. Click "Build an Agent" from the Workspace landing page
2. Choose from the template gallery or start with a blank canvas
3. Connect your integrations and adjust any settings to match your specific needs

## The Fine Print

- Templates are starting points — modify any node, prompt, or connection to suit your workflow
- Additional templates are added with each platform update`,
      },
      {
        slug: 'gemini-integration',
        title: 'Gemini Model Integration',
        tag: 'AI',
        readTime: 2,
        description: 'Google\'s Gemini model joins the Think node roster. Multimodal reasoning capabilities enable agents to process text, structured data, and more within a single workflow.',
        content: `## Multimodal AI Reasoning for Your Agent Workflows

Google's Gemini model is now available as a Think node provider. With strong multimodal capabilities and fast inference, Gemini is ideal for workflows that require quick, context-rich reasoning.

<!-- Visual Asset Brief: Show a Think node with the Gemini model selected, displaying a system prompt and output preview. -->

## What's New

- **Gemini Think nodes** — Add Google's Gemini model to any canvas workflow for AI-powered reasoning, analysis, and generation
- **Fast inference** — Gemini Flash delivers sub-second responses for time-sensitive workflows like alerts and real-time summaries
- **Three model options** — You now have OpenAI, Claude, and Gemini available, enabling you to choose the best model for each specific task

## How to Get Started

1. Drag a Think node onto your canvas and select Gemini from the model dropdown
2. Configure your system prompt and map upstream data
3. Connect to downstream nodes for delivery or further processing

## The Fine Print

- Requires a Google AI API key configured in Settings → Integrations
- Token usage is billed to your Google Cloud account`,
      },
      {
        slug: 'linear-integration',
        title: 'Linear Engineering Sync',
        tag: 'Integration',
        readTime: 3,
        description: 'Native Linear sync brings engineering execution data into Vee. Monitor sprint progress, detect delivery risks, and align product marketing timelines with engineering milestones.',
        content: `## Bridge the Gap Between Engineering and Go-to-Market

The Linear integration syncs your engineering execution data — issues, projects, cycles, and teams — into the Vee intelligence graph. Agents can now query engineering status in natural language and act on it automatically.

<!-- Visual Asset Brief: Show a Linear Data Source node configured to query projects, with the Logic Breakdown panel visible showing parsed conditions. -->

## What's New

- **Full data sync** — Issues, projects, cycles, teams, and initiatives are synced from Linear into Vee's local data store for fast, reliable querying
- **Natural-language queries** — Ask for data in plain English (e.g. "Find all completed projects in the last two weeks") and Vee translates it into the correct database query
- **Live data preview** — See real Linear data directly in the canvas node configuration modal before running the full workflow
- **Automatic sync** — Data refreshes on a configurable schedule, with manual sync available at any time

## How to Get Started

1. Navigate to Settings → Integrations and connect your Linear workspace via OAuth
2. Click "Sync Now" to pull your initial data
3. Drag a Linear Data Source node onto any canvas and describe the data you need

## The Fine Print

- Requires a Linear account with API access
- Initial sync time depends on workspace size — typically completes within a few minutes`,
      },
      {
        slug: 'jira-integration',
        title: 'Jira Integration',
        tag: 'Integration',
        readTime: 2,
        description: 'Connect Jira to your agent workflows for issue tracking, sprint monitoring, and cross-functional alignment between engineering and GTM teams.',
        content: `## Keep GTM Teams in Sync with Engineering Execution

The Jira integration connects your Atlassian issue tracking data to Vee, enabling agents to monitor sprints, track epic progress, and surface delivery risks automatically.

<!-- Visual Asset Brief: Show a Jira Data Source node with issue data visible in a preview table. -->

## What's New

- **Issue and epic sync** — Pull issues, epics, and sprint data from Jira into agent workflows
- **Status monitoring** — Agents can track issue state changes and trigger downstream actions when critical milestones shift
- **Sprint intelligence** — Query sprint progress and velocity data to inform GTM timing decisions

## How to Get Started

1. Navigate to Settings → Integrations and connect your Jira instance
2. Drag a Jira Data Source node onto any canvas to start querying issue data
3. Combine with AI Think nodes to generate sprint summaries or risk assessments

## The Fine Print

- Supports Jira Cloud — Jira Server/Data Centre support is on the roadmap
- Requires Jira account with read API permissions`,
      },
      {
        slug: 'github-integration',
        title: 'GitHub Integration',
        tag: 'Integration',
        readTime: 2,
        description: 'Native GitHub integration for code-aware agent workflows. Pull repository data, issues, and pull request activity into your automated routines.',
        content: `## Make Your Agents Code-Aware

The GitHub integration brings repository data, issues, and pull request activity into the Vee intelligence graph. Build agents that monitor development activity and surface insights for GTM teams.

<!-- Visual Asset Brief: Show a GitHub Data Source node with pull request data in a preview table. -->

## What's New

- **Repository data access** — Pull issues, pull requests, and repository metadata from GitHub
- **Development monitoring** — Agents can track PR merge activity, issue resolution rates, and release tagging
- **Cross-functional context** — Combine GitHub data with CRM or product management data for holistic delivery-to-market visibility

## How to Get Started

1. Navigate to Settings → Integrations and connect your GitHub account
2. Drag a GitHub Data Source node onto any canvas
3. Configure which repositories and data types to query

## The Fine Print

- Supports GitHub.com — GitHub Enterprise Server support is planned for a future release
- Read-only access — Vee does not create or modify GitHub resources`,
      },
      {
        slug: 'azure-devops-integration',
        title: 'Azure DevOps Integration',
        tag: 'Integration',
        readTime: 2,
        description: 'Connect Azure DevOps to power agent workflows with work item tracking, pipeline status, and engineering execution data from the Microsoft ecosystem.',
        content: `## Bring Microsoft Engineering Data into Your Agent Workflows

For teams on the Microsoft stack, the Azure DevOps integration connects work items, pipelines, and project data to the Vee platform. Build agents that bridge engineering execution with go-to-market operations.

<!-- Visual Asset Brief: Show an Azure DevOps Data Source node with work item data visible in a preview table. -->

## What's New

- **Work item sync** — Query work items by state, priority, area path, and assignment from Azure DevOps
- **Pipeline visibility** — Pull build and release pipeline status into agent workflows for deployment-aware automation
- **Microsoft ecosystem alignment** — Pairs naturally with the Teams delivery integration for end-to-end Microsoft-native workflows

## How to Get Started

1. Navigate to Settings → Integrations and connect your Azure DevOps organisation
2. Drag an Azure DevOps Data Source node onto any canvas
3. Configure which project and work item types to query

## The Fine Print

- Requires Azure DevOps Services (cloud) — on-premises TFS is not supported
- Read-only integration for work items and pipeline data`,
      },
      {
        slug: 'delay-wait-nodes',
        title: 'Delay & Wait Nodes',
        tag: 'Flow Logic',
        readTime: 2,
        description: 'Pause agent execution for a configured duration before continuing. Perfect for time-sensitive workflows that need spacing between steps.',
        content: `## Add Intentional Pauses to Your Workflows

Delay nodes let you insert timed pauses into agent execution. Whether you need to space out API calls, wait for external processes, or schedule follow-up actions, delays give you precise timing control.

<!-- Visual Asset Brief: Show a canvas with a Delay node between two other nodes, with the delay duration configuration visible. -->

## What's New

- **Configurable duration** — Set delays from seconds to hours, giving you fine-grained control over execution timing
- **Non-blocking architecture** — Delays do not consume compute resources while waiting — the agent resumes automatically when the timer completes
- **Chained timing** — Combine multiple delay nodes to create complex timing sequences (e.g. send an alert, wait 2 hours, send a follow-up)

## How to Get Started

1. Drag a Delay node from the Logic section onto your canvas
2. Configure the wait duration
3. Connect to downstream nodes that should execute after the pause

## The Fine Print

- Maximum single delay is 24 hours
- For longer intervals, use Schedule triggers on a separate agent instead`,
      },
      {
        slug: 'aggregator-nodes',
        title: 'Aggregator Nodes',
        tag: 'Flow Logic',
        readTime: 2,
        description: 'Merge outputs from multiple upstream branches into a single unified context. Essential for workflows that fan out and need to reconverge.',
        content: `## Bring Multiple Workflow Branches Back Together

Aggregator nodes merge the outputs of multiple upstream branches into a single, unified context. Essential for any workflow that fans out via routers or parallel paths and needs to reconverge before delivery.

<!-- Visual Asset Brief: Show a canvas with three branches feeding into a single Aggregator node, which then connects to a downstream Think node. -->

## What's New

- **Multi-input merging** — Accept outputs from two or more upstream nodes and combine them into a single context object
- **Automatic key resolution** — When multiple inputs share the same field names, the aggregator handles conflicts gracefully with clear precedence rules
- **Downstream availability** — All merged data is available to downstream nodes via standard @mention variable references

## How to Get Started

1. Drag an Aggregator node from the Logic section onto your canvas
2. Connect multiple upstream branches to its input ports
3. Connect its output to any downstream node that needs the combined context

## The Fine Print

- Aggregator waits for all connected upstream branches to complete before firing
- Maximum of 10 input connections per aggregator node`,
      },
      {
        slug: 'data-formatter-nodes',
        title: 'Data Formatter Nodes',
        tag: 'Flow Logic',
        readTime: 2,
        description: 'Transform and reshape data between nodes. Convert formats, extract fields, and prepare data for downstream processing without writing code.',
        content: `## Shape Your Data for Any Downstream Need

Data Formatter nodes let you transform, extract, and reshape data between workflow steps. Convert JSON structures, pick specific fields, or reformat text — all without code.

<!-- Visual Asset Brief: Show a Data Formatter node configuration panel with input/output field mapping visible. -->

## What's New

- **Field extraction** — Pick specific fields from complex upstream objects to create clean, focused payloads for downstream nodes
- **Format conversion** — Transform data between structures (e.g. flatten nested objects, convert arrays to comma-separated lists)
- **Template rendering** — Use template syntax to compose formatted strings from multiple data fields

## How to Get Started

1. Drag a Data Formatter node from the Logic section onto your canvas
2. Configure the transformation rules using the visual field mapper
3. Connect the output to downstream nodes that need the reshaped data

## The Fine Print

- Transformations are deterministic — no AI is involved, ensuring predictable outputs
- Complex nested transformations may require chaining multiple formatter nodes`,
      },
    ],
  },
  'jan-2026': {
    label: 'January 2026',
    entries: [
      {
        slug: 'unified-workspace',
        title: 'Conversational Workspace UX',
        tag: 'Core Platform',
        readTime: 3,
        description: 'A split-screen conversational workspace replaces the legacy dashboard. Chat on the left, canvas on the right — with quick actions for building, discovering, and managing agents.',
        content: `## Your Command Centre for Intelligent Automation

The new workspace brings together conversation and creation in a single split-screen interface. Chat with Vee on the left to describe what you need; build and refine on the canvas to the right.

<!-- Visual Asset Brief: Show the full workspace with the chat panel on the left displaying a conversation, and the canvas on the right showing an agent being built. -->

## What's New

- **Split-screen layout** — Conversational chat panel on the left, dynamic canvas on the right, with a clean landing state showing quick actions
- **Quick actions** — My Agents, Build an Agent, and Discover are accessible from the landing state with a single click
- **Context-aware chat** — The workspace chat understands your current context and can reference agents, integrations, and data already in your workspace
- **Seamless transitions** — Start in chat, switch to canvas, and back again without losing context or progress

## How to Get Started

1. Sign in to Vee — the workspace is now your default landing page
2. Use the quick action buttons to jump into building, browsing, or managing agents
3. Type into the chat panel to describe workflows, ask questions, or request agent modifications

## The Fine Print

- The legacy dashboard has been fully replaced — all functionality has been migrated to the new workspace
- Mobile-responsive design is on the roadmap for a future release`,
      },
      {
        slug: 'workspace-intelligence-intent-routing',
        title: 'Workspace Intelligence',
        tag: 'AI',
        readTime: 2,
        description: 'Intelligent model selection and intent-based routing within the workspace. The system detects your intent and routes queries to the optimal AI model automatically.',
        content: `## The Right AI Model for Every Task, Automatically

Workspace Intelligence detects the intent behind your queries and routes them to the optimal AI model. Analysis tasks go to models with strong reasoning; generation tasks go to models optimised for creative output.

<!-- Visual Asset Brief: Show the workspace chat with a model indicator badge showing which AI model was automatically selected for the current query. -->

## What's New

- **Automatic intent detection** — The system classifies your input as analysis, generation, research, or action and routes accordingly
- **Multi-model orchestration** — Behind the scenes, queries are dispatched to OpenAI, Claude, or Gemini based on the detected intent and task complexity
- **Transparent routing** — A subtle indicator shows which model is handling your current query, so you always know what is powering the response

## How to Get Started

1. Simply type into the workspace chat — intent routing happens automatically
2. No configuration required — the system learns from your usage patterns over time
3. You can override the model selection manually if you prefer a specific provider for a given task

## The Fine Print

- Intent routing uses a lightweight classification model that adds minimal latency
- Manual model override is always available via the model selector dropdown`,
      },
      {
        slug: 'productboard-integration',
        title: 'Productboard Integration',
        tag: 'Integration',
        readTime: 2,
        description: 'Native Productboard sync enables bi-directional feature and insight synchronisation. Push customer feedback from Vee agents into Productboard while release plans flow back to inform GTM timing.',
        content: `## Align Product Strategy with Market Execution

The Productboard integration connects your product management data to the Vee intelligence graph. Features, insights, objectives, and notes sync bi-directionally, enabling agents that bridge product strategy and GTM execution.

<!-- Visual Asset Brief: Show a Productboard Data Source node with feature data visible in a preview table. -->

## What's New

- **Feature and insight sync** — Pull features, notes, objectives, and insights from Productboard into agent workflows
- **Feedback loop automation** — Push customer feedback signals from Vee agents directly into Productboard for product prioritisation
- **Release timing alignment** — Use release plan data from Productboard to trigger GTM preparation workflows automatically

## How to Get Started

1. Navigate to Settings → Integrations and connect your Productboard account
2. Drag a Productboard Data Source node onto any canvas
3. Configure which object types (Features, Notes, Objectives, Insights) to query

## The Fine Print

- Requires Productboard with API access enabled
- Write-back operations require appropriate Productboard user permissions`,
      },
      {
        slug: 'prodpad-integration',
        title: 'ProdPad Integration',
        tag: 'Integration',
        readTime: 2,
        description: 'Connected ProdPad for product management workflows. Roadmap items, ideas, and feedback sync natively into the Vee context graph.',
        content: `## Connect Product Discovery to Go-to-Market Execution

The ProdPad integration syncs ideas, roadmap items, and feedback into Vee, enabling agents that turn product decisions into GTM actions automatically.

<!-- Visual Asset Brief: Show a ProdPad Data Source node with ideas data in a preview table. -->

## What's New

- **Ideas and roadmap sync** — Pull ideas, roadmap items, and personas from ProdPad into agent workflows
- **Status-aware triggers** — React to idea status changes (e.g. moved to "Developing") to trigger downstream GTM preparation
- **Cross-tool alignment** — Combine ProdPad data with CRM and engineering data for holistic product-to-market visibility

## How to Get Started

1. Navigate to Settings → Integrations and connect your ProdPad account
2. Drag a ProdPad Data Source node onto any canvas
3. Query ideas, roadmap items, or personas as needed

## The Fine Print

- Requires ProdPad API key with read access
- Write-back to ProdPad is planned for a future release`,
      },
      {
        slug: 'notion-native-sync',
        title: 'Notion Native Sync',
        tag: 'Integration',
        readTime: 2,
        description: 'Deep Notion integration allowing agents to read from and write to Notion databases and pages. Publish battlecards, briefs, and reports directly to your team wiki.',
        content: `## Turn Your Team Wiki into an Automated Knowledge Base

The Notion integration gives agents full read and write access to your Notion workspace. Pull context from databases and pages, then publish AI-generated outputs directly back to Notion.

<!-- Visual Asset Brief: Show a Notion page created by an agent, containing a formatted brief with headings, bullet points, and a "Generated by Vee" footer. -->

## What's New

- **Database and page access** — Read from Notion databases and pages to provide rich context for agent workflows
- **Automated publishing** — Agents can create new Notion pages with formatted content, including headings, bullet points, and structured data
- **Variable resolution** — Page content is dynamically composed from upstream node outputs using Vee's variable system

## How to Get Started

1. Navigate to Settings → Integrations and connect your Notion workspace
2. Use a Notion Data Source node to read data, or a Notion System Update node to write pages
3. Map upstream variables into the page template for dynamic content

## The Fine Print

- Requires Notion integration to be approved by your workspace admin
- Page creation is limited to the databases and pages shared with the Vee integration`,
      },
      {
        slug: 'google-workspace-integration',
        title: 'Google Workspace Integration',
        tag: 'Integration',
        readTime: 2,
        description: 'Connect Google Workspace to pull data from Gmail, Google Docs, Sheets, and Drive into your agent workflows for comprehensive context enrichment.',
        content: `## Bring Google Workspace Context into Your Agents

The Google Workspace integration connects Gmail, Docs, Sheets, and Drive to the Vee platform. Agents can pull context from your Google ecosystem to enrich analysis and automate document-driven workflows.

<!-- Visual Asset Brief: Show a Google Workspace Data Source node with document titles visible in a preview list. -->

## What's New

- **Multi-service access** — Connect Gmail, Google Docs, Google Sheets, and Google Drive as data sources for agent workflows
- **Document context** — Pull content from Docs and Sheets to provide rich context for AI reasoning nodes
- **Calendar integration** — Access Google Calendar events for scheduling-aware agent workflows

## How to Get Started

1. Navigate to Settings → Integrations and connect your Google Workspace account via OAuth
2. Drag a Google Workspace Data Source node onto any canvas
3. Select which Google service and data type to query

## The Fine Print

- Requires Google Workspace account with appropriate API scopes
- Read-only access — document creation via Google Workspace is on the roadmap`,
      },
      {
        slug: 'outlook-integration',
        title: 'Outlook Integration',
        tag: 'Integration',
        readTime: 2,
        description: 'Microsoft Outlook integration for email and calendar context. Pull meeting schedules and email data into agent workflows within the Microsoft ecosystem.',
        content: `## Connect Outlook Email and Calendar to Your Agents

The Outlook integration brings Microsoft email and calendar data into Vee, enabling agents that are scheduling-aware and can reference email context for richer analysis.

<!-- Visual Asset Brief: Show an Outlook Data Source node with calendar events in a preview table. -->

## What's New

- **Calendar access** — Pull upcoming meetings, attendees, and scheduling data from Outlook Calendar
- **Email context** — Reference email metadata and content within agent workflows for context-enriched processing
- **Microsoft ecosystem** — Pairs with Teams delivery and Azure DevOps for end-to-end Microsoft-native automation

## How to Get Started

1. Navigate to Settings → Integrations and connect your Microsoft account
2. Drag an Outlook Data Source node onto any canvas
3. Configure whether to access Calendar, Email, or both

## The Fine Print

- Requires Microsoft 365 account with appropriate API permissions
- Email content access requires explicit user consent via OAuth`,
      },
      {
        slug: 'gamma-integration',
        title: 'Gamma Presentations',
        tag: 'Integration',
        readTime: 2,
        description: 'Generate AI-powered presentations directly from agent workflows. Gamma turns your agent outputs into polished slide decks and documents automatically.',
        content: `## Turn Agent Outputs into Polished Presentations

The Gamma integration enables agents to generate professional presentations and documents automatically. Feed AI-generated content into Gamma and receive beautifully designed slides without manual effort.

<!-- Visual Asset Brief: Show an Asset node configured for Gamma with a preview of a generated slide deck. -->

## What's New

- **Automated deck generation** — Agents can create Gamma presentations from structured content, complete with layouts and styling
- **Canvas asset node** — Drag a Gamma Asset node onto your canvas to add presentation generation to any workflow
- **Dynamic content** — Slide content is composed from upstream node outputs, so each generated deck reflects real, current data

## How to Get Started

1. Navigate to Settings → Integrations and connect your Gamma account
2. Drag a Gamma Asset node onto your canvas
3. Map upstream content to the presentation template and connect to a delivery node

## The Fine Print

- Requires a Gamma account with API access
- Complex custom layouts may require manual refinement in Gamma after generation`,
      },
      {
        slug: 'synthesia-integration',
        title: 'Synthesia Video Integration',
        tag: 'Media Synthesis',
        readTime: 2,
        description: 'Enterprise AI video production at scale. Agents can generate professional talking-head videos using Synthesia avatars for enablement, onboarding, and internal communications.',
        content: `## Produce Professional Videos at Enterprise Scale

The Synthesia integration brings AI-powered video production into your agent workflows. Generate talking-head videos with professional avatars for enablement, training, and communications — without a camera or studio.

<!-- Visual Asset Brief: Show a Synthesia Asset node configuration with avatar selection and script input visible. -->

## What's New

- **AI avatar videos** — Generate professional talking-head videos using Synthesia's library of AI avatars
- **Script from agents** — Feed AI-generated scripts from upstream Think nodes directly into Synthesia for automated video production
- **Multi-language support** — Synthesia supports 120+ languages, enabling localised content at scale

## How to Get Started

1. Navigate to Settings → Integrations and connect your Synthesia account
2. Drag a Synthesia Asset node onto your canvas
3. Map the script content from upstream nodes and select your avatar

## The Fine Print

- Requires a Synthesia Enterprise account
- Video rendering is asynchronous — delivery may take several minutes depending on video length`,
      },
      {
        slug: 'personas',
        title: 'Buyer Personas',
        tag: 'GTM Intelligence',
        readTime: 2,
        description: 'Define and manage buyer personas within Vee. Ground your agent workflows in audience-specific context for more targeted outputs.',
        content: `## Ground Every Workflow in Audience-Specific Context

Buyer Personas let you define your target audiences directly within Vee. Agents can reference persona data — pain points, goals, communication preferences — to produce more targeted, relevant outputs.

<!-- Visual Asset Brief: Show the Personas management page with 3-4 persona cards displaying names, roles, and key attributes. -->

## What's New

- **Persona profiles** — Create detailed buyer persona profiles with demographics, pain points, goals, and preferred communication channels
- **Agent context** — Personas are available as context variables within any agent workflow, so AI nodes can tailor outputs to specific audiences
- **Centralised management** — All personas are managed in a single location and referenced across the entire platform

## How to Get Started

1. Navigate to the Personas section from the main sidebar
2. Create your first persona with role, pain points, goals, and relevant attributes
3. Reference personas in agent Think node prompts using the @persona variable

## The Fine Print

- No limit on the number of personas you can create
- Persona data is available to all agents within the same workspace`,
      },
      {
        slug: 'positioning-canvas',
        title: 'Positioning Canvas',
        tag: 'GTM Intelligence',
        readTime: 2,
        description: 'A strategic positioning framework built into Vee. Define your market position, value propositions, and competitive differentiation in a structured, reusable format.',
        content: `## Define Your Market Position with a Structured Framework

The Positioning Canvas provides a strategic framework for capturing your market position, value propositions, and competitive differentiation. This structured context feeds directly into agent workflows for consistent, on-strategy outputs.

<!-- Visual Asset Brief: Show the Positioning Canvas interface with sections for target market, value proposition, competitive differentiation, and proof points filled in. -->

## What's New

- **Structured positioning framework** — Capture target market, value proposition, competitive differentiation, and proof points in a standardised format
- **Agent context feed** — Positioning data is automatically available to AI nodes, ensuring generated content stays on-strategy
- **Version history** — Track how your positioning evolves over time with built-in versioning

## How to Get Started

1. Navigate to the Positioning Canvas from the main sidebar
2. Complete each section of the framework with your current market positioning
3. Agent workflows will automatically reference this positioning when generating content

## The Fine Print

- One active positioning canvas per product
- Historical versions are retained for reference but cannot be restored automatically`,
      },
    ],
  },
  'feb-2026': {
    label: 'February 2026',
    entries: [
      {
        slug: 'human-in-the-loop-gatekeeper-nodes',
        title: 'Human in the Loop',
        tag: 'Enterprise',
        readTime: 3,
        description: 'Gatekeeper nodes pause agent execution for human review and approval. The HITL dashboard provides a unified queue for pending approvals, completed reviews, and full audit trails.',
        content: `## Enterprise Governance for Autonomous Workflows

Gatekeeper nodes introduce human checkpoints into automated agent flows. When an agent reaches a gatekeeper, execution pauses until a designated reviewer approves, rejects, or modifies the output — giving you full control over what goes out the door.

<!-- Visual Asset Brief: Show the Human-in-the-Loop dashboard with a pending approval card expanded, showing the agent output and Approve/Reject buttons. -->

## What's New

- **Approval gates** — Insert gatekeeper nodes at any point in a workflow to pause execution for human review
- **HITL dashboard** — A dedicated dashboard shows all pending approvals, completed reviews, and rejected items in a unified queue
- **Audit trail** — Every approval, rejection, and modification is logged with timestamps and reviewer identity for compliance
- **Configurable reviewers** — Assign specific team members or roles as reviewers for each gatekeeper node

## How to Get Started

1. Drag a Gatekeeper node from the Logic section onto your canvas at the point where human review is needed
2. Configure the reviewer assignment (specific user or team)
3. Navigate to the Gatekeeper dashboard from the sidebar to review pending items

## The Fine Print

- Pending approvals do not expire automatically — they remain in the queue until acted upon
- Maximum of 5 gatekeeper nodes per workflow to prevent excessive approval bottlenecks`,
      },
      {
        slug: 'gatekeeper-notifications',
        title: 'Gatekeeper Notifications',
        tag: 'Automation',
        readTime: 2,
        description: 'Proactive Slack and Teams notifications when agent flows reach approval steps. No more manually checking the HITL dashboard for pending reviews.',
        content: `## Never Miss a Pending Approval Again

When an agent flow hits a gatekeeper approval step, Vee now automatically sends notifications to Slack or Microsoft Teams — alerting the right people immediately so reviews happen faster.

<!-- Visual Asset Brief: Show a Slack notification from Vee containing a gatekeeper approval request with the agent name, output preview, and a link to the HITL dashboard. -->

## What's New

- **Automatic notifications** — Slack or Teams messages are dispatched the moment a gatekeeper node is triggered
- **Rich context** — Notifications include the agent name, a preview of the pending output, and a direct link to the approval dashboard
- **Channel configuration** — Route notifications to specific channels or direct messages based on the gatekeeper's reviewer assignment

## How to Get Started

1. Ensure Slack or Teams is connected in Settings → Integrations
2. Configure notification preferences on each Gatekeeper node
3. Reviewers receive instant alerts when items await their approval

## The Fine Print

- Requires Slack or Teams integration to be active
- Notification delivery follows the same channel permissions as standard delivery nodes`,
      },
      {
        slug: 'stripe-revenue-intelligence',
        title: 'Stripe Revenue Intelligence',
        tag: 'Intelligence',
        readTime: 2,
        description: 'Expanded Stripe integration with deep revenue analytics. Agents can correlate MRR changes, churn signals, and expansion revenue with specific GTM motions.',
        content: `## Correlate Revenue Movements with GTM Actions

Stripe Revenue Intelligence goes beyond basic billing data, enabling agents to analyse MRR trends, detect churn signals, and correlate revenue movements with specific campaigns and sales activities.

<!-- Visual Asset Brief: Show a Think node output containing a revenue analysis with MRR trend data, churn risk indicators, and recommended actions. -->

## What's New

- **MRR analysis** — Agents can calculate and track monthly recurring revenue trends over time
- **Churn signal detection** — Identify at-risk subscriptions based on usage patterns, payment failures, and downgrade signals
- **Revenue attribution** — Correlate expansion revenue and upgrades with specific GTM motions and campaigns
- **Automated alerting** — Trigger workflows when revenue thresholds are breached or churn risk exceeds defined levels

## How to Get Started

1. Ensure your Stripe integration is connected in Settings → Integrations
2. Drag a Stripe Data Source node onto your canvas and select revenue-focused queries
3. Combine with AI Think nodes to generate automated revenue analysis and recommendations

## The Fine Print

- Revenue calculations are based on Stripe subscription data — external revenue sources are not included
- Historical data depth depends on your Stripe account's data retention settings`,
      },
      {
        slug: 'zoominfo-apollo-integrations',
        title: 'ZoomInfo & Apollo Integrations',
        tag: 'Sales Intelligence',
        readTime: 2,
        description: 'Sales intelligence integrations enabling automated lead enrichment, contact discovery, and account scoring. Layer firmographic and technographic data into outbound sequences.',
        content: `## Accelerate Outbound with AI-Enriched Leads

ZoomInfo and Apollo integrations bring enterprise-grade sales intelligence directly into your agent workflows. Enrich leads, discover contacts, and score accounts automatically — powering smarter outbound at scale.

<!-- Visual Asset Brief: Show a ZoomInfo Data Source node with enriched contact data visible in a preview table. -->

## What's New

- **Lead enrichment** — Automatically enrich contacts and companies with firmographic, technographic, and intent data from ZoomInfo
- **Contact discovery** — Use Apollo's prospecting database to discover new contacts matching your ideal customer profile
- **Account scoring** — Layer enrichment data into AI-powered scoring models within your agent workflows
- **Outbound personalisation** — Feed enriched data into Think nodes to generate hyper-personalised outreach copy

## How to Get Started

1. Navigate to Settings → Integrations and connect your ZoomInfo and/or Apollo accounts
2. Drag the corresponding Data Source node onto any canvas
3. Use enrichment data as context for downstream AI nodes and delivery channels

## The Fine Print

- Requires active ZoomInfo or Apollo subscriptions with API access
- Enrichment credit usage is metered against your ZoomInfo/Apollo account limits`,
      },
      {
        slug: 'pipedrive-integration',
        title: 'Pipedrive CRM Integration',
        tag: 'Integration',
        readTime: 2,
        description: 'Native Pipedrive CRM integration for sales-focused agent workflows. Sync deals, contacts, and activities bi-directionally with your Pipedrive pipeline.',
        content: `## Connect Your Sales Pipeline to Intelligent Automation

The Pipedrive integration brings your sales CRM data into Vee, enabling agents to read deals, contacts, organisations, and activities — then write back updates and trigger actions automatically.

<!-- Visual Asset Brief: Show a Pipedrive Data Source node with deal data visible in a preview table. -->

## What's New

- **Bi-directional sync** — Read from and write to Pipedrive Deals, Contacts, Organisations, and Activities
- **Pipeline monitoring** — Agents can track deal stage changes and trigger automated follow-up workflows
- **OAuth connection** — Secure, token-based authentication with automatic refresh

## How to Get Started

1. Navigate to Settings → Integrations and connect your Pipedrive account via OAuth
2. Drag a Pipedrive Data Source node onto any canvas to start querying pipeline data
3. Use System Update nodes to write changes back to Pipedrive

## The Fine Print

- Requires a Pipedrive account with API access
- Custom fields are supported for both read and write operations`,
      },
      {
        slug: 'zendesk-integration',
        title: 'Zendesk Support Integration',
        tag: 'Integration',
        readTime: 2,
        description: 'Connect Zendesk to your agent workflows for support ticket intelligence. Monitor ticket trends, automate responses, and surface escalation risks.',
        content: `## Turn Support Data into Actionable Intelligence

The Zendesk integration connects your support ticket data to Vee, enabling agents to monitor ticket volume, detect trending issues, and trigger automated escalation workflows.

<!-- Visual Asset Brief: Show a Zendesk Data Source node with ticket data in a preview table. -->

## What's New

- **Ticket data access** — Pull tickets, comments, and satisfaction scores from Zendesk into agent workflows
- **Trend detection** — Agents can analyse ticket patterns to surface emerging product issues before they become crises
- **Escalation automation** — Trigger workflows when tickets match severity or SLA-breach criteria

## How to Get Started

1. Navigate to Settings → Integrations and connect your Zendesk account
2. Drag a Zendesk Data Source node onto any canvas
3. Combine with AI Think nodes for automated ticket analysis and recommendations

## The Fine Print

- Requires Zendesk account with API access enabled
- Read-only integration — ticket creation and updates are planned for a future release`,
      },
      {
        slug: 'intercom-integration',
        title: 'Intercom Messaging Integration',
        tag: 'Integration',
        readTime: 2,
        description: 'Native Intercom integration for customer messaging intelligence. Pull conversation data and user attributes into agent workflows for support and success automation.',
        content: `## Automate Customer Success with Conversation Intelligence

The Intercom integration brings customer conversation data and user attributes into the Vee platform, enabling agents that monitor engagement, detect churn signals, and trigger proactive outreach.

<!-- Visual Asset Brief: Show an Intercom Data Source node with conversation data in a preview table. -->

## What's New

- **Conversation access** — Pull customer conversations, tags, and user attributes from Intercom
- **Engagement monitoring** — Agents can track conversation volume, response times, and satisfaction signals
- **Proactive workflows** — Trigger automated outreach when engagement drops or specific conversation patterns emerge

## How to Get Started

1. Navigate to Settings → Integrations and connect your Intercom account
2. Drag an Intercom Data Source node onto any canvas
3. Use conversation data as context for AI-powered customer success workflows

## The Fine Print

- Requires Intercom account with API access
- Read-only integration — message sending via Intercom is planned for a future release`,
      },
      {
        slug: 'sendgrid-integration',
        title: 'SendGrid Email Delivery',
        tag: 'Integration',
        readTime: 2,
        description: 'Transactional email delivery powered by SendGrid. Agents can send templated emails with dynamic content, variable mapping, and delivery tracking.',
        content: `## Send Intelligent Emails Directly from Agent Workflows

The SendGrid integration enables agents to deliver transactional emails with professionally designed templates, dynamic content, and full delivery tracking — all configured within the canvas.

<!-- Visual Asset Brief: Show an Email Delivery node configured with a SendGrid template, variable mapping panel visible, and a preview of the rendered email. -->

## What's New

- **Template-based delivery** — Select from your SendGrid email templates and map dynamic variables from upstream node outputs
- **Variable injection** — Personalise every email with recipient-specific data pulled from CRM, enrichment, or AI-generated content
- **Delivery tracking** — Monitor send status, opens, and bounces through the SendGrid dashboard
- **Multi-recipient support** — Send to individual recipients or lists based on upstream data

## How to Get Started

1. Navigate to Settings → Integrations and connect your SendGrid account with an API key
2. Drag an Email Delivery node onto your canvas and select a SendGrid template
3. Map dynamic variables and configure the recipient list

## The Fine Print

- Requires a SendGrid account with verified sender domain
- Email templates must be created in SendGrid before they can be used in Vee`,
      },
      {
        slug: 'magic-import',
        title: 'Magic Import',
        tag: 'Core Platform',
        readTime: 2,
        description: 'One-click data onboarding for new workspaces. Import your product context, competitive landscape, and team structure to get agents producing relevant outputs immediately.',
        content: `## Get Up and Running in Minutes, Not Hours

Magic Import accelerates workspace setup by pulling your product context, competitive landscape, and team structure from connected integrations. Agents start producing relevant, contextual outputs from day one.

<!-- Visual Asset Brief: Show the Magic Import wizard with progress indicators for each import stage (Product Context, Competitors, Team Structure). -->

## What's New

- **Guided import wizard** — Step-by-step onboarding flow that imports your foundational data from connected tools
- **Product context sync** — Pull product information, positioning, and feature data from your existing tools
- **Competitive landscape** — Automatically discover and import competitor data to seed your intelligence graph
- **Instant value** — Agents begin working with accurate, current context immediately after import

## How to Get Started

1. Navigate to Settings → Magic Import from the sidebar
2. Follow the guided wizard to connect your data sources
3. Review the imported data and make any adjustments before confirming

## The Fine Print

- Import quality depends on the completeness of data in your source tools
- You can re-run Magic Import at any time to refresh your workspace context`,
      },
      {
        slug: 'billing-plans',
        title: 'Billing & Plans',
        tag: 'Platform',
        readTime: 2,
        description: 'Subscription management with transparent pricing tiers. View your current plan, manage billing details, and upgrade or adjust your subscription as your team grows.',
        content: `## Transparent Pricing That Scales with Your Team

The Billing & Plans page gives you full visibility into your subscription, usage, and payment details. Upgrade, downgrade, or manage your billing information — all in one place.

<!-- Visual Asset Brief: Show the Billing page with the current plan highlighted, usage metrics, and an upgrade CTA. -->

## What's New

- **Plan overview** — See your current tier, included features, and usage metrics at a glance
- **Self-service management** — Upgrade, downgrade, or modify your subscription without contacting support
- **Payment history** — View invoices, payment dates, and billing details in a structured timeline
- **Team seat management** — Add or remove seats as your team grows

## How to Get Started

1. Navigate to Settings → Billing from the sidebar
2. Review your current plan and usage
3. Click Upgrade or Manage to make changes to your subscription

## The Fine Print

- Plan changes take effect at the start of the next billing cycle
- Downgrades may result in reduced feature access — review the plan comparison before confirming`,
      },
      {
        slug: 'content-library',
        title: 'Content Library',
        tag: 'Enablement',
        readTime: 2,
        description: 'A centralised content asset management system. Store, organise, and surface sales collateral, battlecards, and enablement materials for your entire team.',
        content: `## One Place for All Your Sales and Marketing Content

The Content Library provides a centralised repository for sales collateral, battlecards, one-pagers, and enablement materials. Upload, tag, and organise assets so your team can find the right content at the right time.

<!-- Visual Asset Brief: Show the Content Library grid view with several content cards displaying thumbnails, titles, and category tags. -->

## What's New

- **Centralised storage** — Upload and organise PDFs, presentations, documents, and media in one searchable location
- **Tagging and categorisation** — Tag content by type, audience, product, and use case for fast filtering
- **Team access** — All workspace members can browse and access the library, ensuring consistent collateral usage
- **Agent integration** — Content library assets can be referenced by agents for context when generating new materials

## How to Get Started

1. Navigate to the Content Library from the Enablement section in the sidebar
2. Upload your existing content assets and apply relevant tags
3. Share the library with your team for immediate access

## The Fine Print

- Individual file uploads are limited to 100 MB
- Content versioning is planned for a future release`,
      },
    ],
  },
  'mar-2026': {
    label: 'March 2026',
    entries: [
      {
        slug: 'heygen-video-integration',
        title: 'HeyGen Video Integration',
        tag: 'Media Synthesis',
        readTime: 3,
        description: 'Native HeyGen integration enabling AI-generated video content at scale. Produce personalised video messages, product demos, and enablement content using AI avatars — directly from the canvas.',
        content: `## Create Personalised Videos at Scale with AI Avatars

The HeyGen integration enables agents to generate professional AI avatar videos on demand. From personalised sales outreach to training content and product demos — produce video at a pace that was previously impossible.

<!-- Visual Asset Brief: Show a HeyGen Asset node on the canvas with avatar selection and a script input, alongside a thumbnail preview of a generated video. -->

## What's New

- **AI avatar videos** — Generate talking-head videos using HeyGen's extensive library of realistic AI avatars
- **Script from agents** — Feed AI-generated scripts from upstream Think nodes directly into HeyGen for fully automated video production
- **Personalisation at scale** — Loop through a list of recipients and generate a unique, personalised video for each
- **Multi-language support** — Generate videos in dozens of languages with natural-sounding voiceovers

## How to Get Started

1. Navigate to Settings → Integrations and connect your HeyGen account with an API key
2. Drag a HeyGen Asset node onto your canvas and configure the avatar and voice settings
3. Map the script content from upstream nodes and connect to a delivery channel

## The Fine Print

- Requires a HeyGen account with API access and available video credits
- Video rendering is asynchronous — generation typically takes 2-5 minutes per video`,
      },
      {
        slug: 'clay-table-sync',
        title: 'Clay Table Sync',
        tag: 'Integration',
        readTime: 2,
        description: 'Connected Clay for advanced data enrichment workflows. Push and pull data from Clay tables, enabling sophisticated account scoring, lead qualification, and outbound personalisation.',
        content: `## Power Sophisticated Enrichment Pipelines

The Clay integration connects your enrichment tables to the Vee platform. Push leads into Clay for enrichment, then pull the enriched data back into agent workflows for scoring, qualification, and personalised outreach.

<!-- Visual Asset Brief: Show a Clay Data Source node with enriched company data visible in a preview table. -->

## What's New

- **Bi-directional sync** — Read enriched data from Clay tables and push new records for enrichment
- **Account scoring** — Use Clay's waterfall enrichment data as input for AI-powered scoring models within agent workflows
- **Outbound personalisation** — Feed Clay's rich firmographic and technographic data into Think nodes for hyper-relevant messaging

## How to Get Started

1. Navigate to Settings → Integrations and connect your Clay account
2. Drag a Clay Data Source node onto any canvas to pull enriched data
3. Use System Update nodes to push new records into Clay for enrichment

## The Fine Print

- Requires a Clay account with API access
- Enrichment credit usage is metered against your Clay account limits`,
      },
      {
        slug: 'star-registry',
        title: 'STAR Registry',
        tag: 'Core Platform',
        readTime: 3,
        description: 'The STAR (Strategic Team Alignment Routine) Registry is the configuration and management layer for all agent workflows. Define triggers, context scope, action chains, and execution schedules.',
        content: `## Your Central Command for Agent Lifecycle Management

The STAR Registry is where you manage every agent in your workspace. View execution history, configure triggers, monitor active/inactive status, and organise agents by direction — all from a single, unified interface.

<!-- Visual Asset Brief: Show the STAR Registry page with agent cards in a grid, each displaying status, direction badge, trigger type, and last execution timestamp. -->

## What's New

- **Agent registry** — A dedicated page listing all agents with status indicators (active/inactive), execution history, and configuration details
- **Direction tagging** — Agents are tagged by cross-functional direction (e.g. Sales → Product, Product → Marketing) for easy filtering
- **Execution metrics** — View total execution count, last run timestamp, and success/failure rates per agent
- **Bulk operations** — Activate, deactivate, or delete multiple agents in batch

## How to Get Started

1. Navigate to the STAR Registry from the Agents section in the sidebar
2. Browse your agents by status, direction, or search by name
3. Click any agent card to view its canvas, execution history, and configuration details

## The Fine Print

- Agents must be saved with a valid canvas before they appear in the registry
- Deleted agents cannot be recovered — use deactivation for temporary suspension`,
      },
      {
        slug: 'node-cloning',
        title: 'Node Cloning & Copy-Paste',
        tag: 'Canvas',
        readTime: 2,
        description: 'Clone any canvas node via a hover button or keyboard shortcuts. Pasted nodes appear at the centre of your current viewport, always visible and ready to configure.',
        content: `## Build Faster with One-Click Node Duplication

Clone any node on the canvas with a single click or keyboard shortcut. Duplicated nodes inherit all configuration, so you can iterate rapidly without re-entering settings from scratch.

<!-- Visual Asset Brief: Show a canvas with a node being cloned — the original and the clone side by side, with the clone highlighted to show it just appeared. -->

## What's New

- **Hover clone button** — A clone icon appears on hover over any node for instant one-click duplication
- **Keyboard shortcuts** — Use Ctrl+C / Ctrl+V (Cmd on Mac) to copy and paste nodes with full configuration
- **Viewport-centred pasting** — Pasted nodes appear at the centre of your current viewport, not the canvas origin, so they are always visible
- **Full config inheritance** — Cloned nodes retain all settings, prompts, and field mappings from the original

## How to Get Started

1. Hover over any node on the canvas and click the clone icon, or select a node and press Ctrl+C
2. Press Ctrl+V to paste — the clone appears at your current viewport centre
3. Adjust the cloned node's settings as needed

## The Fine Print

- Connections (edges) are not cloned — you will need to re-draw connections for the duplicated node
- Cloning across different canvases is not supported in this release`,
      },
      {
        slug: 'loop-node-iteration',
        title: 'Loop Node Iteration',
        tag: 'Core Platform',
        readTime: 2,
        description: 'Loop nodes actively iterate over upstream data arrays, executing AI reasoning per item with configurable error tolerance. Process up to 25 items with consolidated reporting.',
        content: `## Process Lists Automatically, Item by Item

Loop nodes iterate over data arrays from upstream nodes — executing the loop body (typically an AI Think node) for each item. Perfect for batch processing CRM records, enrichment lists, or any repeating task.

<!-- Visual Asset Brief: Show a canvas with a Loop node connected to a Think node inside the loop body, with a progress indicator showing "Processing 15/25 items". -->

## What's New

- **Active iteration** — Loop nodes automatically iterate over upstream data arrays (e.g. a list of HubSpot deals) and execute the loop body per item
- **Configurable error tolerance** — Define how many item failures are acceptable before the loop halts, enabling resilient batch processing
- **Consolidated output** — All loop results are collected into a single array output for downstream consumption
- **Progress tracking** — Execution logs show per-item progress and any errors encountered

## How to Get Started

1. Drag a Loop node from the Logic section onto your canvas
2. Connect the data source that provides the array upstream
3. Place the nodes you want to execute per item inside the loop body

## The Fine Print

- Maximum of 25 iterations per loop execution
- Nested loops (loops within loops) are not supported in this release`,
      },
      {
        slug: 'notion-writeback',
        title: 'Notion Writeback Nodes',
        tag: 'Integration',
        readTime: 2,
        description: 'System Update nodes now support Notion as a write-back target. Create Notion pages with resolved variables and reference the generated page URL in downstream nodes.',
        content: `## Publish Agent Outputs Directly to Your Team Wiki

Notion Writeback nodes enable agents to create fully formatted Notion pages as part of their workflow. Downstream nodes can reference the generated page URL, enabling end-to-end documentation automation.

<!-- Visual Asset Brief: Show a System Update node configured for Notion with a page template and variable mapping visible. -->

## What's New

- **Automated page creation** — System Update nodes create Notion pages with content composed from upstream variables
- **Rich formatting** — Generated pages include headings, bullet points, and structured sections
- **URL reference** — The created page URL is available as an output variable for downstream nodes (e.g. include the link in a Slack message)
- **Database targeting** — Specify which Notion database the page should be created in

## How to Get Started

1. Ensure your Notion integration is connected
2. Drag a Notion System Update node onto your canvas
3. Configure the page template, map variables, and select the target database

## The Fine Print

- Requires Notion integration with write access to the target database
- Page creation is limited to databases shared with the Vee integration connection`,
      },
      {
        slug: 'enablement-hub',
        title: 'Enablement Hub',
        tag: 'Sales Enablement',
        readTime: 3,
        description: 'A dedicated Enablement section with Content Library, AI Packs, Buyer Rooms, and Insights. Everything your sales team needs to stay informed and effective.',
        content: `## Everything Your Sales Team Needs in One Place

The Enablement Hub brings together content management, AI-generated collateral, personalised deal rooms, and performance insights — giving sales teams a single destination for everything they need to close deals.

<!-- Visual Asset Brief: Show the Enablement Hub landing page with cards for Content Library, AI Packs, Buyer Rooms, and Insights. -->

## What's New

- **Unified hub** — A single destination with four modules: Content Library, AI Packs, Buyer Rooms, and Enablement Insights
- **Content Library** — Centralised asset management for all sales collateral, battlecards, and enablement materials
- **AI Packs** — Pre-built AI-generated content bundles covering common sales scenarios
- **Buyer Rooms** — Personalised deal rooms with mutual action plans and engagement tracking
- **Enablement Insights** — Performance analytics showing content usage, engagement, and impact metrics

## How to Get Started

1. Navigate to the Enablement Hub from the main sidebar
2. Explore each module to upload content, create buyer rooms, or review insights
3. Share the hub link with your sales team for immediate access

## The Fine Print

- Buyer Rooms require HubSpot integration for attribution write-back
- Enablement Insights populate as your team actively uses the platform`,
      },
      {
        slug: 'ai-packs',
        title: 'AI Packs',
        tag: 'Sales Enablement',
        readTime: 2,
        description: 'Pre-built AI content bundles for common sales scenarios. Generate battlecards, objection handlers, and competitive positioning with a single click.',
        content: `## Pre-Built AI Content for Common Sales Scenarios

AI Packs are curated bundles of AI-generated content designed for recurring sales situations. From competitive battlecards to objection handling guides, get polished collateral without starting from scratch.

<!-- Visual Asset Brief: Show the AI Packs gallery with 3-4 pack cards, each showing a title, description, and "Generate" button. -->

## What's New

- **Curated bundles** — Each AI Pack covers a specific sales scenario with multiple content pieces (e.g. battlecard + talk track + email template)
- **One-click generation** — Select a pack and Vee generates all included content using your workspace context, positioning data, and competitive intelligence
- **Customisable outputs** — Generated content can be edited, refined, and saved to your Content Library

## How to Get Started

1. Navigate to Enablement Hub → AI Packs
2. Browse the available pack categories and select one that matches your need
3. Click "Generate" and review the AI-created content

## The Fine Print

- AI Packs use your workspace positioning and competitive data as context — richer inputs produce better outputs
- Generated content should be reviewed before external distribution`,
      },
      {
        slug: 'buyer-rooms',
        title: 'Buyer Rooms',
        tag: 'Sales Enablement',
        readTime: 2,
        description: 'Personalised deal rooms with mutual action plans, asset sharing, and engagement tracking. Close deals faster with structured buyer collaboration.',
        content: `## Close Deals Faster with Structured Buyer Collaboration

Buyer Rooms provide personalised digital deal rooms where you share content, track mutual action plans, and monitor buyer engagement — all with automatic HubSpot attribution write-back.

<!-- Visual Asset Brief: Show a Buyer Room with a mutual action plan checklist, shared assets section, and an engagement activity timeline. -->

## What's New

- **Personalised deal rooms** — Create a branded room for each deal with tailored content, action plans, and resources
- **Mutual action plans** — Define shared milestones and tasks with your buyer, tracking completion on both sides
- **Asset sharing** — Upload or select content from your library to share within the room
- **Engagement tracking** — See when buyers view content, complete actions, and interact with shared materials
- **HubSpot attribution** — Room engagement data writes back to HubSpot for CRM-integrated reporting

## How to Get Started

1. Navigate to Enablement Hub → Buyer Rooms
2. Create a new room and link it to a HubSpot deal
3. Add content, define the mutual action plan, and share the room link with your buyer

## The Fine Print

- HubSpot integration is required for attribution write-back
- Each buyer room supports up to 20 shared assets`,
      },
      {
        slug: 'per-channel-delivery-nodes',
        title: 'Per-Channel Delivery Nodes',
        tag: 'Core Platform',
        readTime: 2,
        description: 'Dedicated delivery nodes for each channel — SMS, WhatsApp, Email, LinkedIn, Slack, and Teams. Purpose-built configuration reduces clutter and simplifies setup.',
        content: `## The Right Controls for Every Delivery Channel

Per-channel delivery nodes replace the generic multi-channel node with dedicated nodes for each channel. Each node surfaces only the configuration options relevant to its channel, reducing complexity and improving clarity.

<!-- Visual Asset Brief: Show the node library delivery section with individual icons for Slack, Teams, Email, SMS, WhatsApp, and LinkedIn. -->

## What's New

- **Dedicated nodes** — Separate delivery nodes for Slack, Microsoft Teams, Email, SMS, WhatsApp, and LinkedIn
- **Channel-specific configuration** — Each node shows only the settings relevant to its channel (e.g. SMS shows phone number and character count; Email shows subject, template, and recipients)
- **Cleaner canvas** — Quickly identify which delivery channels your workflow uses by the distinct node icons
- **Consistent variable mapping** — All delivery nodes share the same upstream variable reference system

## How to Get Started

1. Open the node library and browse the Delivery section
2. Drag the specific channel node you need onto your canvas
3. Configure the channel-specific settings and map content from upstream nodes

## The Fine Print

- Each delivery node requires its respective integration to be connected (e.g. Email requires SendGrid, SMS requires Twilio)
- The legacy multi-channel delivery node remains available for backward compatibility`,
      },
    ],
  },
  'apr-2026': {
    label: 'April 2026',
    entries: [
      {
        slug: 'analyse-module',
        title: 'Analyse Module',
        tag: 'Analytics',
        readTime: 3,
        description: 'Introducing the Analyse module with Briefing and Metrics tabs, Value Audit Trail, and Pillar Breakdown views. Track strategic performance with structured, data-driven insights.',
        content: `## Measure the Real Impact of Your GTM Operations

The Analyse module gives product marketers and GTM leaders a structured view of strategic performance. Track positioning pillar health, review value audit trails, and monitor key metrics — all powered by data from your agent workflows.

<!-- Visual Asset Brief: Show the Analyse dashboard with the Metrics tab active, displaying pillar breakdown charts and a value audit trail timeline. -->

## What's New

- **Briefing tab** — A daily digest summarising key GTM metrics, agent execution results, and strategic highlights
- **Metrics tab** — Visual dashboards showing performance across your positioning pillars with trend indicators
- **Value Audit Trail** — A chronological record of every value-driving action taken by your agents, linking outcomes to specific workflows
- **Pillar Breakdown** — Drill into individual positioning pillars to see which agents, campaigns, and activities contribute to each

## How to Get Started

1. Navigate to Analyse from the main sidebar
2. Review the Briefing tab for your daily summary
3. Explore the Metrics tab and Pillar Breakdown for deeper strategic analysis

## The Fine Print

- Analytics populate as agents execute — a minimum of one week of execution data is recommended for meaningful trends
- Custom metric definitions are planned for a future release`,
      },
      {
        slug: 'flow-xflow-debugger',
        title: 'Flow XFlow Debugger',
        tag: 'Debugging',
        readTime: 2,
        description: 'A vertical mini-map of every node execution within the HITL dashboard. Inspect input context, system prompts, raw output, and errors for full agent flow visibility.',
        content: `## Full Visibility into Every Step of Agent Execution

The Flow XFlow Debugger provides a vertical mini-map of every node execution in an agent run. Click any node to inspect the full input context, system prompts, raw output, and any errors — essential for debugging and optimising workflows.

<!-- Visual Asset Brief: Show the XFlow tab in the HITL dashboard with a vertical node execution timeline, one node expanded showing input/output panels. -->

## What's New

- **Execution timeline** — A vertical mini-map showing every node in the order it executed, with status indicators (success, error, skipped)
- **Node inspection** — Click any node to see its input context, system prompt (for AI nodes), raw output, and execution duration
- **Error diagnosis** — Failed nodes display the error message and stack trace, making it easy to identify and fix issues
- **Execution metadata** — View timestamps, token usage, and model selection for each AI node

## How to Get Started

1. Navigate to the Gatekeeper dashboard and select any completed agent execution
2. Click the XFlow tab to see the full execution timeline
3. Click any node in the timeline to inspect its details

## The Fine Print

- XFlow data is retained for 30 days after execution
- Very large executions (50+ nodes) may take a moment to load the full XFlow`,
      },
      {
        slug: 'closed-lost-analysis',
        title: 'Closed-Lost Deal Analysis',
        tag: 'Intelligence',
        readTime: 2,
        description: 'Automated daily analysis of closed-lost deals from HubSpot. AI categorises loss reasons, generates recommendations, and pushes product insights to Productboard.',
        content: `## Close the Feedback Loop Between Sales and Product

Closed-Lost Deal Analysis automatically reviews lost deals from HubSpot daily, categorises the reasons, generates actionable recommendations, and pushes product deficiency insights to Productboard — all without manual effort.

<!-- Visual Asset Brief: Show a Slack message containing a formatted closed-lost analysis summary with loss reason categories, deal counts, and a recommendation section. -->

## What's New

- **Automated daily analysis** — Every day, the agent pulls recently closed-lost deals from HubSpot and analyses them with AI
- **Loss reason categorisation** — AI classifies losses into categories (pricing, product gaps, competition, timing, etc.) with confidence scores
- **Actionable recommendations** — Each analysis includes specific recommendations for product, sales, and marketing teams
- **Product feedback loop** — Insights about product deficiencies are automatically pushed to Productboard for prioritisation
- **Slack delivery** — Summaries are delivered to your chosen Slack channel with formatted breakdowns

## How to Get Started

1. Deploy the Closed-Lost Analysis agent from the Discover marketplace or build a custom version
2. Ensure HubSpot and Slack integrations are connected
3. Optionally connect Productboard for automatic insight push

## The Fine Print

- Requires HubSpot deals with loss reason data populated — analysis quality depends on CRM data quality
- Daily analysis runs on a schedule — ad-hoc analysis can be triggered manually`,
      },
      {
        slug: 'competitor-orchestrator',
        title: 'Competitor Intelligence',
        tag: 'Intelligence',
        readTime: 2,
        description: 'Rebuilt competitor intelligence with a resilient orchestration layer. Client-side caching, nightly refresh, AI-powered discovery, and a unified API for competitor operations.',
        content: `## Always-On Competitive Intelligence That Never Goes Dark

The Competitor Intelligence Orchestrator provides a resilient, always-available competitive monitoring system. With client-side caching, nightly AI-powered refresh, and automatic discovery, your competitive data is always current and accessible.

<!-- Visual Asset Brief: Show the competitive intelligence dashboard with competitor cards, each displaying key metrics, recent changes, and a freshness indicator. -->

## What's New

- **Resilient architecture** — Client-side caching ensures competitive data is always available, even during network interruptions or API rate limits
- **Nightly refresh** — Edge functions run overnight to update competitor data, ensuring you start each day with fresh intelligence
- **AI-powered discovery** — The system automatically identifies and suggests new competitors based on your market position and customer feedback signals
- **Unified API** — A single interface for all competitor operations, eliminating the fragmented experience of previous implementations

## How to Get Started

1. Navigate to the Competitor section from your product dashboard
2. Add your known competitors or let the AI discovery surface suggestions
3. Review the intelligence dashboard daily for updates and alerts

## The Fine Print

- Competitor data accuracy depends on publicly available information
- AI-powered discovery suggestions should be reviewed before adding to your active competitor set`,
      },
      {
        slug: 'elevenlabs-voice-integration',
        title: 'ElevenLabs Voice Integration',
        tag: 'Media Synthesis',
        readTime: 2,
        description: 'Native text-to-speech integration enabling agents to generate professional voice notes on demand. Create personalised audio for outreach, onboarding, and enablement.',
        content: `## Add a Human Voice to Your Agent Outputs

The ElevenLabs integration enables agents to convert text into natural-sounding voice audio. Generate personalised voice notes for sales outreach, customer onboarding, and internal enablement — all from within the canvas.

<!-- Visual Asset Brief: Show an ElevenLabs Asset node on the canvas with voice selection and text input, alongside an audio waveform preview. -->

## What's New

- **Text-to-speech generation** — Convert any text output from upstream nodes into professional, natural-sounding audio
- **Voice library** — Choose from ElevenLabs' extensive library of voices, or use a custom cloned voice for brand consistency
- **Multi-channel delivery** — Generated audio files can be attached to emails, Slack messages, or SMS via downstream delivery nodes
- **Batch generation** — Combine with Loop nodes to generate personalised voice notes for a list of recipients

## How to Get Started

1. Navigate to Settings → Integrations and connect your ElevenLabs account with an API key
2. Drag an ElevenLabs Asset node onto your canvas and select a voice
3. Map the text content from upstream nodes and connect to a delivery channel

## The Fine Print

- Requires an ElevenLabs account with available character credits
- Audio generation is asynchronous — typical generation time is 5-15 seconds per clip`,
      },
      {
        slug: 'twilio-sms-whatsapp',
        title: 'Twilio SMS & WhatsApp',
        tag: 'Communication',
        readTime: 3,
        description: 'Full Twilio integration with outbound SMS and WhatsApp delivery, inbound message triggers, multi-number management, and agent subscriptions.',
        content: `## Reach Anyone, Anywhere — via Text or WhatsApp

The Twilio integration adds SMS and WhatsApp as first-class delivery channels for your agent workflows. Send deal alerts, follow-up reminders, and voice note attachments — or trigger entire agent runs from an incoming message.

<!-- Visual Asset Brief: Show an SMS Delivery node configured with a phone number, message template with variables, and a WhatsApp toggle. -->

## What's New

- **Outbound SMS and WhatsApp** — Send messages from your agent workflows to any phone number via SMS or WhatsApp
- **Inbound message triggers** — Receive a text or WhatsApp message and use it to trigger an agent run, with the message content as context
- **Multi-number management** — Configure multiple Twilio phone numbers and select which one to use per delivery node
- **Agent subscriptions** — Let recipients subscribe to specific agents via SMS, receiving automated outputs on their configured schedule

## How to Get Started

1. Navigate to Settings → Integrations and connect your Twilio account with Account SID and Auth Token
2. Configure your phone numbers in the Twilio integration settings
3. Drag an SMS or WhatsApp Delivery node onto your canvas

## The Fine Print

- Requires a Twilio account with at least one provisioned phone number
- WhatsApp messaging requires a Twilio-approved WhatsApp Business sender
- SMS costs are billed to your Twilio account`,
      },
      {
        slug: 'linkedin-social-automation',
        title: 'LinkedIn Social Automation',
        tag: 'Social',
        readTime: 2,
        description: 'Automate personal LinkedIn posts directly from agent workflows. Support for text, photo, and video post types with audience targeting.',
        content: `## Turn Thought Leadership into an Automated Channel

The LinkedIn integration enables agents to publish personal LinkedIn posts directly from workflows. Share AI-generated insights, market commentary, and announcements — on schedule, without manual effort.

<!-- Visual Asset Brief: Show a LinkedIn Delivery node configured with a text post, showing the post preview and audience targeting options. -->

## What's New

- **Automated personal posting** — Publish text, photo, and video posts to your personal LinkedIn profile from agent workflows
- **AI-generated content** — Feed outputs from Think nodes directly into LinkedIn posts for automated thought leadership
- **Audience targeting** — Control post visibility (public, connections only, or specific groups)
- **Scheduled publishing** — Combine with Schedule triggers for consistent, cadenced posting

## How to Get Started

1. Navigate to Settings → Integrations and connect your LinkedIn account via OAuth
2. Drag a LinkedIn Delivery node onto your canvas
3. Map the post content from upstream nodes and configure visibility settings

## The Fine Print

- Personal profile posting only — company page posting is planned for a future release
- LinkedIn API rate limits apply — maximum 25 posts per day`,
      },
      {
        slug: 'canny-feedback-sync',
        title: 'Canny Feedback Sync',
        tag: 'Integration',
        readTime: 2,
        description: 'Bi-directional Canny integration connecting customer feedback loops to the Vee intelligence graph. Inbound webhook triggers react to feature requests and status changes in real time.',
        content: `## Turn Customer Feedback into Automated Action

The Canny integration connects your customer feedback board to the Vee platform. Inbound webhooks trigger agent runs when new feature requests arrive, votes reach thresholds, or statuses change — closing the loop between customer voice and product action.

<!-- Visual Asset Brief: Show a Canny webhook trigger node connected to a Think node and a Slack delivery node, forming a feedback-to-notification pipeline. -->

## What's New

- **Bi-directional sync** — Read feedback posts, votes, and status changes from Canny; write status updates and comments back
- **Webhook triggers** — Trigger agent runs automatically when new posts are created, vote thresholds are reached, or statuses change
- **Feedback intelligence** — Use AI Think nodes to categorise, prioritise, and summarise incoming feedback automatically
- **Cross-tool routing** — Route feedback insights to Productboard, Slack, or Notion for team-appropriate distribution

## How to Get Started

1. Navigate to Settings → Integrations and connect your Canny account
2. Configure inbound webhooks to trigger agents on the events that matter to your team
3. Build a workflow that processes, categorises, and routes feedback automatically

## The Fine Print

- Requires a Canny account with API access and webhook capabilities
- Webhook trigger configuration requires Canny admin permissions`,
      },
      {
        slug: 'agent-explainer',
        title: 'AI Agent Explainer',
        tag: 'AI',
        readTime: 2,
        description: 'An AI-powered help icon on every agent card. One click generates a plain-English explanation of what the agent does, how it works, and what it connects to.',
        content: `## Understand Any Agent in Seconds

The AI Agent Explainer adds a help icon to every agent card. Click it and Gemini Flash reads the full agent configuration, then generates a clear, plain-English explanation of what the agent does, when it runs, and what systems it connects to.

<!-- Visual Asset Brief: Show an agent card with the explainer icon highlighted, and a popover displaying the generated plain-English explanation. -->

## What's New

- **One-click explanations** — Click the help icon on any agent card to generate an instant, human-readable description
- **Powered by Gemini Flash** — Sub-second response times ensure explanations feel instant
- **Full context awareness** — The explainer reads the complete agent JSON including triggers, nodes, prompts, and delivery channels
- **Inline display** — Explanations appear in a popover right on the card — no navigation required

## How to Get Started

1. Browse your agents in the STAR Registry or Discover marketplace
2. Click the help icon on any agent card
3. Read the generated explanation to understand the agent before deploying or modifying it

## The Fine Print

- Explanations are generated on-demand and not cached — each click produces a fresh analysis
- Explanation quality depends on the completeness of the agent's configuration`,
      },
      {
        slug: 'discover-agent-library',
        title: 'Discover Agent Library',
        tag: 'Core Platform',
        readTime: 2,
        description: 'Refreshed Discover experience with categorised browsing, integration-based filtering, and one-click deployment. Each agent card shows its primary integration and key benefit.',
        content: `## Find the Right Agent Faster with the Refreshed Discover Experience

The Discover Agent Library has been rebuilt with enhanced browsing, filtering, and preview capabilities. Find agents by category, integration, or search — then deploy with a single click.

<!-- Visual Asset Brief: Show the Discover tab with category filter pills at the top, agent cards in a grid, and one card expanded showing the AI Explainer output. -->

## What's New

- **Categorised browsing** — Browse agents by direction, integration, or use case with a pill-based filter bar
- **Integration-based filtering** — Filter the library to show only agents that use a specific integration (e.g. "Show me all HubSpot agents")
- **Enhanced agent cards** — Each card displays the primary integration icon, featured status, trigger type, and a one-line benefit summary
- **One-click deployment** — Click "Add to My Agents" to copy any marketplace agent into your workspace instantly
- **Inline Explainer** — The AI Agent Explainer is available directly on each card for instant understanding

## How to Get Started

1. Navigate to the Discover tab in the Workspace sidebar
2. Use the category pills or search bar to find agents matching your needs
3. Click "Add to My Agents" to deploy, then customise as needed

## The Fine Print

- Marketplace agents are copied as templates — modifications to your copy do not affect the marketplace version
- The marketplace is updated regularly with new agents`,
      },
      {
        slug: 'horizons-dashboard',
        title: 'Horizons Dashboard',
        tag: 'Platform',
        readTime: 2,
        description: 'A centralised destination for platform narrative across four zones: Now (changelogs), Next (roadmap), Later (strategy), and Signals (thought leadership).',
        content: `## The Story of Where Vee Has Been and Where It Is Going

The Horizons Dashboard is your centralised destination for platform narrative. Browse monthly changelogs, explore the product roadmap, read strategic perspectives, and follow thought leadership signals — all in a single, distraction-free experience.

<!-- Visual Asset Brief: Show the Horizons landing page with the particle galaxy hero, the six changelog tiles below, and the roadmap section with its parallax gradient. -->

## What's New

- **Four narrative zones** — Now (changelogs), Next (roadmap), Later (strategy articles), and Signals (thought leadership) provide a complete platform narrative
- **Monthly changelogs** — Six months of detailed release notes, each with individual feature deep-dives
- **Visual storytelling** — Three.js particle galaxy hero, parallax roadmap visualisation, and a distraction-free reading experience
- **Public access** — Horizons is accessible without authentication, designed for customers, prospects, and the wider community

## How to Get Started

1. Visit /horizons from the main navigation or public website
2. Browse the changelog tiles in the "Now" section for recent releases
3. Scroll down to explore the roadmap, strategy articles, and signals

## The Fine Print

- Content is updated with each platform release
- Strategy articles and signals are published on an ongoing basis`,
      },
    ],
  },
  'may-2026': {
    label: 'May 2026',
    entries: [
      {
        slug: 'gtm-hq-command-centre',
        title: 'GTM HQ — Strategy Command Centre',
        tag: 'Strategy',
        readTime: 3,
        description: 'A single home for your GTM strategy — premium artefact rows, connected source pills, live cross-artefact change feed, and segmented mode toggles. The strategy work that used to live across five separate pages now reads as one operating picture.',
        content: `## One Surface for Your Entire GTM Strategy

GTM HQ is the new home for the strategic core of your business — ICP, Personas, Value Proposition, Positioning, and Messaging. Each artefact gets a premium row with health signals, live data sources, and recommended actions. A cross-artefact change feed shows what moved this week, what is stale, and what is connected to what.

<!-- Visual Asset Brief: Show the GTM HQ Overview tab with the Strategy Command Centre hero, four artefact rows below (ICP, Personas, Value Proposition, Messaging), each with completion gauges and connected source pills. -->

## What's New

- **Strategy Command Centre** — A hero summary of your GTM strategy health, completeness across pillars, and strategic risks
- **Premium artefact rows** — Each strategy artefact gets a dedicated row showing status, owners, last update, and connected data sources
- **Connected source pills** — See which integrations and agent flows feed each artefact, so the lineage of every claim is visible
- **Cross-artefact change feed** — A live feed of what changed across ICP, Personas, Value Proposition, Positioning, and Messaging — with attribution and timestamps
- **Cached pillar data** — Tab clicks render instantly with cached pillar data, replacing the previous load-then-render delay
- **Quiet tab transitions** — In-place opacity crossfade between tabs feels like reading one document, not navigating between pages

## How to Get Started

1. Click GTM in the sidebar — you will land on the GTM HQ Overview tab
2. Review the Strategy Command Centre hero for top-level health signals
3. Click any artefact row to drill into ICP, Personas, Value Proposition, Positioning, or Messaging

## The Fine Print

- The GTM HQ shell replaces the previous separate Strategy nav entry — your existing artefact data is preserved
- Connected source pills depend on your integration setup — connect more sources to enrich the lineage view`,
      },
      {
        slug: 'guided-icp-creation',
        title: 'Guided ICP Creation',
        tag: 'Strategy',
        readTime: 2,
        description: 'Creating an Ideal Customer Profile is now a guided 5-step flow that walks you from market signals to a persisted, AI-assisted ICP — with sparkle suggestions at each step.',
        content: `## Build a Sharper ICP — Step by Step

The Create ICP experience is now a 5-step guided flow. Each step focuses on one decision — market, segment, firmographics, fit signals, and disqualifiers — and surfaces AI suggestions you can accept, edit, or override. The result is a persisted ICP that the rest of GTM HQ can reference.

<!-- Visual Asset Brief: Show the Create ICP modal at step 3 of 5, with a numbered step indicator at the top, current step content in the centre, and sparkle AI suggestions in a side panel. -->

## What's New

- **Five-step structure** — Market → Segment → Firmographics → Fit Signals → Disqualifiers, each with focused inputs
- **Step progress indicator** — A numbered progress bar shows where you are and lets you jump back to earlier steps
- **Sparkle AI suggestions** — Each step offers AI-generated suggestions based on prior answers and connected data sources
- **Persistent draft state** — Your in-progress ICP is saved between steps, so you can leave and return without losing work
- **Lineage-aware** — Connections to Personas, Value Proposition, and Messaging are pre-wired once the ICP is saved

## How to Get Started

1. Open GTM HQ → ICP and click Create ICP
2. Work through the five steps — accept or edit AI suggestions as you go
3. Save to make the ICP available to the rest of GTM HQ

## The Fine Print

- AI suggestions are inferred from your connected sources — quality scales with how rich your CRM and analytics data is
- You can always edit the ICP after creation; the guided flow is a starting point, not a one-shot`,
      },
      {
        slug: 'messaging-house',
        title: 'Messaging House',
        tag: 'Strategy',
        readTime: 2,
        description: 'Co-author your messaging architecture with versioning, AI suggestions, history, and locks. Every change is attributed and reversible — turning the messaging document into a living artefact.',
        content: `## A Living Messaging Architecture

The Messaging House replaces the document-on-a-page approach with a living artefact. Versioning records every change, AI suggestions help you sharpen each pillar, history lets you compare or roll back, and locks let you pin language so it stays put while teammates iterate around it.

<!-- Visual Asset Brief: Show the Messaging House with three pillar cards in the top row, each containing positioning + supporting points, plus a side panel showing a version history timeline and an AI suggestion preview. -->

## What's New

- **Versioning** — Every save creates a new version with attribution and timestamps
- **AI suggestions** — Sparkle assist offers tightened language, better proof points, and missing-pillar callouts
- **History view** — Compare any two versions side-by-side, or roll back to a previous version
- **Locks** — Pin specific lines so they stay fixed while colleagues edit around them
- **Connected to Value Proposition and ICP** — Reference data flows in from the upstream artefacts so your messaging stays in step

## How to Get Started

1. Open GTM HQ → Messaging
2. Edit pillars directly in place; click the sparkle for AI suggestions
3. Use the history panel to compare versions or pin lines with the lock icon

## The Fine Print

- Locks are advisory — colleagues can unlock but the action is logged
- Version history is retained indefinitely`,
      },
      {
        slug: 'value-proposition-designer',
        title: 'Value Proposition Designer',
        tag: 'Strategy',
        readTime: 2,
        description: 'Value Proposition is now a first-class persisted artefact wired to the live value_propositions table. AI-assisted authoring with versioning, locks, and connections to Personas and Messaging.',
        content: `## Make the Value Proposition a Real Artefact

Value Proposition graduates from a static field on a page to a fully persisted artefact in GTM HQ. Authoring is sparkle-assisted, saves persist via SECURITY INVOKER RPCs, and the artefact connects to Personas upstream and Messaging downstream — closing the strategic loop.

<!-- Visual Asset Brief: Show the Value Proposition Designer with the canonical "for [persona] who [problem], [product] is a [category] that [benefit]" structure, sparkle suggestions in a side panel, and connected source pills below. -->

## What's New

- **Persisted artefact** — Wired to the existing \`value_propositions\` table; saves persist via SECURITY INVOKER RPCs
- **AI-assisted authoring** — Sparkle suggestions for benefit framing, category positioning, and proof points
- **Lineage** — Pulls upstream from Personas; feeds downstream into Messaging
- **Versioning + locks** — Same versioning and lock mechanics as Messaging House
- **Connected sources** — Source pills show which agent flows have referenced or updated this artefact

## How to Get Started

1. Open GTM HQ → Value Proposition
2. Author or refine the Value Proposition; accept sparkle suggestions where useful
3. Save to make the artefact available to Messaging and connected agents

## The Fine Print

- Existing value proposition data is preserved through the migration
- Agent flows that referenced the previous shape continue to work without changes`,
      },
      {
        slug: 'ai-assisted-artefacts',
        title: 'AI-Assisted Artefact Authoring',
        tag: 'AI',
        readTime: 2,
        description: 'Sparkle AI suggestions across every GTM artefact — Personas, Value Proposition, Positioning, Messaging, and ICP. Author with a co-pilot grounded in your connected data sources.',
        content: `## A Sparkle on Every Field

Every GTM artefact now has inline AI assistance via the sparkle button. Click to draft, refine, or critique any field — the suggestions are grounded in your ICP, connected CRM data, and the rest of your GTM strategy. Accept, edit, or ignore — the artefact stays yours.

<!-- Visual Asset Brief: Show a Persona form with a sparkle button next to each field, an AI suggestion panel open on the right showing three alternative phrasings with rationale. -->

## What's New

- **Sparkle on every artefact field** — Personas, Value Proposition, Positioning, Messaging, ICP, and the new GTM artefact pages all expose a single FieldAssistButton
- **Grounded suggestions** — Suggestions reference your ICP, connected CRM data, recent agent outputs, and adjacent artefacts
- **Three options per click** — Each sparkle returns multiple phrasings with brief rationale, so you can compare rather than commit blind
- **Accept / edit / ignore** — One-click accept; or paste into the field and edit; or dismiss and move on

## How to Get Started

1. Open any GTM artefact field (Persona, Value Proposition, Messaging pillar, etc.)
2. Click the sparkle icon next to the field
3. Compare the suggestions, then accept or edit one

## The Fine Print

- Suggestion quality scales with the richness of your connected data — sparser ICP/CRM data means more generic output
- Suggestions are not auto-applied — you choose to accept`,
      },
      {
        slug: 'launch-workspaces',
        title: 'Launch Plan & Insights Workspaces',
        tag: 'Launches',
        readTime: 3,
        description: 'Two new workspaces for launch execution — Plan and Insights — with multi-panel hero, numbered sections, polished modals, and pill-based navigation.',
        content: `## Plan and Track Launches Without Leaving Vee

Launches now have two dedicated workspaces. The Plan workspace handles candidate selection, type, source, owners, and stage planning; the Insights workspace surfaces executive summary, daily digest, message board, and stakeholder notifications. Both share a multi-panel hero and pill-based navigation so context stays visible while you work.

<!-- Visual Asset Brief: Show the Launch Plan workspace with the multi-panel hero across the top (launch name, status, owner, dates), a pill nav row, and three numbered sections below: candidate selection, type/source, owners and dates. -->

## What's New

- **Launch Plan workspace** — Candidate selection, launch type, source selector, industry, template, owner assignment, draft plan, stage owners
- **Launch Insights workspace** — Executive summary editor, daily digest, message board tab, stakeholder notification centre
- **Multi-panel hero** — The hero stays mounted across loading and empty states, surfacing launch identity and status at all times
- **Pill navigation** — The Insights pill nav stays inside the workspace so you do not lose context when switching tabs
- **Polished modals** — Stage owner assignment, element selection, and epic creation/import all share a consistent dialog style

## How to Get Started

1. Open Launches and create or open a launch
2. Use the Plan tab to set up candidate, type, source, owners, and stages
3. Switch to Insights to author summaries, monitor digests, and notify stakeholders

## The Fine Print

- The Plan and Insights workspaces replace the previous flat Launch detail layout — existing launches migrate seamlessly
- Stakeholder notifications require email integration to be connected`,
      },
      {
        slug: 'launch-mission-control',
        title: 'Launch Mission Control',
        tag: 'Launches',
        readTime: 2,
        description: 'A premium hero and Mission Control summary on every launch — surfaces real summary errors, persists status changes, and pulls owner dropdown values from your workspace members.',
        content: `## A Mission Control View for Every Launch

Each launch detail page now opens with a premium hero and a Mission Control summary panel that condenses status, progress, and risk into one glance. Status changes persist correctly, owner dropdowns pull from real workspace members, and summary errors are surfaced rather than swallowed.

<!-- Visual Asset Brief: Show a launch detail page with a wide hero band at the top showing launch name, status, and owner avatars, and a Mission Control card below with progress RAG, key dates, and three status pills. -->

## What's New

- **Premium hero** — Persistent identity panel across loading and empty states
- **Mission Control summary** — Status, progress RAG, key dates, and exception flags in a single condensed card
- **Persisted status changes** — Status edits round-trip correctly to the database
- **Workspace owner dropdown** — Owner assignment populates from workspace members rather than a static list
- **Real summary errors** — Failed summary generation now surfaces the actual error instead of a silent empty state
- **Tinted sub-tab icons** — Sub-tab icons match the active section colour for clearer wayfinding

## How to Get Started

1. Open any launch from the Launches list
2. The Mission Control summary appears at the top of the detail page
3. Edit status, owner, and dates inline — changes persist immediately

## The Fine Print

- Owner dropdown shows only members of the current workspace
- Mission Control summary is cached for 30 seconds to avoid redundant requests`,
      },
      {
        slug: 'daily-gtm-digest',
        title: 'Daily GTM Digest',
        tag: 'Intelligence',
        readTime: 2,
        description: 'A morning briefing with a daily greeting, cross-artefact change summary, and stakeholder notifications. Open Vee in the morning and see exactly what changed overnight.',
        content: `## Start Each Day with the State of Your GTM

The Daily GTM Digest is a morning briefing surface that summarises what changed across your GTM strategy and active launches in the last 24 hours. A daily greeting opens the experience, the digest itself rolls up artefact changes and agent outputs, and stakeholder notifications keep teams in the loop.

<!-- Visual Asset Brief: Show the Launch Daily Digest card with a friendly greeting at the top, a bulleted summary of overnight changes, and a footer row of notification chips for stakeholders. -->

## What's New

- **Daily greeting** — Personalised welcome with timezone-aware copy and a daily mood signal
- **Cross-artefact change summary** — Roll-up of every change to ICP, Personas, Value Proposition, Messaging, and Positioning in the last 24 hours
- **Launch digest** — Per-launch summary card with progress, risks, and notable agent outputs
- **Stakeholder notification centre** — Configure who receives the digest and via which channel (email, Slack, in-app)

## How to Get Started

1. Open Vee in the morning — the greeting and digest appear at the top of GTM HQ
2. Open any active launch to see its dedicated daily digest card
3. Configure stakeholder notifications via the launch's Insights workspace

## The Fine Print

- Digest content is computed at 6am workspace-local time
- Stakeholder notifications require channel integrations to be connected`,
      },
      {
        slug: 'gatekeeper-xflow-unified',
        title: 'Gatekeeper × XFlow Unified',
        tag: 'Governance',
        readTime: 2,
        description: 'Gatekeeper merges into XFlow as three tabs — XFlow timeline, Pending Review, and Audit Log. One surface for runtime visibility and human-in-the-loop governance.',
        content: `## One Surface for Runtime + Governance

Previously Gatekeeper and XFlow lived as separate destinations. They are now unified into a single XFlow surface with three tabs — Execution timeline, Pending Review queue, and Audit Log — letting you trace runs, action review queues, and inspect history without context switching.

<!-- Visual Asset Brief: Show the unified XFlow surface with three tab headers across the top (XFlow, Pending Review, Audit Log), the XFlow tab active showing a vertical execution timeline with one node expanded. -->

## What's New

- **Three-tab structure** — XFlow execution timeline, Pending Review queue, and Audit Log all share one URL space and navigation
- **Pending Review tab** — All Gatekeeper review tasks across agents in a single queue with bulk actions
- **Audit Log tab** — Chronological record of every governance decision, with attribution and reasoning
- **Status bubble-up fix** — Failed nodes correctly bubble status to the parent flow
- **Skipped-branch awareness** — Errors from non-taken branches no longer poison the overall flow status
- **Recompute from DB** — Flow status is recomputed from \`node_executions\` rather than in-memory outputs, so resume and reload show the truth

## How to Get Started

1. Click XFlow in the sidebar
2. Use the three tabs to switch between live execution view, pending reviews, and historical audits
3. Cross-link from any node to its review or audit record

## The Fine Print

- The previous standalone Gatekeeper route now redirects to XFlow → Pending Review
- Audit logs are retained indefinitely`,
      },
      {
        slug: 'smarter-charts-in-chat',
        title: 'Smarter Charts in Chat',
        tag: 'Workspace',
        readTime: 2,
        description: 'Charts in chat now compute aggregations declaratively from prior rows, render in workspace base currency, and let you copy or download as PNG. ContextDial carries tool results across turns.',
        content: `## Charts That Understand Your Workspace

Charts in the workspace chat are now smarter on three dimensions — they aggregate declaratively from upstream tool results, render in your workspace base currency rather than hardcoded USD, and remember context across turns via the ContextDial.

<!-- Visual Asset Brief: Show a workspace chat panel with a generated chart, a copy/download icon row in the top-right of the chart, and the ContextDial in the composer showing a memory indicator with prior tool results. -->

## What's New

- **Declarative chart aggregation** — \`generate_chart\` declares the aggregation; the client computes it from prior rows in-context
- **Workspace base currency** — Charts render in your workspace's configured currency, not hardcoded USD
- **Copy / download PNG** — One-click copy or download any chart as PNG
- **Dynamic Y-axis width** — Y-axis grows to fit large numbers without truncation
- **Currency-safe subtitle** — Subtitle copy adapts to the active currency
- **Chain query → chart in one turn** — Ask a data question and request a chart in the same message
- **ContextDial memory** — Tool results carry across turns; ContextDial shows a memory indicator so you know what context the model has

## How to Get Started

1. In the workspace chat, ask a data question (e.g. "Show me closed-won deals by region this quarter")
2. Follow up with "Now chart it" — the model uses the prior result without re-querying
3. Click the chart's copy or download icon to share

## The Fine Print

- The model needs a structured tool result in context to chart from — natural-language summaries cannot be charted
- Currency is read from your workspace settings; change it in Settings → Workspace Defaults`,
      },
      {
        slug: 'agent-execution-hardening',
        title: 'Agent Execution Hardening',
        tag: 'Reliability',
        readTime: 3,
        description: 'A wave of reliability work — resume hydrates runtime context, HeyGen poll budget extended with self-recovery, unresolved tokens fail loud, and Gatekeeper rejection feedback routes to upstream nodes.',
        content: `## Agents That Behave Well When Things Go Sideways

This release contains a focused wave of reliability work. Long-running flows resume cleanly after suspension, asynchronous integrations like HeyGen recover themselves when the host platform restarts, missing variables fail loud instead of silently producing garbage, and Gatekeeper rejections feed back to the right upstream node so retries do not lose context.

<!-- Visual Asset Brief: Show an XFlow timeline with a long-running HeyGen video generation node that successfully resumed after a platform restart, plus an inline error toast showing a real ElevenLabs auth error message. -->

## What's New

- **Resume with hydrated context** — Star Executor hydrates \`runtimeContext\` on resume so suspended flows pick up where they left off
- **HeyGen poll budget + self-recovery** — Poll budget extended from 10 → 30 minutes, with self-recovery mode and \`waitUntil\` keep-alive so video generation finishes even across deploys
- **Real ElevenLabs auth errors** — Asset node failures now surface the actual auth error message instead of a generic failure
- **Avatar cache** — Avatar fetches are cached, removing redundant network calls
- **Fail-loud unresolved tokens** — Delivery nodes refuse to send when a \`{{token}}\` did not resolve, instead of sending the literal placeholder
- **Aggregator rows + segments** — Aggregator uses rows + segments and resolves pills resilient to upstream shape drift
- **Notion title segments fallback** — Star Executor reads \`titleSegments\` with a safe fallback for legacy Notion node configs
- **Gatekeeper rejection routing** — When a reviewer rejects, feedback routes to the wired upstream node so the retry loop has the right context
- **Skipped-branch error isolation** — Errors from non-taken branches no longer mark the overall flow failed

## How to Get Started

These changes are automatic — no migration needed. To see the impact:

1. Open any long-running flow that uses HeyGen, ElevenLabs, or Gatekeeper
2. Inspect XFlow timelines to see resilient resume behaviour and clearer error messages
3. Re-run any flow that previously failed silently — many will now succeed or fail with actionable errors

## The Fine Print

- Self-recovery extends compute budget; flows still subject to the 30-minute total HeyGen poll cap
- Fail-loud token handling may surface previously-hidden config errors — review failed runs to fix root causes`,
      },
      {
        slug: 'apollo-native-canvas',
        title: 'Apollo Native Canvas Integration',
        tag: 'Integration',
        readTime: 2,
        description: 'Apollo graduates from enrichment backend to native canvas — Data Source nodes for live querying and System Update nodes for writeback, available on every agent canvas.',
        content: `## Apollo on the Canvas

Apollo first appeared in February as a backend enrichment service. May brings Apollo to the canvas itself — drag in Data Source nodes to query live, drop in System Update nodes to write enrichment results back, and chain Apollo into the same flows you already build for HubSpot, Stripe, or Slack.

<!-- Visual Asset Brief: Show an agent canvas with an Apollo Data Source node feeding into a Think node, then an Apollo System Update node writing back enriched contact data, alongside HubSpot Data Source and Slack delivery nodes. -->

## What's New

- **Apollo Data Source node** — Query Apollo's people, companies, and account data directly on the canvas with natural-language or structured filters
- **Apollo System Update node** — Write enriched fields, sequence enrolment, or status updates back to Apollo from inside any flow
- **Apollo preview** — Preview the data your filter will return before saving the node
- **Schema-aware variable picker** — Map Apollo fields into downstream nodes via the canvas variable picker
- **Single source of truth for tokens** — Apollo joins the integration registry, so connection state is shared across all canvases

## How to Get Started

1. Settings → Integrations and connect Apollo (or confirm an existing connection)
2. On any canvas, drag the Apollo Data Source or System Update node from the library
3. Configure the query or update payload using the schema-aware fields

## The Fine Print

- Requires an active Apollo subscription with API access
- The previous enrichment-as-a-service flow continues to work; the canvas nodes are additive`,
      },
      {
        slug: 'powerpoint-integration',
        title: 'PowerPoint Integration',
        tag: 'Integration',
        readTime: 2,
        description: 'Native PowerPoint as a built-in integration — agents generate stacked decks with layout previews, named files, and chat-builder support alongside Gamma.',
        content: `## Generate PowerPoint Decks From Any Agent Flow

PowerPoint is now a built-in Vee integration. Agents can generate full PPTX decks from upstream content, with layout previews shown in the canvas before generation. Files are properly named, output is readable, and the chat builder lists PowerPoint alongside Gamma, WhatsApp, and LinkedIn as a one-click delivery option.

<!-- Visual Asset Brief: Show a stacked deck preview with three slide thumbnails fanned out, a layout detail panel on the right showing layout options, and a Generate PowerPoint button at the bottom. -->

## What's New

- **Built-in integration** — PowerPoint is marked as built-in, so no API key or connection step is required
- **Stacked deck preview** — See a fanned thumbnail preview of slide layouts before generating
- **Layout detail panel** — Inspect each slide layout and its content placeholders
- **Readable v2 output** — Output formatting bug fixed; generated decks are properly formatted and editable in PowerPoint
- **Named files** — Generated files use descriptive names rather than UUIDs
- **Chat builder support** — Add PowerPoint as a delivery target directly from the workspace chat builder
- **Variable insert** — The \`+\` button on the PPTX Asset node inserts variables from upstream nodes into deck segments

## How to Get Started

1. On any canvas, drag a PowerPoint Asset node from the library
2. Map upstream content into slide segments using the variable picker
3. Preview the layout, then generate; the deck will be delivered via your chosen channel

## The Fine Print

- Generated decks are standard \`.pptx\` files, fully editable in PowerPoint, Keynote, and Google Slides
- Templated layouts have stable IDs; custom templates are on the roadmap`,
      },
    ],
  },
};

export default function ChangelogMonth() {
  const { month } = useParams<{ month: string }>();
  const data = month ? CHANGELOG_DATA[month] : undefined;
  const heroImage = month ? MONTH_HERO_IMAGES[month] : undefined;

  if (!data) {
    return (
      <div className="min-h-screen bg-background font-jakarta flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">Release not found</h1>
          <Link to="/horizons" className="text-primary hover:underline text-sm">← Back to Horizons</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background font-jakarta antialiased">
      <SEO title={`${data.label} Release — Vee`} description={`Vee platform changelog for ${data.label}.`} />
      <PublicHeader />

      {/* ── Galaxy hero ────────────────────────────────────────────────────── */}
      <div data-header-theme="dark" className="relative w-full overflow-hidden" style={{ height: '48vh', minHeight: 320 }}>
        {heroImage && (
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: `url(${heroImage})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              backgroundRepeat: 'no-repeat',
            }}
            aria-hidden="true"
          />
        )}
        {!heroImage && (
          <div
            className="absolute inset-0"
            style={{ background: 'linear-gradient(135deg, #0c0c1d 0%, #0c0c1d 100%)' }}
            aria-hidden="true"
          />
        )}
        <div className="absolute inset-0" style={{ background: 'rgba(12, 12, 29, 0.55)' }} aria-hidden="true" />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(to bottom, rgba(45,27,110,0.25) 0%, rgba(12,12,29,0.10) 35%, rgba(12,12,29,0.55) 80%, rgba(12,12,29,0.80) 100%)',
          }}
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse at 85% 15%, rgba(89,76,232,0.22) 0%, rgba(89,76,232,0) 55%)',
          }}
          aria-hidden="true"
        />

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 sm:px-10 max-w-4xl mx-auto w-full">
          <p className="text-corp-violet-white/75 text-xs uppercase tracking-widest font-semibold mb-4">
            Now
          </p>
          <h1
            className="text-3xl sm:text-4xl lg:text-5xl font-bold text-corp-violet-white leading-tight max-w-3xl"
            style={{ textShadow: '0 2px 24px rgba(12, 12, 29, 0.55)' }}
          >
            {data.label}
          </h1>
          <p className="text-corp-violet-white/85 text-sm sm:text-base mt-4">Release changelog</p>
        </div>
      </div>

      {/* ── Article list ───────────────────────────────────────────────────── */}
      <div data-header-theme="light" className="max-w-3xl mx-auto px-4 sm:px-6 pt-12 pb-20">
        <Link
          to="/horizons"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-8"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Horizons
        </Link>

        <div className="space-y-0">
          {data.entries.map((entry) => (
            <Link
              key={entry.slug}
              to={`/changelog/${month}/${entry.slug}`}
              className="group block py-8 border-b border-border hover:bg-muted/30 -mx-4 px-4 rounded-ds-8 transition-colors"
            >
              <div className="flex items-center gap-3 mb-3">
                {entry.tag && (
                  <span className="text-[10px] font-bold uppercase tracking-widest text-primary bg-primary/10 px-2.5 py-1 rounded-ds-4">
                    {entry.tag}
                  </span>
                )}
              </div>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-foreground mb-3 group-hover:text-primary transition-colors">
                    {entry.title}
                  </h2>
                  <p className="text-sm text-muted-foreground leading-relaxed line-clamp-2">
                    {entry.description}
                  </p>
                </div>
                <ArrowRight className="h-5 w-5 text-muted-foreground/40 group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0 mt-1" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
