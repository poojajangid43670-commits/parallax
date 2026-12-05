export type PageId =
  | 'landing'
  | 'dashboard'
  | 'new-analysis'
  | 'results'
  | 'intelligence'
  | 'clarification'
  | 'reply'
  | 'brief';

export type RequirementStatus = 'Confirmed' | 'Unclear' | 'Missing';

export type ClarificationStatus = 'Pending' | 'Asked' | 'Deferred';

export type AnalysisSourceMode = 'demo-illustrative' | 'api-verified' | 'api-fallback';

export interface ResolutionRecord {
  id: string;
  replyText: string;
  extractedEvidence: string | null;
  previousStatus: RequirementStatus;
  newStatus: RequirementStatus;
  timestamp: string;
  note: string;
}

export interface RequirementItem {
  id: string;
  name: string;
  category: string;
  status: RequirementStatus;
  evidence: string | null;
  vagueTerm: string | null;
  explanation: string;
  riskNote: string;
  ambiguity: number; // A (1-5)
  scopeImpact: number; // S (1-5)
  relativeEffort: number; // E (1-5)
  resolvedAt?: string;
  resolutionHistory?: ResolutionRecord[];
}

export interface ClarificationQuestion {
  id: string;
  requirementId: string;
  requirementName: string;
  question: string;
  whyItMatters: string;
  suggestedOptions: string[];
  status: ClarificationStatus;
  isCustom?: boolean;
}

export interface BriefDeliverable {
  id: string;
  text: string;
  completed: boolean;
  linkedRequirementId?: string;
}

export interface ProjectBrief {
  overview: string;
  deliverables: BriefDeliverable[];
  workingAssumptions: string[];
  lastUpdated: string;
}

export interface BackendSummaryCounts {
  Confirmed: number;
  Unclear: number;
  Missing: number;
  total: number;
}

export interface BackendPriorityItem {
  rank: number;
  slot_id: string;
  requirement_name: string;
  status: RequirementStatus;
  ambiguity_score: number;
  scope_impact_score: number;
  relative_effort_score: number;
  priority_score: number;
  formula_breakdown: string;
  ambiguity_reason?: string;
  scope_impact_reason?: string;
  relative_effort_reason?: string;
  ranking_reason?: string;
  heuristic_notice?: string;
}

export interface ScopeAnalysis {
  id: string;
  title: string;
  clientName: string;
  createdAt: string;
  updatedAt: string;
  sourceMode: AnalysisSourceMode;
  rawRequest: string;
  requirements: RequirementItem[];
  clarifications: ClarificationQuestion[];
  brief: ProjectBrief;
  backendSession?: Record<string, unknown>;
  aiProvider?: string;
  aiFallbackMode?: boolean;
  aiStatusMessage?: string;
  summaryCounts?: BackendSummaryCounts;
  priorityRanking?: BackendPriorityItem[];
  scoringScale?: Record<string, string>;
  rejectedEvidenceCount?: number;
}

export interface ActivityEntry {
  id: string;
  analysisId: string;
  analysisTitle: string;
  action: string;
  detail: string;
  timestamp: string;
}

export interface HealthResponse {
  status: 'ok' | 'unavailable';
  mode: 'api' | 'demo-local';
  apiVersion?: string;
  aiProvider?: string;
  aiConfigured?: boolean;
  timestamp: string;
  message: string;
}

export interface AnalyzeRequestPayload {
  title?: string;
  clientName?: string;
  rawRequest: string;
}

export interface AnalyzeResponse {
  source: 'api' | 'demo-local';
  analysis: ScopeAnalysis;
  aiFallbackMode: boolean;
  aiStatusMessage?: string;
}

export interface ResolveRequestPayload {
  analysisId: string;
  requirementId: string;
  replyText: string;
  workingAssumption?: string;
}

export interface ResolveResponse {
  source: 'api' | 'demo-local';
  requirementId: string;
  previousStatus: RequirementStatus;
  proposedStatus: RequirementStatus;
  extractedEvidence: string | null;
  vagueTerm: string | null;
  explanation: string;
  canConfirm: boolean;
  workingAssumptionAdded?: string | null;
  updatedAnalysis?: ScopeAnalysis;
  aiFallbackMode?: boolean;
  aiStatusMessage?: string;
}

export interface BriefRequestPayload {
  analysis: ScopeAnalysis;
  editedOverview?: string;
  editedDeliverables?: BriefDeliverable[];
  editedWorkingAssumptions?: string[];
}

export interface BriefResponse {
  source: 'api' | 'demo-local';
  brief: ProjectBrief;
  aiFallbackMode?: boolean;
}

export function calculatePriority(
  req: Pick<RequirementItem, 'ambiguity' | 'scopeImpact' | 'relativeEffort'>
): number {
  return req.ambiguity * (req.scopeImpact + req.relativeEffort);
}
