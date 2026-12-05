import { useCallback, useEffect, useState } from 'react';
import { WorkspaceShell } from './components/layout/WorkspaceShell';
import { INITIAL_DEMO_ACTIVITIES, INITIAL_DEMO_ANALYSES } from './data/demoData';
import { AnalysisResultsPage } from './pages/AnalysisResultsPage';
import { ClientClarificationPage } from './pages/ClientClarificationPage';
import { DashboardPage } from './pages/DashboardPage';
import { LandingPage } from './pages/LandingPage';
import { NewAnalysisPage } from './pages/NewAnalysisPage';
import { ProjectBriefPage } from './pages/ProjectBriefPage';
import { ReplyResolutionPage } from './pages/ReplyResolutionPage';
import { ScopeIntelligencePage } from './pages/ScopeIntelligencePage';
import { checkHealth } from './services/api';
import { buildBriefFromAnalysis } from './services/demoAnalyzer';
import {
  ActivityEntry,
  ClarificationStatus,
  HealthResponse,
  PageId,
  ProjectBrief,
  ResolveResponse,
  ScopeAnalysis,
} from './types/parallax';

export default function App() {
  const [currentPage, setCurrentPage] = useState<PageId>('landing');
  const [analyses, setAnalyses] = useState<ScopeAnalysis[]>(INITIAL_DEMO_ANALYSES);
  const [activeAnalysisId, setActiveAnalysisId] = useState<string>(INITIAL_DEMO_ANALYSES[0].id);
  const [focusedRequirementId, setFocusedRequirementId] = useState<string | null>(null);
  const [activities, setActivities] = useState<ActivityEntry[]>(INITIAL_DEMO_ACTIVITIES);
  const [isCheckingHealth, setIsCheckingHealth] = useState<boolean>(true);
  const [health, setHealth] = useState<HealthResponse>({
    status: 'unavailable',
    mode: 'demo-local',
    timestamp: new Date().toISOString(),
    message: 'Checking PARALLAX backend status...',
  });

  const refreshHealth = useCallback(async () => {
    setIsCheckingHealth(true);
    try {
      const res = await checkHealth();
      setHealth(res);
      return res;
    } finally {
      setIsCheckingHealth(false);
    }
  }, []);

  useEffect(() => {
    void refreshHealth();
  }, [refreshHealth]);

  const activeAnalysis =
    analyses.find((a) => a.id === activeAnalysisId) || analyses[0];

  const logActivity = (analysisId: string, analysisTitle: string, action: string, detail: string) => {
    setActivities((prev) => [
      {
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        analysisId,
        analysisTitle,
        action,
        detail,
        timestamp: new Date().toISOString(),
      },
      ...prev,
    ]);
  };

  const navigate = (page: PageId, focusReqId?: string) => {
    setFocusedRequirementId(focusReqId ?? null);
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectAndOpen = (id: string, targetPage: PageId) => {
    setActiveAnalysisId(id);
    navigate(targetPage);
  };

  const handleTryCanonicalExample = () => {
    setActiveAnalysisId(INITIAL_DEMO_ANALYSES[0].id);
    navigate('results');
  };

  const handleAnalysisCreated = (newAnalysis: ScopeAnalysis, source: 'api' | 'demo-local') => {
    setAnalyses((prev) => [newAnalysis, ...prev]);
    setActiveAnalysisId(newAnalysis.id);
    const confirmed = newAnalysis.requirements.filter((r) => r.status === 'Confirmed').length;
    const unclear = newAnalysis.requirements.filter((r) => r.status === 'Unclear').length;
    const missing = newAnalysis.requirements.filter((r) => r.status === 'Missing').length;

    if (source === 'api') {
      void refreshHealth();
    }

    const actionLabel =
      source === 'api'
        ? newAnalysis.aiFallbackMode
          ? 'Analyzed via API (AI Fallback)'
          : 'Analyzed via API (Gemini AI)'
        : 'Analyzed in Offline Demo Mode';

    logActivity(
      newAnalysis.id,
      newAnalysis.title,
      actionLabel,
      `${confirmed} Confirmed, ${unclear} Unclear, ${missing} Missing items extracted.`
    );
    navigate('results');
  };

  const updateActiveAnalysis = (updater: (prev: ScopeAnalysis) => ScopeAnalysis) => {
    setAnalyses((prevList) =>
      prevList.map((item) => (item.id === activeAnalysis.id ? updater(item) : item))
    );
  };

  const handleUpdateScores = (
    requirementId: string,
    scores: { ambiguity: number; scopeImpact: number; relativeEffort: number }
  ) => {
    updateActiveAnalysis((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      requirements: prev.requirements.map((req) =>
        req.id === requirementId ? { ...req, ...scores } : req
      ),
    }));
  };

  const handleUpdateQuestion = (questionId: string, updatedText: string) => {
    updateActiveAnalysis((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      clarifications: prev.clarifications.map((q) =>
        q.id === questionId ? { ...q, question: updatedText } : q
      ),
    }));
    logActivity(
      activeAnalysis.id,
      activeAnalysis.title,
      'Edited clarification question',
      'Updated wording of client clarification prompt.'
    );
  };

  const handleUpdateQuestionStatus = (questionId: string, status: ClarificationStatus) => {
    const targetQ = activeAnalysis.clarifications.find((q) => q.id === questionId);
    updateActiveAnalysis((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      clarifications: prev.clarifications.map((q) =>
        q.id === questionId ? { ...q, status } : q
      ),
    }));
    if (targetQ) {
      logActivity(
        activeAnalysis.id,
        activeAnalysis.title,
        `Marked question ${status}`,
        `Requirement: ${targetQ.requirementName}`
      );
    }
  };

  const handleAddCustomQuestion = (
    requirementId: string,
    questionText: string,
    whyItMatters: string
  ) => {
    const req = activeAnalysis.requirements.find((r) => r.id === requirementId);
    if (!req) return;
    updateActiveAnalysis((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      clarifications: [
        {
          id: `clar-custom-${Date.now()}`,
          requirementId: req.id,
          requirementName: req.name,
          question: questionText,
          whyItMatters,
          suggestedOptions: [],
          status: 'Pending',
          isCustom: true,
        },
        ...prev.clarifications,
      ],
    }));
    logActivity(
      activeAnalysis.id,
      activeAnalysis.title,
      'Added custom question',
      `Added clarification question for "${req.name}".`
    );
  };

  const handleApplyResolution = (
    requirementId: string,
    replyText: string,
    evaluation: ResolveResponse
  ) => {
    const targetReq = activeAnalysis.requirements.find((r) => r.id === requirementId);
    if (!targetReq) return;

    const now = new Date().toISOString();

    if (evaluation.source === 'api' && evaluation.updatedAnalysis) {
      const backendAnalysis = evaluation.updatedAnalysis;
      updateActiveAnalysis(() => backendAnalysis);
    } else {
      updateActiveAnalysis((prev) => {
        const updatedReqs = prev.requirements.map((req) => {
          if (req.id !== requirementId) return req;
          const historyRecord = {
            id: `res-${Date.now()}`,
            replyText,
            extractedEvidence: evaluation.extractedEvidence,
            previousStatus: req.status,
            newStatus: evaluation.proposedStatus,
            timestamp: now,
            note: evaluation.explanation,
          };
          return {
            ...req,
            status: evaluation.proposedStatus,
            evidence: evaluation.canConfirm
              ? evaluation.extractedEvidence || req.evidence
              : req.evidence,
            vagueTerm: evaluation.canConfirm ? null : evaluation.vagueTerm ?? req.vagueTerm,
            explanation: evaluation.explanation,
            resolvedAt: evaluation.canConfirm ? now : req.resolvedAt,
            resolutionHistory: [historyRecord, ...(req.resolutionHistory || [])],
          };
        });

        const updatedClarifications = evaluation.canConfirm
          ? prev.clarifications.filter((q) => q.requirementId !== requirementId)
          : prev.clarifications;

        const nextAssumptions = evaluation.workingAssumptionAdded
          ? Array.from(new Set([...prev.brief.workingAssumptions, evaluation.workingAssumptionAdded]))
          : prev.brief.workingAssumptions;

        const updatedBrief = evaluation.canConfirm
          ? {
              ...prev.brief,
              workingAssumptions: nextAssumptions,
              deliverables: [
                ...prev.brief.deliverables,
                ...(prev.brief.deliverables.some((d) => d.linkedRequirementId === requirementId)
                  ? []
                  : [
                      {
                        id: `del-${requirementId}-${Date.now()}`,
                        text: `${targetReq.name} (evidenced by "${evaluation.extractedEvidence}")`,
                        completed: false,
                        linkedRequirementId: requirementId,
                      },
                    ]),
              ],
              lastUpdated: now,
            }
          : {
              ...prev.brief,
              workingAssumptions: nextAssumptions,
              lastUpdated: now,
            };

        const freshSummaryBrief = buildBriefFromAnalysis(
          prev.title,
          prev.rawRequest,
          updatedReqs,
          updatedClarifications,
          updatedBrief
        );

        return {
          ...prev,
          updatedAt: now,
          requirements: updatedReqs,
          clarifications: updatedClarifications,
          brief: freshSummaryBrief,
        };
      });
    }

    const prefix = evaluation.source === 'api' ? 'Verified via API: ' : 'Demo: ';
    logActivity(
      activeAnalysis.id,
      activeAnalysis.title,
      evaluation.canConfirm
        ? `${prefix}Confirmed requirement from reply`
        : `${prefix}Logged unresolved reply`,
      evaluation.canConfirm
        ? `"${targetReq.name}" confirmed with evidence "${evaluation.extractedEvidence}".`
        : `"${targetReq.name}" remained ${evaluation.proposedStatus} due to insufficient evidence.`
    );
  };

  const handleUpdateBrief = (brief: ProjectBrief) => {
    updateActiveAnalysis((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      brief,
    }));
  };

  if (currentPage === 'landing') {
    return (
      <LandingPage
        onNavigate={navigate}
        onTryCanonicalExample={handleTryCanonicalExample}
      />
    );
  }

  return (
    <WorkspaceShell
      currentPage={currentPage}
      onNavigate={navigate}
      analyses={analyses}
      activeAnalysis={activeAnalysis}
      onSelectAnalysis={(id) => {
        setActiveAnalysisId(id);
        setFocusedRequirementId(null);
      }}
      health={health}
      isCheckingHealth={isCheckingHealth}
      onRetryHealth={refreshHealth}
    >
      {currentPage === 'dashboard' && (
        <DashboardPage
          analyses={analyses}
          activeAnalysisId={activeAnalysis.id}
          activities={activities}
          onSelectAndOpen={handleSelectAndOpen}
          onNavigate={navigate}
        />
      )}

      {currentPage === 'new-analysis' && (
        <NewAnalysisPage
          health={health}
          isCheckingHealth={isCheckingHealth}
          onRetryHealth={refreshHealth}
          onAnalysisCreated={handleAnalysisCreated}
        />
      )}

      {currentPage === 'results' && (
        <AnalysisResultsPage analysis={activeAnalysis} onNavigate={navigate} />
      )}

      {currentPage === 'intelligence' && (
        <ScopeIntelligencePage
          analysis={activeAnalysis}
          onUpdateScores={handleUpdateScores}
          onNavigate={navigate}
        />
      )}

      {currentPage === 'clarification' && (
        <ClientClarificationPage
          analysis={activeAnalysis}
          focusedRequirementId={focusedRequirementId}
          onUpdateQuestion={handleUpdateQuestion}
          onUpdateStatus={handleUpdateQuestionStatus}
          onAddCustomQuestion={handleAddCustomQuestion}
          onNavigate={navigate}
        />
      )}

      {currentPage === 'reply' && (
        <ReplyResolutionPage
          analysis={activeAnalysis}
          focusedRequirementId={focusedRequirementId}
          onApplyResolution={handleApplyResolution}
          onNavigate={navigate}
        />
      )}

      {currentPage === 'brief' && (
        <ProjectBriefPage
          analysis={activeAnalysis}
          onUpdateBrief={handleUpdateBrief}
          onNavigate={navigate}
        />
      )}
    </WorkspaceShell>
  );
}
