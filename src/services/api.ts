import {
  AnalyzeRequestPayload,
  AnalyzeResponse,
  BackendPriorityItem,
  BackendSummaryCounts,
  BriefRequestPayload,
  BriefResponse,
  HealthResponse,
  ProjectBrief,
  ResolveRequestPayload,
  ResolveResponse,
  ScopeAnalysis,
} from '../types/parallax';
import {
  analyzeClientRequestDemo,
  buildBriefFromAnalysis,
  evaluateClientReplyDemo,
} from './demoAnalyzer';

const API_BASE = (import.meta.env?.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export class ApiHttpError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = 'ApiHttpError';
    this.status = status;
    this.detail = detail;
  }
}

export class BackendUnavailableError extends Error {
  constructor(
    message = 'PARALLAX backend service is unreachable. Start the Python API server or retry.'
  ) {
    super(message);
    this.name = 'BackendUnavailableError';
  }
}

interface RawHealthPayload {
  status?: string;
  mode?: string;
  api_version?: string;
  ai_provider?: string;
  ai_configured?: boolean;
  timestamp?: string;
  message?: string;
}

interface RawAnalyzePayload {
  analysis: ScopeAnalysis;
  session?: Record<string, unknown>;
  ai_provider?: string;
  ai_fallback_mode?: boolean;
  ai_status_message?: string;
  summary_counts?: BackendSummaryCounts;
  priority_ranking?: BackendPriorityItem[];
  scoring_scale?: Record<string, string>;
  rejected_evidence_spans?: unknown[];
}

interface RawResolvePayload extends ResolveResponse {
  analysis?: ScopeAnalysis;
  session?: Record<string, unknown>;
  ai_fallback_mode?: boolean;
  ai_status_message?: string;
  summary_counts?: BackendSummaryCounts;
  updated_priority_ranking?: BackendPriorityItem[];
  working_assumptions?: string[];
}

interface RawBriefPayload {
  brief: ProjectBrief;
  ai_fallback_mode?: boolean;
}

function mapFrontendWorkflowToBackend(status: string): string {
  if (status === 'Asked') return 'Asked';
  if (status === 'Deferred') return 'Deferred';
  return 'Open';
}

function stripLocalMetadataForBackend(analysis: ScopeAnalysis): Record<string, unknown> {
  const {
    backendSession: _session,
    priorityRanking: _ranking,
    scoringScale: _scale,
    summaryCounts: _counts,
    rejectedEvidenceCount: _rejected,
    ...rest
  } = analysis;
  return rest;
}

/**
 * Keeps stateless backend session hydrated with user edits made on frontend tabs
 * (A/S/E priority sliders, clarification text/status edits, working assumptions).
 */
export function buildSyncedSessionPayload(analysis: ScopeAnalysis): Record<string, unknown> {
  if (!analysis.backendSession) {
    return stripLocalMetadataForBackend(analysis);
  }

  const baseSession = { ...analysis.backendSession };
  const reqById = new Map(analysis.requirements.map((r) => [r.id, r]));
  const clarById = new Map(analysis.clarifications.map((q) => [q.id, q]));

  if (Array.isArray(baseSession.slots)) {
    baseSession.slots = (baseSession.slots as Array<Record<string, unknown>>).map((slot) => {
      const sid = String(slot.slot_id || '');
      const localReq = reqById.get(sid);
      if (!localReq) return slot;
      const priorityScore =
        localReq.ambiguity * (localReq.scopeImpact + localReq.relativeEffort);
      return {
        ...slot,
        ambiguity_score: localReq.ambiguity,
        scope_impact_score: localReq.scopeImpact,
        relative_effort_score: localReq.relativeEffort,
        priority_score: priorityScore,
      };
    });
  }

  if (Array.isArray(baseSession.clarifications)) {
    baseSession.clarifications = (baseSession.clarifications as Array<Record<string, unknown>>).map(
      (q) => {
        const qid = String(q.question_id || '');
        const localQ = clarById.get(qid);
        if (!localQ) return q;
        return {
          ...q,
          question: localQ.question,
          workflow_status: mapFrontendWorkflowToBackend(localQ.status),
        };
      }
    );
  }

  baseSession.working_assumptions = [...analysis.brief.workingAssumptions];
  return baseSession;
}

async function parseErrorOrThrowUnavailable(response: Response): Promise<never> {
  const contentType = response.headers.get('content-type') || '';
  let jsonDetail: string | undefined;

  if (contentType.includes('application/json')) {
    try {
      const errBody = (await response.json()) as { detail?: unknown; message?: string };
      if (typeof errBody?.detail === 'string') {
        jsonDetail = errBody.detail;
      } else if (Array.isArray(errBody?.detail)) {
        jsonDetail = errBody.detail
          .map((item) =>
            typeof item === 'object' && item && 'msg' in item
              ? String((item as { msg: unknown }).msg)
              : String(item)
          )
          .join('; ');
      } else if (typeof errBody?.message === 'string') {
        jsonDetail = errBody.message;
      }
    } catch {
      // Malformed JSON error payload
    }
  }

  // Gateway / proxy 502, 503, 504 (JSON or plain text) indicates backend service is unreachable
  if (response.status === 502 || response.status === 503 || response.status === 504) {
    throw new BackendUnavailableError(
      jsonDetail ||
        `PARALLAX backend could not be reached (HTTP ${response.status}). Ensure the Python API server is running.`
    );
  }

  if (contentType.includes('application/json')) {
    throw new ApiHttpError(response.status, jsonDetail || `Backend returned HTTP ${response.status}.`);
  }

  if (response.status >= 500) {
    throw new BackendUnavailableError(
      `PARALLAX backend could not be reached (HTTP ${response.status}). Ensure the Python API server is running.`
    );
  }

  throw new ApiHttpError(response.status, `Unexpected server response (HTTP ${response.status}).`);
}

async function executeJsonFetch<T>(url: string, init: RequestInit, timeoutMs: number): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'TimeoutError') {
      throw new BackendUnavailableError(
        'Request timed out waiting for the PARALLAX backend server.'
      );
    }
    throw new BackendUnavailableError(
      'Unable to connect to the PARALLAX backend API. Verify the backend server is running.'
    );
  }

  if (!response.ok) {
    await parseErrorOrThrowUnavailable(response);
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new BackendUnavailableError(
      'Received non-JSON response instead of PARALLAX API JSON. Check VITE_API_BASE_URL or dev proxy configuration.'
    );
  }

  return (await response.json()) as T;
}

/**
 * GET /health
 * Checks whether a live PARALLAX backend service is reachable.
 * Never exposes API keys in frontend code.
 */
export async function checkHealth(): Promise<HealthResponse> {
  try {
    const data = await executeJsonFetch<RawHealthPayload>(
      `${API_BASE}/health`,
      { method: 'GET' },
      4000
    );
    if (data?.status === 'ok') {
      return {
        status: 'ok',
        mode: 'api',
        apiVersion: data.api_version,
        aiProvider: data.ai_provider,
        aiConfigured: data.ai_configured,
        timestamp: data.timestamp || new Date().toISOString(),
        message: data.message || 'PARALLAX backend API connected',
      };
    }
  } catch {
    // Backend unavailable or not running
  }

  return {
    status: 'unavailable',
    mode: 'demo-local',
    timestamp: new Date().toISOString(),
    message: 'Backend API unavailable (demo mode available for offline walkthroughs)',
  };
}

/**
 * POST /api/v1/analyze
 * Sends a client request for live backend evidence-based requirement extraction.
 * Throws ApiHttpError on validation/API errors and BackendUnavailableError when unreachable.
 */
export async function analyzeRequest(payload: AnalyzeRequestPayload): Promise<AnalyzeResponse> {
  const data = await executeJsonFetch<RawAnalyzePayload>(
    `${API_BASE}/api/v1/analyze`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        raw_request: payload.rawRequest,
        title: payload.title,
        client_name: payload.clientName,
      }),
    },
    35000
  );

  if (!data?.analysis) {
    throw new ApiHttpError(500, 'Backend returned an invalid analysis payload.');
  }

  const aiFallbackMode = Boolean(data.ai_fallback_mode);
  const hydratedAnalysis: ScopeAnalysis = {
    ...data.analysis,
    sourceMode: aiFallbackMode ? 'api-fallback' : 'api-verified',
    backendSession: data.session,
    aiProvider: data.ai_provider,
    aiFallbackMode,
    aiStatusMessage: data.ai_status_message,
    summaryCounts: data.summary_counts,
    priorityRanking: data.priority_ranking,
    scoringScale: data.scoring_scale,
    rejectedEvidenceCount: Array.isArray(data.rejected_evidence_spans)
      ? data.rejected_evidence_spans.length
      : 0,
  };

  return {
    source: 'api',
    analysis: hydratedAnalysis,
    aiFallbackMode,
    aiStatusMessage: data.ai_status_message,
  };
}

/**
 * Explicit local Demo Mode fallback invoked only when backend is unavailable
 * and the user explicitly chooses illustrative browser-only demo mode.
 */
export async function analyzeRequestLocalDemo(
  payload: AnalyzeRequestPayload
): Promise<AnalyzeResponse> {
  await new Promise((resolve) => setTimeout(resolve, 450));
  const analysis = analyzeClientRequestDemo(
    payload.rawRequest,
    payload.title,
    payload.clientName
  );
  return {
    source: 'demo-local',
    analysis,
    aiFallbackMode: true,
    aiStatusMessage: 'Offline browser demo mode active (backend server unreachable).',
  };
}

/**
 * POST /api/v1/resolve
 * Evaluates a pasted client reply (and/or working assumption) via backend verification.
 * Only verified evidence can transition a requirement to Confirmed.
 */
export async function resolveRequirement(
  payload: ResolveRequestPayload,
  analysis: ScopeAnalysis
): Promise<ResolveResponse> {
  const data = await executeJsonFetch<RawResolvePayload>(
    `${API_BASE}/api/v1/resolve`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        analysis_id: payload.analysisId,
        slot_id: payload.requirementId,
        client_reply: payload.replyText,
        working_assumption: payload.workingAssumption?.trim() || undefined,
        session: buildSyncedSessionPayload(analysis),
      }),
    },
    35000
  );

  if (!data?.requirementId) {
    throw new ApiHttpError(500, 'Backend returned an invalid reply resolution payload.');
  }

  const aiFallbackMode = Boolean(data.ai_fallback_mode);
  let updatedAnalysis: ScopeAnalysis | undefined;

  if (data.analysis) {
    const customQuestions = analysis.clarifications.filter((q) => q.isCustom);
    const prevById = new Map(analysis.requirements.map((r) => [r.id, r]));
    const existingCompletedIds = new Set(
      analysis.brief.deliverables.filter((d) => d.completed).map((d) => d.id)
    );
    const now = new Date().toISOString();

    const mergedRequirements = data.analysis.requirements.map((req) => {
      const prev = prevById.get(req.id);
      const prevHistory = prev?.resolutionHistory || [];
      if (req.id !== payload.requirementId) {
        return {
          ...req,
          resolvedAt: prev?.resolvedAt,
          resolutionHistory: prevHistory,
        };
      }
      const newRecord = {
        id: `res-${Date.now()}`,
        replyText: payload.replyText,
        extractedEvidence: data.extractedEvidence,
        previousStatus: data.previousStatus,
        newStatus: data.proposedStatus,
        timestamp: now,
        note: data.explanation,
      };
      return {
        ...req,
        resolvedAt: data.canConfirm ? now : prev?.resolvedAt,
        resolutionHistory: [newRecord, ...prevHistory],
      };
    });

    const mergedDeliverables = data.analysis.brief.deliverables.map((d) => ({
      ...d,
      completed: existingCompletedIds.has(d.id),
    }));

    updatedAnalysis = {
      ...data.analysis,
      createdAt: analysis.createdAt,
      sourceMode: aiFallbackMode ? 'api-fallback' : 'api-verified',
      requirements: mergedRequirements,
      clarifications: [...data.analysis.clarifications, ...customQuestions],
      brief: {
        ...data.analysis.brief,
        deliverables: mergedDeliverables,
      },
      backendSession: data.session,
      aiProvider: analysis.aiProvider,
      aiFallbackMode,
      aiStatusMessage: data.ai_status_message,
      summaryCounts: data.summary_counts,
      priorityRanking: data.updated_priority_ranking,
      scoringScale: analysis.scoringScale,
    };
  }

  return {
    source: 'api',
    requirementId: data.requirementId,
    previousStatus: data.previousStatus,
    proposedStatus: data.proposedStatus,
    extractedEvidence: data.extractedEvidence,
    vagueTerm: data.vagueTerm,
    explanation: data.explanation,
    canConfirm: data.canConfirm,
    workingAssumptionAdded: payload.workingAssumption?.trim() || null,
    updatedAnalysis,
    aiFallbackMode,
    aiStatusMessage: data.ai_status_message,
  };
}

/**
 * Explicit local Demo reply evaluator used only for illustrative offline demo mode.
 */
export async function resolveRequirementLocalDemo(
  payload: ResolveRequestPayload,
  analysis: ScopeAnalysis
): Promise<ResolveResponse> {
  await new Promise((resolve) => setTimeout(resolve, 300));
  const targetReq = analysis.requirements.find((r) => r.id === payload.requirementId);
  if (!targetReq) {
    throw new Error('Selected requirement could not be found in this analysis.');
  }
  const result = evaluateClientReplyDemo(
    payload.analysisId,
    targetReq,
    payload.replyText
  );
  const trimmedAssumption = payload.workingAssumption?.trim() || null;
  if (!payload.replyText.trim() && trimmedAssumption) {
    return {
      ...result,
      explanation:
        'Logged working assumption separately in the brief; requirement remains unresolved until verified client evidence is provided.',
      workingAssumptionAdded: trimmedAssumption,
    };
  }
  return {
    ...result,
    workingAssumptionAdded: trimmedAssumption,
  };
}

/**
 * POST /api/v1/brief
 * Generates or refreshes the structured Project Brief from confirmed backend evidence.
 */
export async function generateBrief(payload: BriefRequestPayload): Promise<BriefResponse> {
  const validDeliverables = payload.editedDeliverables
    ?.filter((d) => d.text.trim().length > 0)
    .map((d) => ({
      deliverable_id: d.id,
      text: d.text.trim(),
      completed: d.completed,
      linked_slot_id: d.linkedRequirementId || '',
      verified_evidence: '',
    }));

  const data = await executeJsonFetch<RawBriefPayload>(
    `${API_BASE}/api/v1/brief`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        session: buildSyncedSessionPayload(payload.analysis),
        edited_overview: payload.editedOverview,
        edited_deliverables: validDeliverables,
        edited_working_assumptions: payload.editedWorkingAssumptions,
      }),
    },
    15000
  );

  if (!data?.brief) {
    throw new ApiHttpError(500, 'Backend returned an invalid project brief payload.');
  }

  return {
    source: 'api',
    brief: data.brief,
    aiFallbackMode: Boolean(data.ai_fallback_mode),
  };
}

/**
 * Explicit local Demo brief builder used only when backend is unavailable in Demo Mode.
 */
export async function generateBriefLocalDemo(
  payload: BriefRequestPayload
): Promise<BriefResponse> {
  await new Promise((resolve) => setTimeout(resolve, 250));
  const brief = buildBriefFromAnalysis(
    payload.analysis.title,
    payload.analysis.rawRequest,
    payload.analysis.requirements,
    payload.analysis.clarifications,
    payload.analysis.brief
  );
  return {
    source: 'demo-local',
    brief,
  };
}
