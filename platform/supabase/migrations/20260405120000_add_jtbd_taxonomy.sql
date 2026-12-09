-- Migration: Add JTBD (Jobs-To-Be-Done) taxonomy columns to star_library
-- Two columns: jtbd_intent (commercial outcome) and jtbd_role (GTM persona)

ALTER TABLE public.star_library
  ADD COLUMN IF NOT EXISTS jtbd_intent text,
  ADD COLUMN IF NOT EXISTS jtbd_role text;

-- ── Backfill all agents with JTBD taxonomy ──────────────────────────────────

-- mkt_001 ICP Refinement Analyst
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Product & Marketing' WHERE agent_id = 'mkt_001';
-- mkt_002 Value Map Enricher
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'mkt_002';
-- mkt_003 Job Role & Hierarchy Mapper
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'mkt_003';
-- mkt_004 Technographic Research Agent
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'mkt_004';
-- mkt_005 Competitor Intelligence Tracker
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Product & Marketing' WHERE agent_id = 'mkt_005';
-- mkt_006 Company News Monitor
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'mkt_006';
-- mkt_007 Funding & IPO Research Agent
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'mkt_007';
-- mkt_008 Industry News Synthesizer
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Executive Leadership' WHERE agent_id = 'mkt_008';
-- mkt_009 Employee Size & Growth Tracker
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'mkt_009';
-- mkt_010 Job Change & Executive Tracker
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'mkt_010';
-- mkt_011 Partnership & Alliance Scout
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Executive Leadership' WHERE agent_id = 'mkt_011';
-- mkt_012 Conference & Event Prospector
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'mkt_012';
-- mkt_013 Patent & IP Intelligence
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Executive Leadership' WHERE agent_id = 'mkt_013';
-- mkt_014 Office Location & Expansion Mapper
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'mkt_014';
-- mkt_015 Email Signature Enricher
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'mkt_015';
-- mkt_016 Contact Status & Preference Agent
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'mkt_016';
-- mkt_017 MEDDICC Framework Enricher
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'mkt_017';
-- mkt_018 SPICED Methodology Enricher
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'mkt_018';
-- mkt_019 BANT Qualification Gatekeeper
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'mkt_019';
-- mkt_020 Challenger Sales Insight Generator
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'mkt_020';
-- mkt_021 Sandler Sales Methodology Enricher
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'mkt_021';

-- sls_001 Pipeline Review Prep Analyst
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'sls_001';
-- sls_002 Ghosted Pipeline Reviver
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'sls_002';
-- sls_003 Gap Selling Problem Identifier
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'sls_003';
-- sls_004 Discovery Insight Aggregator
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'sls_004';
-- sls_005 Activity Summary & Engagement Profiler
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'sls_005';
-- sls_006 Account Plan Blueprint Generator
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'sls_006';
-- sls_007 Duplicate Detector & Merger
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'sls_007';
-- sls_008 Governance & Compliance Monitor
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'sls_008';
-- sls_009 Competitive Intel Striker
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Product & Marketing' WHERE agent_id = 'sls_009';
-- sls_010 The Expansion Scout
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'sls_010';
-- sls_011 The ABM Hunter
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'sls_011';
-- sls_012 Meeting Preparation Briefer
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'sls_012';
-- sls_013 Meeting Follow-up Orchestrator
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'sls_013';
-- sls_014 Forecasting Meeting Synthesizer
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'sls_014';
-- sls_015 Account Health & Sentiment Scorer
UPDATE public.star_library SET jtbd_intent = 'Protect & Retain Customers', jtbd_role = 'Customer Experience' WHERE agent_id = 'sls_015';
-- sls_016 Win/Loss Pattern Analyzer
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Product & Marketing' WHERE agent_id = 'sls_016';
-- sls_017 Daily Sales Intelligence Brief
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'sls_017';
-- sls_018 Deal Desk Operations Auditor
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'sls_018';
-- sls_019 The Inbound Red Carpet
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'sls_019';
-- sls_020 The Champion Tracker
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'sls_020';
-- sls_021 Territory Planning Optimizer
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'sls_021';
-- sls_022 Sales Handover Contextualizer
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'sls_022';

-- prd_001 The Deal Autopsy
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Product & Marketing' WHERE agent_id = 'prd_001';
-- prd_002 PRD Drafter
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Product & Marketing' WHERE agent_id = 'prd_002';
-- prd_003 Product Feature Request Centralizer
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Product & Marketing' WHERE agent_id = 'prd_003';
-- prd_004 Voice of the Customer Trend Analyzer
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Product & Marketing' WHERE agent_id = 'prd_004';
-- prd_005 Roadmap Alignment & Strategy Assistant
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Product & Marketing' WHERE agent_id = 'prd_005';
-- prd_006 Duplicate Feature Request Detector
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Product & Marketing' WHERE agent_id = 'prd_006';
-- prd_007 Customer Impact Data Prioritizer
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Product & Marketing' WHERE agent_id = 'prd_007';
-- prd_008 Product Launch Opportunity Monitor
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Product & Marketing' WHERE agent_id = 'prd_008';
-- prd_009 Feature Adoption Usage Pattern Analyst
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Product & Marketing' WHERE agent_id = 'prd_009';
-- prd_010 Product Capability Knowledge Base Updater
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Product & Marketing' WHERE agent_id = 'prd_010';
-- prd_011 Integration Request Dev Prioritizer
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Product & Marketing' WHERE agent_id = 'prd_011';
-- prd_012 Product Strategy & Vision Sync
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Product & Marketing' WHERE agent_id = 'prd_012';
-- prd_013 Competitive Battlecard Roadmap Linker
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Product & Marketing' WHERE agent_id = 'prd_013';
-- prd_014 Beta Program Participant Recruiter
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Product & Marketing' WHERE agent_id = 'prd_014';
-- prd_015 Pricing & Packaging Strategy Modeler
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Executive Leadership' WHERE agent_id = 'prd_015';
-- prd_016 Executive Product Health Digest
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Executive Leadership' WHERE agent_id = 'prd_016';
-- prd_017 Feature Deprecation Risk Assessor
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Product & Marketing' WHERE agent_id = 'prd_017';
-- prd_018 User Journey Friction Mapper
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Product & Marketing' WHERE agent_id = 'prd_018';
-- prd_019 Compliance & Security Feature Auditor
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Executive Leadership' WHERE agent_id = 'prd_019';
-- prd_020 Customer Feedback Sentiment Heatmap
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Product & Marketing' WHERE agent_id = 'prd_020';
-- prd_021 Post-Launch Success Metric Evaluator
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Product & Marketing' WHERE agent_id = 'prd_021';
-- prd_022 Cross-Functional Product Standup Bot
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Product & Marketing' WHERE agent_id = 'prd_022';

-- eng_001 Code-to-Customer Traceability Linker
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Customer Experience' WHERE agent_id = 'eng_001';
-- eng_002 PRD to User Story Breakdown Engine
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Product & Marketing' WHERE agent_id = 'eng_002';
-- eng_003 Bug Ticket Triage & Labeling Agent
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Product & Marketing' WHERE agent_id = 'eng_003';
-- eng_004 Duplicate Engineering Issue Detector
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Product & Marketing' WHERE agent_id = 'eng_004';
-- eng_005 Automated Release Note Generator
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Product & Marketing' WHERE agent_id = 'eng_005';
-- eng_006 Engineering Capacity & Sprint Predictor
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Product & Marketing' WHERE agent_id = 'eng_006';
-- eng_007 Customer Support to Bug Escalator
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Product & Marketing' WHERE agent_id = 'eng_007';
-- eng_008 Sentry Alert to Ticket Converter
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Product & Marketing' WHERE agent_id = 'eng_008';
-- eng_009 Technical Debt Backlog Quantifier
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Product & Marketing' WHERE agent_id = 'eng_009';
-- eng_010 Sprint Retrospective Insights Compiler
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Product & Marketing' WHERE agent_id = 'eng_010';
-- eng_011 Code Review & Quality Scoring Agent
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Product & Marketing' WHERE agent_id = 'eng_011';
-- eng_012 Architecture Decision Record Logger
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Product & Marketing' WHERE agent_id = 'eng_012';
-- eng_013 Security Vulnerability Fast-Track Router
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Product & Marketing' WHERE agent_id = 'eng_013';
-- eng_014 API Documentation Auto-Updater
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Product & Marketing' WHERE agent_id = 'eng_014';
-- eng_015 QA Test Case Generator
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Product & Marketing' WHERE agent_id = 'eng_015';
-- eng_016 Engineering ROI & Allocation Mapper
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Executive Leadership' WHERE agent_id = 'eng_016';
-- eng_017 Incident Post-Mortem (RCA) Drafter
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Product & Marketing' WHERE agent_id = 'eng_017';
-- eng_018 Developer Environment Provisioning Bot
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Product & Marketing' WHERE agent_id = 'eng_018';
-- eng_019 Cross-System Status Synchronizer
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Product & Marketing' WHERE agent_id = 'eng_019';
-- eng_020 Sales Deal Unblocker Notifier
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'eng_020';
-- eng_021 Daily Engineering Standup Aggregator
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Product & Marketing' WHERE agent_id = 'eng_021';

-- ast_001 Dynamic QBR Deck Builder
UPDATE public.star_library SET jtbd_intent = 'Protect & Retain Customers', jtbd_role = 'Customer Experience' WHERE agent_id = 'ast_001';
-- ast_002 Personalized AI Video SDR
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'ast_002';
-- ast_003 Bespoke Sales Pitch Deck Architect
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'ast_003';
-- ast_004 Multilingual Voiceover Translator
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Product & Marketing' WHERE agent_id = 'ast_004';
-- ast_005 Automated Case Study Video Producer
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Product & Marketing' WHERE agent_id = 'ast_005';
-- ast_006 Post-Meeting Recap Video Synthesizer
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'ast_006';
-- ast_007 RFP Response Document Packager
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'ast_007';
-- ast_008 Sales Enablement Training Module Creator
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'ast_008';
-- ast_009 Podcast Exec Summary Audio Generator
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Executive Leadership' WHERE agent_id = 'ast_009';
-- ast_010 Custom Pricing & Proposal PDF Generator
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'ast_010';
-- ast_011 Objection Handling Roleplay Audio Sim
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'ast_011';
-- ast_012 Social Media Carousel & Infographic
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Product & Marketing' WHERE agent_id = 'ast_012';
-- ast_013 Automated Welcome Voicemail Drop
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'ast_013';
-- ast_014 Webinar Teaser Trailer Generator
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Product & Marketing' WHERE agent_id = 'ast_014';
-- ast_015 Customer Testimonial Audio Enhancer
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Product & Marketing' WHERE agent_id = 'ast_015';
-- ast_016 Churn Re-engagement Personalized Video
UPDATE public.star_library SET jtbd_intent = 'Protect & Retain Customers', jtbd_role = 'Customer Experience' WHERE agent_id = 'ast_016';
-- ast_017 Product Feature Matrix PDF Auto-Updater
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Product & Marketing' WHERE agent_id = 'ast_017';
-- ast_018 VIP Holiday Greeting Video Scaler
UPDATE public.star_library SET jtbd_intent = 'Protect & Retain Customers', jtbd_role = 'Customer Experience' WHERE agent_id = 'ast_018';
-- ast_019 Interactive Support FAQ Video Library
UPDATE public.star_library SET jtbd_intent = 'Protect & Retain Customers', jtbd_role = 'Customer Experience' WHERE agent_id = 'ast_019';
-- ast_020 Sales Playbook Visual Slide Deck
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'ast_020';

-- cs_001 The Revenue Sentinel
UPDATE public.star_library SET jtbd_intent = 'Protect & Retain Customers', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'cs_001';
-- cs_002 Onboarding Automation Tracker
UPDATE public.star_library SET jtbd_intent = 'Protect & Retain Customers', jtbd_role = 'Customer Experience' WHERE agent_id = 'cs_002';
-- cs_003 Health Score Monitoring & Alerting
UPDATE public.star_library SET jtbd_intent = 'Protect & Retain Customers', jtbd_role = 'Customer Experience' WHERE agent_id = 'cs_003';
-- cs_004 Churn Prediction & Escalation Agent
UPDATE public.star_library SET jtbd_intent = 'Protect & Retain Customers', jtbd_role = 'Customer Experience' WHERE agent_id = 'cs_004';
-- cs_005 Support Ticket Triage & Routing
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Customer Experience' WHERE agent_id = 'cs_005';
-- cs_006 Product Usage Insights Analyst
UPDATE public.star_library SET jtbd_intent = 'Protect & Retain Customers', jtbd_role = 'Customer Experience' WHERE agent_id = 'cs_006';
-- cs_007 Renewal Management Preparer
UPDATE public.star_library SET jtbd_intent = 'Protect & Retain Customers', jtbd_role = 'Customer Experience' WHERE agent_id = 'cs_007';
-- cs_008 Support-to-Engineering Escalation Bridge
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Product & Marketing' WHERE agent_id = 'cs_008';
-- cs_009 VIP Account Anomaly Detector
UPDATE public.star_library SET jtbd_intent = 'Protect & Retain Customers', jtbd_role = 'Customer Experience' WHERE agent_id = 'cs_009';
-- cs_010 Automated Knowledge Base Gap Filler
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Customer Experience' WHERE agent_id = 'cs_010';
-- cs_011 Automated SLA Warning System
UPDATE public.star_library SET jtbd_intent = 'Protect & Retain Customers', jtbd_role = 'Customer Experience' WHERE agent_id = 'cs_011';
-- cs_012 Downtime Mass Communicator
UPDATE public.star_library SET jtbd_intent = 'Protect & Retain Customers', jtbd_role = 'Customer Experience' WHERE agent_id = 'cs_012';
-- cs_013 Support Ticket Executive Summarizer
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Executive Leadership' WHERE agent_id = 'cs_013';
-- cs_014 Custom Implementation SOW Drafter
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'cs_014';
-- cs_015 Survey Promoter & CSAT Collector
UPDATE public.star_library SET jtbd_intent = 'Protect & Retain Customers', jtbd_role = 'Customer Experience' WHERE agent_id = 'cs_015';
-- cs_016 Renewal Contract Discrepancy Auditor
UPDATE public.star_library SET jtbd_intent = 'Protect & Retain Customers', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'cs_016';
-- cs_017 Integration Failure Detective
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Customer Experience' WHERE agent_id = 'cs_017';
-- cs_018 Knowledge Base Translation Synchronizer
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Customer Experience' WHERE agent_id = 'cs_018';
-- cs_019 End-of-Year Customer Wrap-Up Creator
UPDATE public.star_library SET jtbd_intent = 'Protect & Retain Customers', jtbd_role = 'Customer Experience' WHERE agent_id = 'cs_019';
-- cs_020 Support Shift Handover Compiler
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Customer Experience' WHERE agent_id = 'cs_020';
-- cs_021 License Utilization Optimizer
UPDATE public.star_library SET jtbd_intent = 'Protect & Retain Customers', jtbd_role = 'Customer Experience' WHERE agent_id = 'cs_021';
-- cs_022 Implementation Delay Escalator
UPDATE public.star_library SET jtbd_intent = 'Protect & Retain Customers', jtbd_role = 'Customer Experience' WHERE agent_id = 'cs_022';

-- fin_001 Agentic Subscription Upseller
UPDATE public.star_library SET jtbd_intent = 'Grow Revenue & Pipeline', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'fin_001';
-- fin_002 Real-Time Payment Failure Router
UPDATE public.star_library SET jtbd_intent = 'Protect & Retain Customers', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'fin_002';
-- fin_003 Dispute & Chargeback Defender
UPDATE public.star_library SET jtbd_intent = 'Protect & Retain Customers', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'fin_003';
-- fin_004 Automated Dunning Sequence Orchestrator
UPDATE public.star_library SET jtbd_intent = 'Protect & Retain Customers', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'fin_004';
-- fin_005 Invoice Discrepancy Auditor
UPDATE public.star_library SET jtbd_intent = 'Protect & Retain Customers', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'fin_005';
-- fin_006 Proration & Refund Calculator
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'fin_006';
-- fin_007 Revenue Recognition Categorizer
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'fin_007';
-- fin_008 Large Transaction Executive Alert
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Executive Leadership' WHERE agent_id = 'fin_008';
-- fin_009 Tax Exemption Verification Agent
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'fin_009';
-- fin_010 Daily Financial Reconciliation Brief
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Executive Leadership' WHERE agent_id = 'fin_010';
-- fin_011 High-Risk Fraud Transaction Flags
UPDATE public.star_library SET jtbd_intent = 'Protect & Retain Customers', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'fin_011';
-- fin_012 Billing Contact Auto-Updater
UPDATE public.star_library SET jtbd_intent = 'Protect & Retain Customers', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'fin_012';
-- fin_013 Contract Auto-Renewal Enforcer
UPDATE public.star_library SET jtbd_intent = 'Protect & Retain Customers', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'fin_013';

-- exe_001 Board Readiness Agent
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Executive Leadership' WHERE agent_id = 'exe_001';
-- exe_002 Self-Healing Wiki Updater
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Product & Marketing' WHERE agent_id = 'exe_002';
-- exe_003 Employee Onboarding Journey Builder
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Executive Leadership' WHERE agent_id = 'exe_003';
-- exe_004 Meeting Transcript to Task Router
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Product & Marketing' WHERE agent_id = 'exe_004';
-- exe_005 Company All-Hands Slide Auto-Populator
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Executive Leadership' WHERE agent_id = 'exe_005';
-- exe_006 Cross-Department Goal (OKR) Tracker
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Executive Leadership' WHERE agent_id = 'exe_006';
-- exe_007 Vendor Contract Renewal Monitor
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Executive Leadership' WHERE agent_id = 'exe_007';
-- exe_008 Slack Thread Decision Extractor
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Product & Marketing' WHERE agent_id = 'exe_008';
-- exe_009 Daily Operations Command Center Update
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Executive Leadership' WHERE agent_id = 'exe_009';
-- exe_010 Cross-Timezone Summary Bot
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Executive Leadership' WHERE agent_id = 'exe_010';
-- exe_011 Executive Event Briefer
UPDATE public.star_library SET jtbd_intent = 'Optimise Operations', jtbd_role = 'Executive Leadership' WHERE agent_id = 'exe_011';
-- exe_012 GTM Strategy Compiler
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Executive Leadership' WHERE agent_id = 'exe_012';
-- exe_013 Sales Enablement Content Auditor
UPDATE public.star_library SET jtbd_intent = 'Align Product & Strategy', jtbd_role = 'Sales & Revenue' WHERE agent_id = 'exe_013';

-- Create indexes for filtering performance
CREATE INDEX IF NOT EXISTS idx_star_library_jtbd_intent ON public.star_library (jtbd_intent);
CREATE INDEX IF NOT EXISTS idx_star_library_jtbd_role ON public.star_library (jtbd_role);
