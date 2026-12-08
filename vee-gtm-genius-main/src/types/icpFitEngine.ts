// ICP Fit Engine — canonical type model.
//
// This is the agent-readable, evidence-aware shape that every ICP Fit Engine
// screen and downstream agent consumes. Mirrors PRD §7 (Data Model).

export type ConfidenceBand = 'high' | 'medium' | 'low';
export type EvidenceClassification = 'direct' | 'indirect' | 'model_based' | 'user_provided' | 'assumed';
export type EvidenceStrength = 'strong' | 'moderate' | 'weak';
export type FieldPriority = 'high' | 'medium' | 'low';
export type ICPStatus = 'active' | 'draft' | 'needs_review';
export type RecommendedAction = 'no_change' | 'minor_update' | 'major_update' | 'create_variant' | 'human_review';
export type ChangeType =
  | 'add'
  | 'remove'
  | 'narrow'
  | 'broaden'
  | 'reweight'
  | 'confidence_up'
  | 'confidence_down';

export interface ICPField {
  id: string;
  name: string;
  value: string | string[];
  priority: FieldPriority;
  confidence: number; // 0–1
  evidenceType: EvidenceClassification;
  evidenceCount: number;
  reasoning: string;
  sourceReferences: string[];
  locked?: boolean;
  userOverride?: boolean;
}

export type ICPSectionType =
  | 'firmographics'
  | 'technographics'
  | 'pain_motivation'
  | 'buying_committee'
  | 'buying_triggers'
  | 'disqualification'
  | 'competitive_alternatives'
  | 'channels_influence';

export interface ICPSection {
  id: string;
  type: ICPSectionType;
  title: string;
  summary: string;
  confidence: number; // 0–1
  completeness: number; // 0–1
  impactOnFitScore: number; // 0–1 — relative weight contribution
  fields: ICPField[];
  lastUpdated: string; // ISO
}

export interface ScoringDimension {
  name: string;
  weight: number; // 0–1
  currentScore: number; // out of maxScore
  maxScore: number;
  confidence: ConfidenceBand;
  evidenceSummary: string;
  positiveSignals: string[];
  negativeSignals: string[];
}

export interface ScoringModel {
  id: string;
  version: string;
  overallScore: number; // 0–100
  dimensions: ScoringDimension[];
  topPositiveSignals: string[];
  topNegativeSignals: string[];
  lastRecalculated: string;
}

export type EvidenceSourceType =
  | 'crm_closed_won'
  | 'crm_closed_lost'
  | 'website'
  | 'uploaded_doc'
  | 'connected_app'
  | 'enrichment'
  | 'manual'
  | 'market_research';

export interface EvidenceSource {
  id: string;
  type: EvidenceSourceType;
  name: string;
  recordCount: number;
  lastSynced: string;
}

export interface EvidenceItem {
  id: string;
  fieldId: string;
  sourceId: string;
  sourceType: EvidenceSourceType;
  sourceName: string;
  classification: EvidenceClassification;
  strength: EvidenceStrength;
  summary: string;
  confidenceContribution: number;
  conflicting?: boolean;
  freshness: number; // 0–1
}

export type AccountFitBand = 'excellent' | 'strong' | 'medium' | 'weak';

export interface MatchedAccount {
  id: string;
  name: string;
  segment: string;
  employeeRange: string;
  fitScore: number; // 0–100
  fitBand: AccountFitBand;
  topSignals: string[];
  recommendedAgent: string;
  status: 'ready' | 'needs_data' | 'in_progress' | 'pushed';
  priority: 'high' | 'medium' | 'low';
}

export interface PoweredAgent {
  id: string;
  name: string;
  category: 'targeting' | 'persona' | 'messaging' | 'sales' | 'ops' | 'analysis';
  description: string;
  fieldsUsed: string[];
  status: 'active' | 'available' | 'paused';
  expectedValue: string;
}

export interface NextAction {
  id: string;
  title: string;
  description: string;
  impact: 'high' | 'medium' | 'low';
  confidenceGain: number; // percent points
  recommendedNow: boolean;
  cta: string;
}

export interface DeltaChange {
  id: string;
  fieldPath: string;
  changeType: ChangeType;
  currentValue: string;
  proposedValue: string;
  reason: string;
  confidenceDelta: number;
  evidence: string[];
  requiresApproval: boolean;
}

export interface DeltaChangeSet {
  id: string;
  summary: string;
  recommendedAction: RecommendedAction;
  confidenceBefore: number; // 0–1
  confidenceAfter: number; // 0–1
  fitScoreBefore: number; // 0–100
  fitScoreAfter: number; // 0–100
  highFitAccountsBefore: number;
  highFitAccountsAfter: number;
  changes: DeltaChange[];
  detectedAt: string;
}

export interface ICPFitEngine {
  id: string;
  name: string;
  description: string;
  status: ICPStatus;
  version: string;
  confidenceScore: number; // 0–1
  marketFitScore: number; // 0–1
  completenessScore: number; // 0–1
  healthScore: number; // 0–1
  addressableAccounts: number;
  winRateUplift: number; // percent
  revenueInfluenced: number;
  agentsPowered: number;
  whatVeeLearned: string[];
  signalsTracked: number;
  dataFreshness: string;
  sourcesActive: number;
  modelVersion: string;
  sections: ICPSection[];
  scoringModel: ScoringModel;
  evidenceSources: EvidenceSource[];
  matchedAccounts: MatchedAccount[];
  agents: PoweredAgent[];
  nextActions: NextAction[];
  pendingDelta: DeltaChangeSet | null;
  lastRefreshed: string;
}

/** The path the user chose when starting from scratch (no evidence). */
export type AltStart = 'template' | 'manual' | null;

export interface CreateICPDraft {
  websiteUrl?: string;
  productUrl?: string;
  uploadedDocs: { name: string; size: number; type: string }[];
  /** Derived from `workspacePreferences.default_crm` + `useIntegrations`.
   *  PRD 0 collapses the previous hubspot/salesforce booleans into one. */
  crmConnected: boolean;
  /** Selected alternate-start path, if any. */
  altStart: AltStart;
  notes?: string;
  expectedConfidence: ConfidenceBand;
}
