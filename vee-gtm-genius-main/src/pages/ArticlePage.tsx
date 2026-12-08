import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Clock } from "@/components/icons/ds";
import SEO from '@/components/SEO';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { renderMarkdown } from '@/lib/renderMarkdown';

interface Article {
  title: string;
  author: string;
  authorLinkedIn?: string;
  readTime: number;
  category: string;
  categoryLabel: string;
  content: string;
}

const ARTICLES: Record<string, Article> = {
  'why-alignment-is-the-new-growth-hack': {
    title: 'Why Alignment is the New Growth Hack: The Trillion-Dollar Secret GTM Leaders Are Missing',
    author: 'John McMahon',
    readTime: 9,
    category: 'strategy',
    categoryLabel: 'Vee Strategy',
    content: `Poor execution caused by misalignment kills more great strategies than competition ever will.

It's not because teams don't have smart people or clear goals. It's because cross-functional misalignment erodes velocity, wastes resources, and creates friction that compounds over time.

An incredible amount has been written about the consequences of misaligned teams. Melissa Perri's recent poll calls it out directly: the biggest challenge to executing product strategy is cross-functional misalignment. In response to her poll, she said:

**"Cross-functional misalignment is the silent killer of great product strategies."**

Forrester adds weight to this by saying misalignment isn't just an operational headache — it's a growth killer. Teams stuck in silos bleed efficiency, burn resources, and erode customer trust. And yet, despite all our advancements in tech, despite every signal pointing in the same direction, misalignment is getting worse, not better. Here's why:

### Roles have become hyper-specialised

What was once 'Product Manager' is now at least seven different functions — Product Ops, Growth, AI, Platform, and more.

Many confuse the purpose of product management as just the drudgery of delivery, instead of the beacon of commercial value and GTM execution, as Phil Hornby highlights.

### SaaS has exploded

Each team now uses dozens of tools (Forrester research found marketing teams average 43, product teams 50). These tools solve micro-problems but create macro-fragmentation.

Brian Balfour recently described this when introducing the "Feedback Fragmentation Tax":

- Insights live across CRMs, support tickets, and research platforms.
- Teams waste time rediscovering what others already know.
- Customer narratives get diluted through endless handoffs.

This tax doesn't just slow execution — it erodes trust in decision-making. And it's a symptom of the larger misalignment epidemic we see across companies today.

### Data is everywhere — but context is lost

Employees waste hours stitching together disconnected insights. Nearly half (46%) say fragmented systems are their top cause of disengagement (Forrester).

This isn't just operational inefficiency. It's a trillion-dollar mistake because in Gallup's 2024 Global State of the Workforce report they found that low employee engagement costs the global economy $89 trillion — roughly 9% of global GDP. If even 5% of that disengagement comes from misalignment, which the stats above say it does, it's a multi-trillion-dollar opportunity to fix (or benefit from solving).

## Aligned

In their book Aligned, Bruce McCarthy and Melissa Appel lay out one of the fundamental truths of modern product leadership: stakeholder management is everything. Without clear frameworks for who owns what, how decisions get made, and how trust is built, cross-functional teams inevitably drift into siloes. But in the age of autonomy, where data flows faster than most teams can keep up, alignment isn't just a box to check; it's an ongoing, codified process.

Enter Strategic-Team Alignment Routines (STARs). STARs define and quantify the high-value interactions that happen between product, GTM, sales, customer success and any other stakeholder groups.

Where OKRs are for strategy, STARs are for value execution. When STARs become part of the company DNA, the right people see the right information at the right time — so small misalignments never become major detours.

In a future article, we will show that the relationship between these is by way of the medium of jobs to be done (JBTD):

**OKRs → JBTDs ← STARs**

By codifying these interactions as STARs, we begin to create an ontology similar to that of Palantir Technologies where product leaders can harness the power of collaborative intelligence and create a flywheel of continuous alignment.

## STARs: The Framework for Alignment

Alignment happens at the interaction level, and every STAR has a 📤 source and a 📥 recipient.

For example:

- **Product → Marketing**: A feature launch will be delayed.
- **Marketing → Sales**: Competitor battle cards are updated.
- **Sales → Product**: A key feature request surfaces.

Not all STARs are created equal. The most valuable ones share five characteristics:

- **⚡ Impact**: How significant is the change?
- **🔨 Effort**: What's required to execute?
- **🔁 Frequency**: How often does this happen?
- **⚠️ Risk**: What happens if it's ignored?
- **👥 Stakeholders**: How many teams are affected?

A lack of effective STARs creates chaos. For example, through a sales lens, Selling Power recently wrote about the consequences of a lack of proactive STARs taking place:

**"We've seen product roadmaps contradict promises made by sales and marketing. And we've seen sales and marketing blame each other for a lack of qualified leads."**

Given there are hundreds of STARs, it is useful to create a consistent approach to calculating their value. We have created a formula that combines impact, effort, frequency, risk, and stakeholder count — with weightings included to enable localisation of these to your organisation.

Using this formula, we have documented and calculated the value (within our own weightings) of over 200 STARs.

Because 200 is a big number we've grouped them into those which come from one team to another. For example, one group is all the STARs from GTM to Sales. These groupings enable one to aggregate the value of the STARs between each group, producing a heat map of where the most valuable interactions occur.

We can see that the highest-value STARs happen between:

- 🤵 Execs ↔ Sales
- 💡 Product ↔ Sales
- 🎯 GTM ↔ Product

And yet, most companies don't actively track, measure, or automate these interactions.

That's an execution gap worth billions alone.

## From Chaos to Unified Value Execution

To move fast, companies need structured, repeatable STARs — and a way to automate them.

That's why we're building Vee — the world's first multi-agent GTM platform focused on autonomously assuring alignment:

- 🚀 AI-powered agents automate the right STARs at the right time.
- 🔗 Cross-functional misalignment disappears.
- 💡 Teams execute with clarity, not chaos.

If alignment is worth trillions, why leave it to chance?`,
  },
  'lost-in-translation': {
    title: 'Lost in Translation: Why Product Marketing should be your company\'s ultimate superpower',
    author: 'John McMahon',
    readTime: 9,
    category: 'signals',
    categoryLabel: 'Thought Leadership',
    content: `Even the most groundbreaking products don't sell themselves.

Winning in the market is just as critical as building the product. Especially when attention is scarce, competition is fierce, and slicing through the noise is non-negotiable for success.

That's precisely where product marketing steps in.

Product marketing is not about fancy messaging or "supporting sales." It is the connective tissue among product, sales, and the broader market. Yet it remains one of the most undervalued and misunderstood functions in business today.

Let's do this.

Ask a typical executive what product marketing does, and you'll hear:

- "They write messaging."
- "They support sales."
- "They do launches."

All true but they barely scratch the surface. At its core, product marketing ensures that:

- The right product/service gets built, leveraging market and competitive intelligence.
- Products and services are positioned so customers instantly grasp their value and differentiation.
- Sales teams have exactly what they need to sell effectively, without friction or wasted effort.

Yet despite its critical role in revenue acceleration, product marketing remains one of the least optimised functions within many organisations.

Product Marketing Alliance illustrates the growth dimensions beautifully by showing the areas of growth that can be realised through effective cross-functional alignment with product marketing.

When done right, product marketing isn't just a support function; it's a growth engine.

McKinsey & Company takes the above further and illustrates that product marketing acts as a translator between product and GTM teams. They illustrate, in the same way that Hattie the PMM favours here, that product marketing is at the nexus of alignment — the pulse setter of effective cross-functional results.

Product marketing can thus be the difference between a product/service that stagnates on the digital shelf and one that scales into a category-defining leader.

## The Product Marketing Paradox

So why isn't every company championing product marketing from day one?

Three big reasons:

1. **It doesn't fit neatly into a single department**: Product marketing spans multiple teams yet often "owns" no single metric outright. It's easy to overlook something that doesn't show up on a neat org chart.
2. **It's misunderstood**: Too many leaders think product marketing is just "messaging" or "positioning." In reality, it's one of the most strategic levers for growth — shaping demand, influencing retention, and driving product adoption.
3. **Its impact is tricky to measure**: Sales has revenue metrics; product has shipping velocity. Product marketing influences everything from brand perception to pipeline acceleration, but tying it to a single KPI is hard. As a result, it's often relegated to the sidelines.

But given the purpose of product marketing is growth and cross-functional alignment it would be foolish not to make it central to your strategies. As we wrote earlier, the misalignment of teams is costing the global economy trillions of dollars.

So it's vital to understand — and the Alignment Wheelhouse from Aatir Abdul Rauf shows it best — the areas of value delivered by Product Marketing in assuring alignment.

We can see that there's a lot more to it than 'messaging' and indeed it's about enablement of a great many stakeholders; particularly sales.

## Product Marketing IS Sales Enablement

A major reason product marketing is undervalued is that many companies separate it from sales enablement. But they're really two sides of the same coin.

- Product marketing defines the story; sales enablement delivers it.
- Product marketing crafts the narrative; sales executes it.
- Product marketing arms sales with market insights; sales provides real-world feedback.

When these teams work in isolation, messaging can become inconsistent, sales cycles take longer, and opportunities can be lost to competitors.

The best companies integrate these functions by design.

## Beyond the top of the funnel

Product marketing doesn't just help companies win more customers (ARR ↗) — it helps with:

- **Adoption**: Drive activation and habit formation. Users churn when they don't reach value fast enough. (NRR ↗)
- **Expansion**: Unlock upsell and cross-sell. Growth doesn't just come from new logos. Product marketing positions premium features at the right time. (ACV ↗ and CAC ↓)
- **Retention**: Prevent churn before it starts. Renewals aren't guaranteed. Great PMMs reinforce ROI through strategic content, proof points, and ongoing education. (NRR ↗)

Product marketing isn't a support or overlapping function — it ensures customers don't just buy but continue to see value, scale, and stay.

## Skeptical? The Data Doesn't Lie

- Companies in the highest revenue growth quartile have a formalised PMM function and exhibit, on average, a 25 to 30 percent higher ratio of PMMs to product managers (PMs) compared with those in the bottom growth quartile, averaging approximately one PMM for every 1.6 PMs. (McKinsey & Co.)
- **24% higher win rates**: Organisations with robust product marketing see a notable bump in sales performance. (SiriusDecisions)
- **74% of SaaS buyers** prefer to self-educate before talking to a rep, meaning the value of highly effective product marketing and the sales enablement content they create is pivotal to success. (Forrester)
- **$1 trillion per year**: The cost of misalignment between product, marketing, and sales. (Harvard Business Review)
- High-growth companies invest significantly more (2-3x more) in product marketing than their peers. (McKinsey & Co.)

## Taking Product Marketing (& Sales Enablement) Centre Stage

All of the above is why, here at The Prestige, we are building a novel product in relative stealth. Relatively because we're showing a little bit more today.

Our new product Vee unifies product marketing, sales enablement, and sales execution into a single, AI-powered alignment and value execution engine. It's an autopilot for product marketing and sales enablement that eliminates inefficiencies and cross-functional misalignment caused by an inherent lack of recognition of its value.

Vee does not have the legacy of traditional SaaS apps (human input) and copilots (human in the loop). Instead it was designed with Zoe Scaman's human on the loop in mind.

Nor is Vee a horizontal 'ask it anything' kind of function like ChatGPT etc. Vee empowers cross-functional excellence with a team of specialist AI Agents that automate high-impact tasks across product, product marketing, and sales; ensuring seamless collaboration, sharper execution, and accelerated growth.

With dedicated functions and purpose they make recommendations, make updates, create content, and carry out tasks autonomously. Importantly, like a real team, they have hand-off where data from one area needs to inform another.

### What does that mean in practice?

The team of AI agents:

- Continuously listen to sales calls, analyse pipeline data (won/lost deals), monitor product developments, research competitor pricing/news, and review market intelligence related to your ICP/buyer personas.
- Use the insights from above, RFP responses, user guidance, and release notes to automatically refresh Ideal Customer Profiles (ICP), value propositions, positioning, buyer personas, messaging, competitor battlecards, and sales playbooks autonomously.
- Pass sales reps discovery questions and objection handling, suggesting SPIN, SPICED, BANT, and MEDDPICC questions based on the context of the conversation.
- Prepare reps with daily digests and pre-meeting briefings, eliminating the need to dig through sales enablement repositories.
- Answer product, technical, and competitor-comparison queries in real-time during calls, allowing reps to focus on relationship-building instead of searching for answers.
- Automatically generate new messaging and sales enablement content the instant features are shipped in Linear, airfocus by Lucid, Productboard, etc.

With Vee, your product marketing, GTM, and sales are on autopilot. Because in a world of infinite choices and limited attention, how you tell your story matters just as much as what you build.

The next decade's category-defining companies won't just have the best products; they'll own the narrative. Look at Apple, Tesla, and Slack:

- **Apple** dominates hardware not just through specs, but through masterful storytelling.
- **Tesla** isn't just a car company; it's a movement.
- **Slack** didn't just sell enterprise chat; it sold a radical new vision of work.

None of these companies relegated product marketing to the sidelines. They made it a core strategic function — and reaped the rewards.

## Takeaway: Product Marketing = Market Domination

Companies that prioritise product marketing sell more, scale faster, and define categories.

Those that don't?

They get lost in translation.`,
  },
  'humans-on-the-loop-tom': {
    title: 'Humans on the Loop: A TOM for 2026',
    author: 'John McMahon',
    readTime: 12,
    category: 'strategy',
    categoryLabel: 'Target Operating Model',
    content: `Most software operating models still assume a simple truth: to scale output, you scale people.

More engineers to ship faster. More sales reps to grow pipeline. More support staff to handle demand.

Recent AI advances change that assumption entirely.

The competitive advantage for SMEs and startups in 2026 will not come from raw headcount or from sprinkling AI features into existing tools. It will come from where intelligence sits in the operating model, and how deliberately it is governed.

This article sets out the target operating model we are building: one that treats AI not as a bolt-on productivity tool, but as an agentic layer embedded across the business, with humans retained where judgement, accountability, and strategy matter most.

We call this model Humans on the Loop.

## The new source of leverage for SMEs

As a startup or SME, your margin for error is thin. You can't win by outspending incumbents; but you can win by out-learning and out-executing them.

We think of this advantage as a set of compounding superpowers:

### 1. Cognitive leverage

- **Institutional wisdom**: A self-healing knowledge base that grows richer with every interaction, and never walks out the door.
- **Predictive prescience**: The ability to surface churn risk, expansion signals, or product gaps before they show up in revenue reports.

### 2. Execution leverage

- **Non-linear team output**: Five people operating with the effective throughput of fifty.
- **Compressed delivery cycles**: Shrinking the idea-to-invoice loop without sacrificing quality.

### 3. Relational leverage

- **Durable customer context**: Deep, recallable understanding of customers, not just transactional CRM entries.
- **Trust at scale**: Consistent, timely, and informed interactions across every touchpoint.

Until recently, these capabilities were the preserve of large enterprises with armies of specialists. Advances in AI since 2021 mean that constraint has vanished.

The question is no longer whether these superpowers are available, but how deliberately you design for them.

## Our target operating model (at a glance)

To make this concrete, we are sharing our target operating model at a macro level.

It consists of three deliberately separated layers:

1. **Line of Business Layer**: The systems of record across Engineering, Product, GTM, and Customer Success. This is where commercial truth lives — backlogs, pipelines, tickets, and customer data.
2. **Agentic Layer**: A fleet of specialised agents that ingest signals from systems of record, reason over them, and take action within defined guardrails.
3. **Coordination Layer**: The notification and alignment layer where humans are surfaced insights, decisions, and exceptions, via tools like Teams and Outlook.

Most organisations try to embed AI directly into their line-of-business tools. We deliberately do not.

By isolating intelligence into an agentic layer, we gain flexibility, observability, and governance. Agents can evolve without destabilising core systems, and humans retain clear points of control.

## From tools that wait to agents that act

The defining shift in this model is a move away from "tools that wait for clicks" toward "agents that act on intent."

Almost every agent in our system follows the same loop:

**Ingest → Analyse → Draft or Act → Notify → Await human confirmation**

Humans remain accountable. Agents handle the drudgery, synthesis, and execution.

Below is how that plays out across the business.

## What Our Agents Do / Will Do

We have moved away from "tools that wait for clicks" to "agents that act on intent." Here is some insight into how the fleet is deployed across the business with some of the functions each does.

### 🛠️ Engineering & Product

Building the future, faster.

**Cursor**

Functions:

- Ingests approved PRDs to generate initial code scaffolding.
- Scans Azure DevOps backlogs to identify bugs and draft fixes.
- Enables natural language queries over the codebase to explain logic.
- Generates technical release notes from completed diffs.

**Outcome:** Reduces blank-page time and accelerates the transition from requirements to working software.

**CodeRabbit**

Functions:

- Reviews every pull request line-by-line against coding standards.
- Identifies security vulnerabilities and logic issues.
- Provides immediate feedback prior to human review.

**Outcome:** Senior engineers spend time on architecture and design, not syntax policing.

**mabl**

Functions:

- Runs nightly automated regression tests on the latest builds.
- Self-heals tests when UI selectors change.
- Reports stability metrics directly to engineering dashboards.

**Outcome:** Production stability without a dedicated manual QA function.

**Google Gemini**

Functions:

- Analyses pipeline, usage, and customer feedback data.
- Drafts initial Product Requirement Documents for review.
- Makes roadmap recommendations and suggests strategic bets.

**Outcome:** Product management focuses on decisions and prioritisation, not documentation overhead.

### 🚀 GTM (Product Marketing and Sales)

**Usermaven**

Functions:

- Automatically captures product usage events without manual tagging.
- Connects marketing activity directly to feature adoption.

**Outcome:** Clear visibility into what actually drives growth, not vanity metrics.

**tl;dv — AI Meeting Assistant**

Functions:

- Records and transcribes all prospect conversations.
- Extracts actions, commitments, and objections.
- Syncs insights directly into HubSpot.

**Outcome:** Sales teams sell; systems update themselves.

**HubSpot Breeze**

Functions:

- Enriches prospect data autonomously.
- Drafts personalised outreach based on CRM context.

**Outcome:** Higher-quality pipeline without proportional headcount growth.

**Google Gemini (Scheduled Actions)**

Functions:

- Daily sales digests highlighting stalled deals and required actions.
- Meeting preparation based on historical CRM context.
- Competitive insight extraction from synced tl;dv transcripts.
- Roadmap recommendations informed by pipeline and usage signals.

**Outcome:** Stronger win rates, tighter feedback loops, and continuously updated positioning.

### 🤝 Success (ABM, Customer Success, Customer Support)

**HubSpot Breeze (Service & Knowledge Agents)**

Functions:

- Resolves inbound tickets using the Knowledge Base.
- Identifies unresolved issues as explicit knowledge gaps.
- Drafts new help articles for human approval.

**Outcome:** 24/7 first-line support and a continuously improving knowledge system.

**tl;dv — AI Meeting Assistant**

Functions:

- Monitors calls for sentiment shifts and key terms (e.g. renewal risk).
- Produces account health summaries for CS leadership.

**Outcome:** Early warning signals that traditional CRM fields never capture.

**Usermaven**

Functions:

- Identifies power users for expansion opportunities.
- Flags declining usage patterns indicative of value erosion.

**Outcome:** Proactive, data-driven success and expansion strategies.

## The Model in Action: Three Scenarios

To illustrate how these agents interact with our team, here are three workflows we run today or will run in 2026.

### Scenario 1: Product Feedback Loop

Turning signals into shipped value.

1. Gemini analyses pipeline and executive reports to surface a high-impact feature.
2. It drafts a PRD; Product approves it in Productboard.
3. The work item syncs to Azure DevOps.
4. Cursor scaffolds code; CodeRabbit reviews the PR.
5. mabl validates stability.
6. Cursor drafts release notes for human approval and publication.

**Result:** Faster delivery without sacrificing quality or governance.

### Scenario 2: Sales Workflow

Eliminating administrative drag.

1. Sales receive a daily Gemini digest prioritised against the playbook (e.g. MEDDIC/BANT).
2. tl;dv captures meeting context and updates HubSpot automatically.
3. Breeze drafts follow-up emails, awaiting human review.
4. Gemini aggregates daily prospect feedback into a "Voice of the Market" report.

**Result:** Selling time increases, and Product Marketing hears the market in near real-time.

### Scenario 3: Support & Knowledge Evolution

Resolving today while learning for tomorrow.

1. HubSpot Breeze resolves tickets from the Knowledge Base where possible.
2. Unresolved issues escalate to humans and are flagged as knowledge gaps.
3. HubSpot Breeze drafts new articles based on the human resolution.
4. CS leadership approves, closing the loop permanently.

**Result:** Fewer repeat tickets and a knowledge system that compounds.

These scenarios are the tip of the iceberg. Leadership will be delivered monthly reports with data from every department fully autonomously. Objectivity from enormous amounts of data will drive decisions, not just hunches.

## Why "Humans on the Loop" matters

This model is not about removing people.

It is about removing friction, silos, and cognitive load.

Agents draft, triage, summarise, recommend, and execute within guardrails. Humans approve, prioritise, contextualise, and remain accountable.

When agents fail, humans intervene. When agents succeed, humans move faster.

That boundary is the difference between automation and trust.

## Final thought

For startups and SMEs in 2026, this is not an efficiency play. It is an existential one.

If you want to deliver enterprise-grade outcomes with a lean team, intelligence must live inside the operating model itself.

Humans stay accountable. Agents do the work.

The loop is where trust, leverage, and value are created.

Welcome to 'The Loop'.`,
  },
  'humans-on-the-loop-100x': {
    title: 'Humans on the Loop: The 100x Organisation',
    author: 'John McMahon',
    readTime: 9,
    category: 'strategy',
    categoryLabel: 'Target Operating Model',
    content: `The shift to an Agentic Model isn't just about speed; it's about Cognitive Leverage. We are moving from "tools that wait" to "systems that evolve".

In my previous post, I shared our Target Operating Model for 2026: Humans on the Loop. By isolating intelligence into a dedicated agentic layer, we move beyond headcount as a measure of scale. But the roadmap goes deeper. As we look toward 2028, the leverage doesn't just grow, it compounds.

To ensure how we see the world is more than just theory, I have mapped the core functions for each upcoming tier to current research papers, technical frameworks, and emerging industry standards.

## Tier 4: Multi-Agent Networks (2026)

The shift from individual task-execution to social coordination and peer-to-peer auditing.

At this stage, we move from a single agent following a path to a Society of Minds. Agents are no longer just calling tools; they are negotiating with, auditing, and training one another.

### The Core Functions

- **Dynamic Swarm Orchestration**: The system gains the ability to "spawn" a specialised team of agents based on task complexity. Grounding — Microsoft AutoGen: Enabling Next-Gen LLM Applications via Multi-Agent Conversation.
- **Inter-Agent Peer Review**: Agents critique each other's work — for example, a Security Agent auditing a Coder Agent — before human review. Grounding — Improving Factuality and Reasoning in Language Models through Multi-Agent Debate.
- **Collective Federated Memory**: A shared knowledge base where insights from one department instantly inform another. Grounding — Generative Agents: Interactive Simulacra of Human Behavior (Memory Stream Architecture).
- **Negotiation-Based Conflict Resolution**: Using game theory to resolve conflicting constraints like "Speed" versus "Budget." Grounding — MAGRPO: Multi-Agent Group Relative Policy Optimisation for group coordination.
- **Horizontal Collaboration**: Cross-functional workflows that synchronise GTM, Engineering, and Success teams. Grounding — MetaGPT: Meta Programming for Multi-Agent Collaborative Framework.

### Workplace Impact

- **Product & Engineering**: A "Product Agent" drafts a feature spec; a "Security Agent" automatically stress-tests it for vulnerabilities before handing it to a 'Coding Agent'.
- **Sales**: When a 'Sales Agent' identifies a recurring market objection, a 'Success Agent' automatically updates onboarding playbooks in real-time.
- **Customer Success**: Account health signals trigger a "Retention Agent" to negotiate a custom expansion offer with a "Finance Agent" before presenting it to the human CSM.
- **Customer Support**: Complex tickets are "swarmed" by a specialised group of agents (technical, billing, and sentiment) to provide a unified resolution.
- **GTM Operations**: Campaign agents audit creative assets against historical performance data and brand guidelines simultaneously, rejecting non-compliant drafts autonomously.

## Tier 5: The Hybrid Agentic Organisation (2027)

The transition to a cybernetic operating model where humans manage intent and exceptions.

The organisation becomes a Cybernetic Organism. Humans provide the "Intent" and "Ethics," while the agentic workforce handles the "Execution" and "Optimisation".

### The Core Functions

- **Strategic Governance Gates**: Human-on-the-loop checkpoints verify strategic alignment and ethics. Grounding — NIST AI Risk Management Framework (AI RMF).
- **Agentic Identity & IAM**: Every agent has a verified corporate identity and specific permissions, evolving Zero Trust architectures to include non-human entities. Grounding — NIST SP 800-207: Zero Trust Architecture.
- **Natural Language Operating Models**: Defining the "Org Chart" and business logic through natural language prompts. Grounding — Communicative Agents for Software Development (ChatDev).
- **Exception-Based Management**: Autonomy continues until a "Confidence Threshold" is breached, triggering human escalation. Grounding — Simple and Scalable Predictive Uncertainty Estimation using Deep Ensembles.
- **Real-Time ROI Attribution**: Continuous tracking of which agentic decisions drive specific revenue or cost-saving outcomes. Grounding — A Data-driven Contact Estimation Method.

### Workplace Impact

- **GTM Strategy**: Executives set "North Star" goals in natural language. The agentic layer reconfigures daily ad spend and outreach volumes to match live performance.
- **Customer Support**: Agents handle 99% of ticket volume autonomously. Humans only step in when a strategic "Confidence Threshold" is breached.
- **Sales Operations**: The CRM is self-healing. Agents verify prospect data, enrich leads, and draft personalised outreach at scale, only alerting humans to high-intent signals.
- **Product Management**: Roadmap prioritisation is data-driven. Agents calculate the Real-Time ROI of every proposed feature against customer success data before humans make the final bet.
- **Success Operations**: "Agentic Identities" own specific segments, managing renewals autonomously and escalating to a human Governor only for identified churn risks.

## Tier 6: Self-Evolving Autonomous Ecosystems (2028)

A "Liquid Organisation" that identifies and fixes its own bottlenecks.

This is the frontier: an organisation that can re-architect itself in response to the market without manual intervention.

### The Core Functions

- **Recursive Self-Architecting**: Agents identify operational gaps, write new code, and deploy their own tools. Grounding — Voyager: An Open-Ended Embodied Agent with Large Language Models.
- **Proactive Market-Sensing**: Real-time analysis of global signals triggers autonomous shifts in supply chain or pricing. Grounding — LLM-Powered Autonomous Agents (Reasoning and Planning Architecture).
- **Agent-to-Agent Economies**: Direct negotiation and value exchange between agents via smart contracts. Grounding — Fetch.ai: Autonomous Economic Agents (AEA).
- **Decentralised Resource Liquidity**: Autonomous reallocation of compute, capital, and digital labour based on game-theoretic resource allocation models. Grounding — Multi-Agent Reinforcement Learning for Resources Allocation Optimization: A Survey.
- **Liquid Intelligence**: Recursive skill learning where capabilities grow exponentially through open-ended experience. Grounding — SkillRL: Agents learning abstract skills to outperform closed-source models.

To gain a little insight into 'Liquid Intelligence' look at how advanced the model SkillRL is compared with today's frontier models in the challenging ALFWorld and WebShop text-based simulation benchmarks used to evaluate the long-horizon planning and decision-making capabilities of AI agents (LLMs).

### Workplace Impact

- **Product Development**: The system identifies a bottleneck in the release cycle and autonomously codes and tests an internal tool to resolve it.
- **Strategic Operations**: The system senses a global market shift and adjusts pricing or supply chains before the trend even hits a human-read report.
- **GTM Execution**: The organisation's "Procurement Agent" negotiates and executes contracts directly with a vendor's "Sales Agent" via smart contracts in milliseconds.
- **Sales & Revenue**: "Liquid Intelligence" identifies new market segments and spins up dedicated GTM agent teams to test messaging and capture leads autonomously.
- **Customer Success**: The system identifies a common product friction point and autonomously deploys a custom AI-guided training workflow for all affected users.

## Intent is the New Currency

In a 100x world, the constraint is no longer production; it's your leadership's vision.

A lean team of five, supported by a recursive agentic layer, will soon have the effective throughput of a 500-person organisation.

The "Human on the Loop" isn't a manager of workflows; they are the curator of ethics, strategy, and intent.

The loop is where trust and value are created. The technology is already arriving.

The question is whether your operating model is ready to lead it.

Is your business ready for 100x?`,
  },
  'humans-on-the-loop-saas': {
    title: 'Humans on the Loop: SaaS to Agent-Led Economics',
    author: 'John McMahon',
    readTime: 12,
    category: 'strategy',
    categoryLabel: 'Target Operating Model',
    content: `From the first time I used ChatGPT, I felt it would be significantly more powerful if it could perform actions rather than just answer questions. I have been interested in agents and multi-agent AI since the first research papers on the matter; not simply so an AI could book a restaurant or a holiday for me, but so it could be leveraged for complex B2B use cases.

Now, five years later, agents are discussed everywhere as if they are already ubiquitous. While we are not quite there yet, the premise of the current market is clear; every SaaS application has an agentic equivalent, and the economics of this shift look entirely different to a buying organisation.

Let's look at the economic model 'on the loop'.

## The Macro-Economic Mandate

We are seeing a fundamental shift in leadership. Boston Consulting Group (BCG) recently noted that many large companies now have a new Chief AI Officer in the form of the CEO. Nearly three quarters of CEOs now say they are their organisation's main decision maker on AI, which is twice the share seen last year; furthermore, half of those CEOs believe their job is on the line if AI does not pay off.

This pressure is driving rapid adoption. Gartner predicts that 40% of enterprise applications will feature task-specific AI agents by 2026; up from less than 5% in 2025. This is not just about efficiency, it is about a total structural overhaul.

Accenture research shows that organisations aligning their platforms and strategies with AI are leading with 2.2x average revenue growth compared to their peers, alongside a 37% average lift in EBITDA. They also highlight that 94% of executives asked stated they would need to change their platform strategy in response to Agentic AI.

And PwC suggests, this technology enables specialists to do so much that they effectively become generalists.

**"AI can enable specialists to do so much they become generalists."**

## Flipping the Model: Digitising Work

When software was eating the world, the goal was to digitise manual processes into clickable interfaces. We took away paper, yet the underlying processes largely remained the same.

Today, that legacy approach is becoming a bottleneck. We are no longer just digitising the paper; we are finally digitising work itself. I recently saw a visual from Startup Riders that uses data from Sequoia Capital and Y Combinator. My takeaway is not the intent of the visual — there is a considerably bigger opportunity and market in the automating of the work and advisory itself than selling tools to those same businesses.

Indeed, Sequoia Capital went on to say: **'For every $1 spent on software, $6 is spent on services'**. This massive opportunity is going to be the fundamental driver for companies shifting their focus to Agentic AI.

To help provide context with an example of a company that has transitioned from a SaaS model to 'Agent-Led' efficiency is best illustrated by Klarna. By embedding a task-specific AI agent into customer operations, they fundamentally took over the work, replacing the equivalent of 700 full-time manual roles. Software companies will be building these type of agents rather than just building customer support apps predicated upon user seats.

**"The average time of resolution of a customer service chat is about 11 minutes. And when we move to AI, it's two minutes."** — Sebastian Siemiatkowski, Klarna CEO

The financial impact is staggering; Klarna reported an annual profit improvement of approximately $60 million.

This is because the primary cost in virtually every company is employees. While the traditional SaaS model could maybe reduce employee costs by 10–20% through automations here and there, the agentic model flips the ratio entirely. In Klarna's case 66% of work is now automated by agents; hence the massive increase in profit.

It is not just the disruptors, however.

Salesforce, the company that practically invented the per-seat SaaS model, is now disrupting itself. CEO Marc Benioff recently revealed they have reduced their own support headcount by 4,000 people, replacing them with an 'unlimited workforce' of AI agents.

**"There were more than 100 million leads that we have not called back at Salesforce in the last 26 years because we have not had enough people. But we now have an agentic sales that is calling back every person that contacts us."** — Marc Benioff

## The SaaS Model vs. The Agentic Reality

To understand why Benioff is so bullish, we have to look at the underlying math even when operating at much smaller scales.

Imagine a typical team that needs 10 staff costing £500,000 a year to handle case work being received and, at £3,000 per user, they have a £30,000 SaaS case management app cost. The total cost to the organisation for this team and the software in use is £530,000.

In this scenario, the SaaS app is little more than a pretty, and expensive, Excel spreadsheet; it digitises the record, but it does not digitise the work.

In an Agent-led model, agents are the primary users. The work is mostly done by the agents, while two higher-paid "AI Monitoring" staff replace the ten original admin roles. Even if the AI platform costs over three times the price of the legacy SaaS app, the saving is still approximately £250,000, representing a significant reduction in costs. Like the Salesforce example, that could be 5 staff doing revenue generation or more strategic activities.

Furthermore, the capacity to process work scales extraordinarily better; there is no onboarding, no fixed working hours, and extra parallel agents can be spun up instantly during peaks of activity. This is the shift from linear scaling to exponential value.

## Case Study: CaseTracker x Octavia AI

For context closer to home, about 18 months ago, we realised this transition was happening and wanted to get ahead of the curve. In Summer 2025, we moved our product CaseTracker into Agent-Augmented SaaS with the addition of our Octavia AI 'Complaint Agent'.

Our goal was to:

- Create a compelling conversational front end with unrivalled UX
- Deliver proactive prevention as well as automation
- Provide it with an engine to integrate to multiple line of business apps
- Provide it with an engine to use any of the frontier and open source AI Models
- Design and configure the infrastructure to effectively deliver effective data governance guardrails needed in the public sector

And, in Q1 2026 we now have multiple customers live, and going live, on what is the first complaint agent (ever?) for the public sector.

## Phase Two: Agent First

Currently, our case management app is used by over 3,000 users daily. My expectation, as Octavia is used by more and more customers, is that this number will increase at a much slower rate and ultimately decline. In an Agent-Led world, a decline in active 'human' users is actually a success metric as it conveys increase in agents.

The complexity of Phase Two is significant but certainly not insurmountable. Which is the shift to Agent First. If an agent like Octavia can consume data from all the housing apps, for example, it is capable of carrying out all investigative work and preparing all responses too. With Octavia doing nearly all the work, officers will have limited to no need to administer case work.

This frees officers from the drudgery of data entry; it allows them to focus on the high-complexity cases that require genuine human empathy and judgment, ensuring that technology handles the volume while people handle the value. They simply receive a daily report of the activities that have taken place and perform quality assurance on the automated work.

The software becomes invisible because the work it once tracked has been digitised. We are moving from a world where we measure "Time in Tool" to one where we measure "Outcome Achievement".

## The Three Pillars of an AI-First Company

Having been through this in the past 18 months, and are still evolving today, I thought it would be useful to share what I think the transition to AI-first company demands.

It is a complete overhaul of three core areas:

1. **Building for Agents**: We must build products that assume the primary user is an AI agent, not a human clicking buttons.
2. **Upskilling for Governance**: Teams must transition from "doers" to "governors," understanding how to manage and audit AI outputs.
3. **Agentic Operations**: Overhauling DevOps, ProdOps, and RevOps to reflect an agentic reality. If you have agents automating internal day-to-day operations, you gain the "muscle memory" required to build agent-first products for your customers.

## The Evolution of the Tech Stack: Agentic Operations

While the tools you use to run your business are much less important than the mindset of the staff operating/governing them, to understand your position 'on the loop', it helps to understand your existing stack and their agent-augmented/agent-led equivalents.

### Product & Strategy

- **Traditional SaaS**: Productboard (Manual feedback logging)
- **Agent-Augmented**: Canny Autopilot (Automated analysis of feedback across channels)
- **Agent-Led**: Vee (Autonomous GTM alignment), Cycle App, acquired by Atlassian (Various Product agents)

### Sales & Growth

- **Traditional SaaS**: HubSpot (A database of leads)
- **Agent-Augmented**: Attio (Ask Attio)
- **Agent-Led**: 11x (An autonomous SDR that researches and books meetings independently)

### Customer Support

- **Traditional SaaS**: Zendesk (A window into a pile of tickets)
- **Agent-Augmented**: Zendesk AI (Suggesting responses for humans)
- **Agent-Led**: Fin (Complete automation of complex queries)

While identifying these tools is a critical first step, the true challenge for you is not just the implementation of technology; it is the fundamental shift in how that technology is managed. Simply swapping a legacy tool for an agentic equivalent will fail if the organisation remains trapped in a SaaS mindset of "clicks and seats".

This is where the transition from "in the loop" to "on the loop" becomes your mandate. The goal is not to give humans better tools to do the work; it is to build a system where agents do the work, and humans govern the system.

## The Strategic Imperative: Orchestrating the Outcome

In conclusion, the shift from SaaS to Agent-Led economics is not merely a software upgrade; it is a fundamental redefinition of the "worker" in your organisation.

We are moving from a world of capacity constraints, where growth required a linear increase in headcount, to a world of capability abundance, where growth is limited only by the quality of your agents and the rigour of your governance.

Being "on the loop" is an active leadership choice, not a passive observation of technology. As the CEO or leader of a business, your role is no longer to ensure your teams are using their tools effectively; instead, your role is to ensure your agents are delivering the outcomes your customers demand.

The transition to an agentic reality will be uncomfortable for many, particularly those whose value is currently tied to "doing" rather than "governing". However, as the research from Accenture and BCG suggests, the dividends for those who lead this change are significant.

If you find yourself still measuring "Time in Tool" or "User Seats" as a proxy for value, you are likely still in the SaaS era and mindset. To move to the Agentic era, you must start measuring what matters; the speed, accuracy, cost and scalability of the work itself.

Software finished eating the world some time ago; now, it is finishing the job by digesting the work itself. The question is not whether your organisation will use agents, but whether you will be the one orchestrating them, or the one left wondering where your users went.

Every SaaS app has an agentic equivalent; will you be on or off "the loop"?`,
  },
  'the-interface-everything': {
    title: 'The Interface Everything',
    author: 'John McMahon',
    readTime: 5,
    category: 'signals',
    categoryLabel: 'Thought Leadership',
    content: `## The Disappearing Interface

We are approaching a moment where the traditional concept of a software interface — buttons, forms, dashboards, navigation menus — begins to dissolve.

## From Screens to Conversations

The first generation of software gave us command lines. The second gave us graphical interfaces. The third gave us mobile apps. Each generation made software more accessible by reducing the cognitive load required to interact with it.

The next generation eliminates the interface entirely. Or rather, it makes the interface whatever is most natural for the task at hand — a conversation, a notification, a document that writes itself.

## The Implications for Enterprise Software

Enterprise software has historically been designed around workflows — structured sequences of screens and forms that guide users through business processes. But most of these workflows exist because the software couldn't figure out what the user wanted on its own.

When AI can infer intent from context, the workflow becomes invisible:

- Instead of navigating to a CRM, filtering contacts, and building a list, you say "find me the 50 accounts most likely to expand this quarter"
- Instead of opening a reporting tool, selecting dimensions, and configuring charts, you ask "what drove the pipeline dip last month?"
- Instead of logging into five different tools to prepare for a meeting, the system assembles a briefing automatically based on your calendar

## The Interface as Intelligence

The new interface isn't a screen — it's an intelligence layer that sits between the user and every system in their stack. It:

- **Observes**: Monitors what you're doing and what's changing in your environment
- **Anticipates**: Predicts what you'll need before you ask for it
- **Acts**: Executes on your behalf when confidence is high enough
- **Reports**: Surfaces results and exceptions that require your attention

## What This Means for Product Design

Product designers are shifting from "how do we guide the user through this process?" to "how do we make this process invisible?" The best interface is no interface at all.

## Conclusion

The interface everything isn't about better design. It's about making software so intelligent that the interface becomes whatever the moment demands — sometimes a canvas, sometimes a conversation, sometimes silence.

The companies that understand this will build the next generation of enterprise software. The ones that don't will wonder why their beautifully designed dashboards are gathering dust.`,
  },
  'generative-ai-product-management': {
    title: 'Generative AI in Product Management',
    author: 'John McMahon',
    readTime: 6,
    category: 'signals',
    categoryLabel: 'Thought Leadership',
    content: `## The PM's New Toolkit

Generative AI isn't replacing product managers. It's giving them superpowers they didn't know they needed.

## Beyond Feature Requests

The traditional PM workflow — collect feedback, prioritise features, write specs, coordinate development — is ripe for augmentation. Not because PMs are bad at it, but because the volume of inputs has outgrown human processing capacity.

A modern B2B product receives signals from:
- Customer support tickets (hundreds per week)
- Sales call recordings (dozens per day)
- Competitive product changes (continuous)
- Market analyst reports (quarterly but voluminous)
- Usage analytics (real-time, overwhelming)

No human can synthesise all of this. But an AI-augmented PM can.

## Five Transformative Applications

### 1. Automated Feedback Synthesis
Instead of manually tagging and categorising customer feedback, AI agents continuously process support tickets, call transcripts, and NPS responses — surfacing themes, detecting urgency, and mapping requests to existing roadmap items.

### 2. Competitive Intelligence on Autopilot
Agents monitor competitor websites, product changelogs, job postings, and social media — generating weekly intelligence briefs that highlight strategic moves and potential threats.

### 3. PRD Generation
Given a validated problem statement and relevant context (customer quotes, usage data, competitive landscape), AI can draft a product requirements document that captures 80% of what a PM would write — leaving the PM to focus on the strategic 20%.

### 4. Launch Readiness Assessment
Before a feature ships, agents can automatically assess launch readiness by checking: Is the documentation complete? Are sales materials updated? Has the messaging been approved? Are support teams trained?

### 5. Outcome Prediction
By correlating historical feature launches with business metrics, AI can predict the likely impact of a proposed feature — helping PMs prioritise with data rather than intuition.

## The Human Element

The PM's role doesn't diminish in this model — it elevates. When routine analysis and documentation are handled by agents, PMs can focus on:

- **Customer empathy**: Spending more time with users, not spreadsheets
- **Strategic thinking**: Connecting product decisions to business outcomes
- **Cross-functional leadership**: Aligning teams around shared objectives
- **Innovation**: Exploring adjacent opportunities that data alone won't reveal

## The Risk of Not Adopting

PMs who resist AI augmentation won't be replaced by AI. They'll be replaced by PMs who use AI — and produce 5x the strategic output with half the operational overhead.

## Conclusion

Generative AI in product management isn't about automation. It's about amplification. The best PMs will be those who learn to work alongside AI agents — directing their intelligence while focusing their own efforts on the irreplaceable human elements of product leadership.`,
  },
  'cursor-cloud-agent': {
    title: 'Cursor Cloud Agent: Autonomous Development Intelligence',
    author: 'John McMahon',
    readTime: 5,
    category: 'roadmap',
    categoryLabel: 'Roadmap',
    content: `## The Vision

Cursor Cloud represents the next frontier in Vee's integration ecosystem — connecting autonomous coding intelligence directly to the GTM alignment engine.

## What It Enables

When Cursor Cloud connects to Vee, engineering execution becomes visible to the entire organisation in real-time:

- **Automatic sprint intelligence**: Vee agents monitor code changes and pull requests, detecting when features are approaching completion
- **Launch trigger automation**: When a feature branch merges to main, downstream GTM agents activate — updating sales materials, generating release notes, and notifying customer success teams
- **Technical debt visibility**: Product and engineering leaders gain shared visibility into the balance between feature delivery and platform health

## The Architecture

The integration operates through Cursor's cloud API, enabling:

1. Repository monitoring across multiple codebases
2. Commit and PR analysis using Vee's AI reasoning layer
3. Automatic mapping of code changes to product roadmap items
4. Real-time status propagation to the Vee context graph

## Why This Matters

The gap between "code shipped" and "market informed" is one of the most expensive delays in SaaS organisations. By connecting the development environment directly to the GTM engine, Vee eliminates this latency entirely.

Engineering teams code. Vee handles the rest.`,
  },
  'linkedin-integration': {
    title: 'LinkedIn Integration: Social Intelligence at Scale',
    author: 'John McMahon',
    readTime: 5,
    category: 'roadmap',
    categoryLabel: 'Roadmap',
    content: `## The Opportunity

LinkedIn is the largest professional network in the world — and one of the most underutilised data sources in B2B go-to-market. Vee's LinkedIn integration changes that.

## What It Enables

### Outbound Intelligence
Agents can monitor prospect activity on LinkedIn — job changes, content engagement, company announcements — and trigger personalised outreach sequences based on real-time signals.

### Thought Leadership Distribution
Content generated by Vee agents (battle cards, market analysis, trend reports) can be automatically formatted and scheduled for LinkedIn publication, maintaining a consistent executive presence without manual effort.

### Social Listening
Monitor industry conversations, competitor mentions, and market sentiment across LinkedIn's professional community. Surface relevant discussions to the right teams at the right time.

### Recruiting Signals
Detect when competitors are hiring aggressively in specific functions — a leading indicator of strategic pivots that should inform competitive positioning.

## The Integration Model

Vee's LinkedIn integration operates through a combination of:

1. LinkedIn's official API for content publishing and company data
2. Enrichment partners for contact-level intelligence
3. Vee's AI layer for signal interpretation and action recommendation

## Privacy & Compliance

All LinkedIn integration features operate within LinkedIn's terms of service and applicable data protection regulations. Data is processed through Vee's secure context graph with full audit trail visibility.

## Impact

For GTM teams, LinkedIn integration transforms a manual, time-intensive channel into an automated intelligence source — surfacing buyer signals, distributing content, and monitoring market dynamics without requiring team members to scroll through feeds.`,
  },
};

export default function ArticlePage() {
  const { category, slug } = useParams<{ category: string; slug: string }>();
  const article = slug ? ARTICLES[slug] : undefined;

  if (!article) {
    return (
      <div className="min-h-screen bg-background font-jakarta flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">Article not found</h1>
          <Link to="/horizons" className="text-primary hover:underline text-sm">← Back to Horizons</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background font-jakarta antialiased">
      <SEO
        title={article.title}
        description={`${article.categoryLabel} · ${article.readTime} min read by ${article.author}`}
        canonicalPath={`/horizons/${slug}`}
        ogType="article"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: article.title,
          author: { '@type': 'Person', name: article.author },
          articleSection: article.categoryLabel,
          publisher: { '@type': 'Organization', name: 'Vee', url: 'https://veehq.com' },
        }}
      />
      <PublicHeader />

      {/* ── Full-width dark hero with title overlaid ──────────────────────── */}
      <div data-header-theme="dark" className="relative w-full" style={{ height: '60vh', minHeight: 360 }}>
        {/* Dark placeholder — swap for a real image when ready */}
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(135deg, #0c0c1d 0%, #0c0c1d 40%, #0c0c1d 70%, #0c0c1d 100%)',
          }}
        />
        {/* Subtle noise texture */}
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E")`,
          }}
        />

        {/* Text — centered */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 sm:px-10 max-w-4xl mx-auto w-full">
          <p className="text-corp-violet-white/40 text-xs uppercase tracking-widest font-semibold mb-4">
            Horizons&nbsp;/&nbsp;{article.categoryLabel}
          </p>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-corp-violet-white leading-tight max-w-3xl">
            {article.title}
          </h1>
          {/* Author + reading time */}
          <div className="flex items-center justify-center gap-2.5 mt-6 text-corp-violet-white/60 text-sm">
            <span className="flex items-center justify-center w-7 h-7 rounded-full bg-white/10 text-corp-violet-white text-xs font-bold shrink-0">
              {article.author.split(' ').map(n => n[0]).join('')}
            </span>
            <a
              href={article.authorLinkedIn ?? 'https://www.linkedin.com/in/johnmcmahon2/'}
              target="_blank"
              rel="noopener noreferrer"
              className="text-corp-violet-white/80 hover:text-corp-violet-white transition-colors font-medium"
            >
              {article.author}
            </a>
            <span className="text-corp-violet-white/30">·</span>
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {article.readTime} min read
            </span>
          </div>
        </div>
      </div>

      {/* ── Article body ─────────────────────────────────────────────────── */}
      <article data-header-theme="light" className="max-w-3xl mx-auto px-4 sm:px-6 pt-12 pb-20">
        <Link
          to="/horizons"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-10"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Horizons
        </Link>

        <div className="prose prose-neutral dark:prose-invert max-w-none text-foreground prose-headings:text-foreground prose-headings:font-bold prose-p:text-muted-foreground prose-p:leading-relaxed prose-li:text-muted-foreground prose-strong:text-foreground prose-h2:text-xl prose-h2:mt-10 prose-h2:mb-4 prose-h3:text-lg prose-h3:mt-8 prose-h3:mb-3">
          {renderMarkdown(article.content)}
        </div>
      </article>
    </div>
  );
}

