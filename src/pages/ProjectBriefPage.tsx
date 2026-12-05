import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  CheckSquare,
  Plus,
  RefreshCw,
  ShieldCheck,
  Square,
  Trash2,
} from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { CopyButton } from '../components/ui/CopyButton';
import { StatusBadge } from '../components/ui/StatusBadge';
import {
  BackendUnavailableError,
  generateBrief,
  generateBriefLocalDemo,
} from '../services/api';
import { PageId, ProjectBrief, ScopeAnalysis } from '../types/parallax';

interface ProjectBriefPageProps {
  analysis: ScopeAnalysis;
  onUpdateBrief: (brief: ProjectBrief) => void;
  onNavigate: (page: PageId, focusRequirementId?: string) => void;
}

export function ProjectBriefPage({
  analysis,
  onUpdateBrief,
  onNavigate,
}: ProjectBriefPageProps) {
  const [newDeliverable, setNewDeliverable] = useState('');
  const [newAssumption, setNewAssumption] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [backendUnavailable, setBackendUnavailable] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const confirmedRequirements = useMemo(
    () => analysis.requirements.filter((r) => r.status === 'Confirmed'),
    [analysis.requirements]
  );

  const toBeConfirmed = useMemo(
    () => analysis.requirements.filter((r) => r.status !== 'Confirmed'),
    [analysis.requirements]
  );

  const openQuestions = useMemo(
    () => analysis.clarifications.filter((q) => q.status !== 'Deferred'),
    [analysis.clarifications]
  );

  const completedDeliverables = analysis.brief.deliverables.filter((d) => d.completed).length;

  const handleOverviewChange = (value: string) => {
    onUpdateBrief({
      ...analysis.brief,
      overview: value,
      lastUpdated: new Date().toISOString(),
    });
  };

  const handleToggleDeliverable = (id: string) => {
    onUpdateBrief({
      ...analysis.brief,
      deliverables: analysis.brief.deliverables.map((d) =>
        d.id === id ? { ...d, completed: !d.completed } : d
      ),
      lastUpdated: new Date().toISOString(),
    });
  };

  const handleEditDeliverableText = (id: string, text: string) => {
    onUpdateBrief({
      ...analysis.brief,
      deliverables: analysis.brief.deliverables.map((d) => (d.id === id ? { ...d, text } : d)),
      lastUpdated: new Date().toISOString(),
    });
  };

  const handleRemoveDeliverable = (id: string) => {
    onUpdateBrief({
      ...analysis.brief,
      deliverables: analysis.brief.deliverables.filter((d) => d.id !== id),
      lastUpdated: new Date().toISOString(),
    });
  };

  const handleAddDeliverable = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newDeliverable.trim();
    if (!trimmed) return;
    onUpdateBrief({
      ...analysis.brief,
      deliverables: [
        ...analysis.brief.deliverables,
        { id: `del-custom-${Date.now()}`, text: trimmed, completed: false },
      ],
      lastUpdated: new Date().toISOString(),
    });
    setNewDeliverable('');
  };

  const handleEditAssumption = (idx: number, value: string) => {
    const next = [...analysis.brief.workingAssumptions];
    next[idx] = value;
    onUpdateBrief({
      ...analysis.brief,
      workingAssumptions: next,
      lastUpdated: new Date().toISOString(),
    });
  };

  const handleRemoveAssumption = (idx: number) => {
    onUpdateBrief({
      ...analysis.brief,
      workingAssumptions: analysis.brief.workingAssumptions.filter((_, i) => i !== idx),
      lastUpdated: new Date().toISOString(),
    });
  };

  const handleAddAssumption = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newAssumption.trim();
    if (!trimmed) return;
    onUpdateBrief({
      ...analysis.brief,
      workingAssumptions: [...analysis.brief.workingAssumptions, trimmed],
      lastUpdated: new Date().toISOString(),
    });
    setNewAssumption('');
  };

  const mergeCompletedDeliverables = (nextBrief: ProjectBrief): ProjectBrief => {
    const completedIds = new Set(
      analysis.brief.deliverables.filter((d) => d.completed).map((d) => d.id)
    );
    const completedReqIds = new Set(
      analysis.brief.deliverables
        .filter((d) => d.completed && d.linkedRequirementId)
        .map((d) => d.linkedRequirementId!)
    );

    return {
      ...nextBrief,
      deliverables: nextBrief.deliverables.map((d) => ({
        ...d,
        completed:
          d.completed ||
          completedIds.has(d.id) ||
          Boolean(d.linkedRequirementId && completedReqIds.has(d.linkedRequirementId)),
      })),
    };
  };

  const handleRegenerateFromVerified = async () => {
    setIsSyncing(true);
    setSyncError(null);
    setBackendUnavailable(false);
    setSyncNotice(null);
    try {
      const response = await generateBrief({
        analysis,
        editedWorkingAssumptions: analysis.brief.workingAssumptions,
      });
      onUpdateBrief(mergeCompletedDeliverables(response.brief));
      setSyncNotice('Project brief and deliverables checklist synced from verified backend evidence.');
    } catch (err) {
      if (err instanceof BackendUnavailableError) {
        setBackendUnavailable(true);
      }
      setSyncError(
        err instanceof Error ? err.message : 'Unable to sync brief from backend right now.'
      );
    } finally {
      setIsSyncing(false);
    }
  };

  const handleLocalDemoSync = async () => {
    setIsSyncing(true);
    setSyncError(null);
    setBackendUnavailable(false);
    setSyncNotice(null);
    try {
      const response = await generateBriefLocalDemo({ analysis });
      onUpdateBrief(mergeCompletedDeliverables(response.brief));
      setSyncNotice('Project brief refreshed using Offline Demo Mode builder.');
    } finally {
      setIsSyncing(false);
    }
  };

  const markdownBrief = useMemo(() => {
    const lines: string[] = [
      `# Project Brief: ${analysis.title}`,
      `Client: ${analysis.clientName}`,
      '',
      '## 1. Project Overview',
      analysis.brief.overview,
      '',
      '## 2. Confirmed Requirements (Evidence-Backed Only)',
      ...(confirmedRequirements.length > 0
        ? confirmedRequirements.map((r) => `- ${r.name} (Evidence: "${r.evidence}")`)
        : ['- No requirements confirmed yet.']),
      '',
      '## 3. Deliverables Checklist',
      ...(analysis.brief.deliverables.length > 0
        ? analysis.brief.deliverables.map((d) => `- [${d.completed ? 'x' : ' '}] ${d.text}`)
        : ['- No deliverables defined yet.']),
      '',
      '## 4. Open Questions',
      ...(openQuestions.length > 0
        ? openQuestions.map((q) => `- [${q.status}] ${q.question}`)
        : ['- No open questions.']),
      '',
      '## 5. Working Assumptions',
      ...(analysis.brief.workingAssumptions.length > 0
        ? analysis.brief.workingAssumptions.map((a) => `- ${a}`)
        : ['- None listed.']),
      '',
      '## 6. To Be Confirmed',
      ...(toBeConfirmed.length > 0
        ? toBeConfirmed.map(
            (r) =>
              `- ${r.name} [${r.status}]${r.evidence ? ` — current text: "${r.evidence}"` : ' — No evidence'}`
          )
        : ['- All identified requirements confirmed.']),
    ];
    return lines.join('\n');
  }, [analysis, confirmedRequirements, openQuestions, toBeConfirmed]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#343B38]">
            Project Brief Generator
          </h1>
          <p className="mt-1.5 text-sm text-[#777A73]">
            Editable scope brief for <span className="font-medium text-[#343B38]">{analysis.title}</span>.
            Only verified requirements appear in Confirmed Scope.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void handleRegenerateFromVerified()}
            disabled={isSyncing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E2D9] bg-white px-3.5 py-2 text-xs font-medium text-[#343B38] hover:bg-[#F7F5EF] transition-colors min-h-[38px]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{isSyncing ? 'Syncing...' : 'Sync from Evidence'}</span>
          </button>
          <CopyButton
            text={markdownBrief}
            label="Copy Brief (Markdown)"
            copiedLabel="Brief Copied"
            variant="primary"
          />
        </div>
      </div>

      {syncNotice && (
        <div
          role="status"
          className="rounded-xl border border-[#B9D1C2] bg-[#DCE8DF] px-4 py-3 flex items-center gap-2 text-xs font-medium text-[#343B38]"
        >
          <CheckCircle2 className="h-4 w-4 text-[#557665] shrink-0" aria-hidden="true" />
          <span>{syncNotice}</span>
        </div>
      )}

      {syncError && (
        <div
          role="alert"
          className="rounded-xl border border-[#E6C3B8] bg-[#F9ECE8] px-4 py-3 space-y-2 text-xs text-[#9B4E38]"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#C9826B]" aria-hidden="true" />
            <span>{syncError}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 pl-6">
            <button
              type="button"
              onClick={() => void handleRegenerateFromVerified()}
              disabled={isSyncing}
              className="inline-flex items-center gap-1 rounded-lg border border-[#C9826B] bg-white px-2.5 py-1 text-xs font-medium text-[#343B38] hover:bg-[#F7F5EF]"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              <span>Retry Backend Sync</span>
            </button>
            {backendUnavailable && (
              <button
                type="button"
                onClick={() => void handleLocalDemoSync()}
                disabled={isSyncing}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E5E2D9] bg-[#F7F5EF] px-2.5 py-1 text-xs font-medium text-[#343B38] hover:bg-[#E8EEE8]"
              >
                <span>Sync in Offline Demo Mode</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* 1. Project Overview */}
      <section className="rounded-xl border border-[#E5E2D9] bg-white p-5 sm:p-6 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-[#343B38]">
            01. Project Overview
          </h2>
          <span className="text-xs text-[#777A73]">Editable</span>
        </div>
        <textarea
          rows={3}
          value={analysis.brief.overview}
          onChange={(e) => handleOverviewChange(e.target.value)}
          aria-label="Project Overview"
          className="w-full rounded-lg border border-[#E5E2D9] bg-[#F7F5EF]/45 p-3.5 text-sm leading-relaxed text-[#343B38] focus:border-[#557665] focus:bg-white focus:outline-none"
        />
      </section>

      {/* 2. Confirmed Requirements (Strictly Confirmed Only) */}
      <section className="rounded-xl border border-[#E5E2D9] bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-[#343B38]">
              02. Confirmed Requirements
            </h2>
            <p className="text-xs text-[#777A73] mt-0.5">
              Populated strictly from requirements backed by verified client evidence.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#557665]">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span className="font-mono tabular-nums">
              {confirmedRequirements.length} Confirmed
            </span>
          </span>
        </div>

        {confirmedRequirements.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#E5E2D9] bg-[#F7F5EF]/50 p-5 text-xs text-[#777A73]">
            No requirements are confirmed yet. Resolve open items with verified client replies before
            moving them into confirmed scope.
          </div>
        ) : (
          <div className="divide-y divide-[#E5E2D9] border border-[#E5E2D9] rounded-lg overflow-hidden">
            {confirmedRequirements.map((req) => (
              <div key={req.id} className="p-3.5 sm:px-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between bg-[#F7F5EF]/25">
                <div className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-[#557665] shrink-0" aria-hidden="true" />
                  <span className="text-sm font-medium text-[#343B38]">{req.name}</span>
                </div>
                <span className="font-mono text-xs text-[#777A73]">
                  Evidence: &ldquo;{req.evidence}&rdquo;
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3. Deliverables Checklist */}
      <section className="rounded-xl border border-[#E5E2D9] bg-white p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-[#343B38]">
            03. Deliverables Checklist
          </h2>
          <span className="font-mono text-xs tabular-nums text-[#777A73]">
            {completedDeliverables} / {analysis.brief.deliverables.length} checked
          </span>
        </div>

        <div className="space-y-2.5">
          {analysis.brief.deliverables.map((item) => (
            <div
              key={item.id}
              className="flex items-center gap-2.5 rounded-lg border border-[#E5E2D9] bg-[#F7F5EF]/40 px-3 py-2"
            >
              <button
                type="button"
                onClick={() => handleToggleDeliverable(item.id)}
                className="text-[#557665] shrink-0 p-1"
                aria-label={item.completed ? 'Uncheck deliverable' : 'Check deliverable'}
              >
                {item.completed ? (
                  <CheckSquare className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Square className="h-4 w-4 text-[#777A73]" aria-hidden="true" />
                )}
              </button>
              <input
                type="text"
                value={item.text}
                onChange={(e) => handleEditDeliverableText(item.id, e.target.value)}
                aria-label="Deliverable text"
                className={`flex-1 min-w-0 bg-transparent text-sm focus:outline-none ${
                  item.completed ? 'line-through text-[#777A73]' : 'text-[#343B38]'
                }`}
              />
              <button
                type="button"
                onClick={() => handleRemoveDeliverable(item.id)}
                className="text-[#777A73] hover:text-[#9B4E38] p-1 shrink-0"
                aria-label="Remove deliverable"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={handleAddDeliverable} className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={newDeliverable}
            onChange={(e) => setNewDeliverable(e.target.value)}
            placeholder="Add deliverable tied to confirmed scope..."
            className="flex-1 rounded-lg border border-[#E5E2D9] bg-[#F7F5EF]/40 px-3 py-2 text-sm text-[#343B38] focus:border-[#557665] focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E5E2D9] bg-white px-4 py-2 text-xs font-medium text-[#343B38] hover:bg-[#E8EEE8] transition-colors min-h-[38px] whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Deliverable</span>
          </button>
        </form>
      </section>

      {/* 4. Open Questions & 5. Working Assumptions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 4. Open Questions */}
        <section className="rounded-xl border border-[#E5E2D9] bg-white p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-[#343B38]">
              04. Open Questions
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('clarification')}
              className="text-xs font-medium text-[#557665] hover:underline"
            >
              Manage Questions
            </button>
          </div>

          {openQuestions.length === 0 ? (
            <p className="text-xs text-[#777A73]">No pending or asked clarification questions.</p>
          ) : (
            <ul className="space-y-2.5 text-xs">
              {openQuestions.map((q) => (
                <li
                  key={q.id}
                  className="rounded-lg border border-[#E5E2D9] bg-[#F7F5EF]/50 p-3 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-[#777A73]">
                    <span className="font-medium text-[#343B38]">{q.requirementName}</span>
                    <span>{q.status}</span>
                  </div>
                  <p className="text-[#343B38] leading-relaxed">{q.question}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 5. Working Assumptions */}
        <section className="rounded-xl border border-[#E5E2D9] bg-white p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[#343B38]">
              05. Working Assumptions
            </h2>
            <p className="text-xs text-[#777A73] mt-0.5">
              Kept strictly separate from confirmed requirements until verified by the client.
            </p>
          </div>

          <div className="space-y-2">
            {analysis.brief.workingAssumptions.map((assumption, idx) => (
              <div
                key={`assumption-${idx}`}
                className="flex items-start gap-2 rounded-lg border border-[#E5E2D9] bg-[#F7F5EF]/40 px-3 py-2"
              >
                <input
                  type="text"
                  value={assumption}
                  onChange={(e) => handleEditAssumption(idx, e.target.value)}
                  aria-label={`Working assumption ${idx + 1}`}
                  className="flex-1 min-w-0 bg-transparent text-xs leading-relaxed text-[#343B38] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveAssumption(idx)}
                  className="text-[#777A73] hover:text-[#9B4E38] p-0.5 shrink-0"
                  aria-label="Remove assumption"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddAssumption} className="flex gap-2">
            <input
              type="text"
              value={newAssumption}
              onChange={(e) => setNewAssumption(e.target.value)}
              placeholder="Add working assumption..."
              className="flex-1 rounded-lg border border-[#E5E2D9] bg-[#F7F5EF]/40 px-3 py-2 text-xs text-[#343B38] focus:border-[#557665] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E2D9] bg-white px-3 py-2 text-xs font-medium text-[#343B38] hover:bg-[#E8EEE8] whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add</span>
            </button>
          </form>
        </section>
      </div>

      {/* 6. To Be Confirmed */}
      <section className="rounded-xl border border-[#E5E2D9] bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-[#343B38]">
              06. To Be Confirmed
            </h2>
            <p className="text-xs text-[#777A73] mt-0.5">
              Items currently marked Unclear or Missing that require client evidence before work
              begins.
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums text-[#8C5A2B]">
            {toBeConfirmed.length} pending confirmation
          </span>
        </div>

        {toBeConfirmed.length === 0 ? (
          <div className="rounded-lg border border-[#B9D1C2] bg-[#E8EEE8]/60 p-4 text-xs text-[#365445]">
            All identified requirements have been confirmed with client evidence.
          </div>
        ) : (
          <div className="divide-y divide-[#E5E2D9] border border-[#E5E2D9] rounded-lg overflow-hidden">
            {toBeConfirmed.map((req) => (
              <div
                key={req.id}
                className="p-3.5 sm:px-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-[#343B38]">{req.name}</span>
                    <StatusBadge status={req.status} compact />
                  </div>
                  <p className="text-xs text-[#777A73]">
                    {req.evidence ? `Current wording: "${req.evidence}"` : 'No evidence provided yet'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate('reply', req.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E2D9] bg-[#F7F5EF] px-3 py-1.5 text-xs font-medium text-[#343B38] hover:bg-[#DCE8DF] transition-colors self-start sm:self-auto whitespace-nowrap"
                >
                  <span>Resolve with Reply</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
