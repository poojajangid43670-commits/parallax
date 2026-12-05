import { ArrowRight, Check, Edit3, Info, Plus, X } from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { CopyButton } from '../components/ui/CopyButton';
import {
  calculatePriority,
  ClarificationQuestion,
  ClarificationStatus,
  PageId,
  ScopeAnalysis,
} from '../types/parallax';

interface ClientClarificationPageProps {
  analysis: ScopeAnalysis;
  focusedRequirementId?: string | null;
  onUpdateQuestion: (questionId: string, updatedText: string) => void;
  onUpdateStatus: (questionId: string, status: ClarificationStatus) => void;
  onAddCustomQuestion: (requirementId: string, questionText: string, whyItMatters: string) => void;
  onNavigate: (page: PageId, focusRequirementId?: string) => void;
}

type StatusFilter = 'All' | ClarificationStatus;

export function ClientClarificationPage({
  analysis,
  focusedRequirementId,
  onUpdateQuestion,
  onUpdateStatus,
  onAddCustomQuestion,
  onNavigate,
}: ClientClarificationPageProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  const unresolvedReqs = analysis.requirements.filter((r) => r.status !== 'Confirmed');
  const [customReqId, setCustomReqId] = useState(
    focusedRequirementId || unresolvedReqs[0]?.id || analysis.requirements[0]?.id || ''
  );
  const [customQuestionText, setCustomQuestionText] = useState('');
  const [customWhyText, setCustomWhyText] = useState('');
  const [customError, setCustomError] = useState<string | null>(null);

  const orderedQuestions = useMemo(() => {
    const priorityMap = new Map<string, number>();
    for (const req of analysis.requirements) {
      priorityMap.set(req.id, calculatePriority(req));
    }

    return [...analysis.clarifications]
      .filter((q) => (statusFilter === 'All' ? true : q.status === statusFilter))
      .sort((a, b) => {
        if (focusedRequirementId) {
          if (a.requirementId === focusedRequirementId && b.requirementId !== focusedRequirementId) {
            return -1;
          }
          if (b.requirementId === focusedRequirementId && a.requirementId !== focusedRequirementId) {
            return 1;
          }
        }
        return (priorityMap.get(b.requirementId) ?? 0) - (priorityMap.get(a.requirementId) ?? 0);
      });
  }, [analysis.clarifications, analysis.requirements, statusFilter, focusedRequirementId]);

  const copyAllText = useMemo(() => {
    const activeQuestions = analysis.clarifications.filter((q) => q.status !== 'Deferred');
    if (activeQuestions.length === 0) return '';
    return activeQuestions
      .map((q, idx) => {
        const opts =
          q.suggestedOptions.length > 0
            ? `\n   Options: ${q.suggestedOptions.join(' / ')}`
            : '';
        return `${idx + 1}. [${q.requirementName}] ${q.question}${opts}`;
      })
      .join('\n\n');
  }, [analysis.clarifications]);

  const startEditing = (q: ClarificationQuestion) => {
    setEditingId(q.id);
    setEditDraft(q.question);
  };

  const saveEdit = (questionId: string) => {
    const trimmed = editDraft.trim();
    if (!trimmed) return;
    onUpdateQuestion(questionId, trimmed);
    setEditingId(null);
  };

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    setCustomError(null);
    if (!customReqId) {
      setCustomError('Please select a related requirement.');
      return;
    }
    if (customQuestionText.trim().length < 10) {
      setCustomError('Please enter a clear question of at least 10 characters.');
      return;
    }
    onAddCustomQuestion(
      customReqId,
      customQuestionText.trim(),
      customWhyText.trim() || 'Clarifies boundary conditions before project commitments.'
    );
    setCustomQuestionText('');
    setCustomWhyText('');
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#343B38]">
            Client Clarification
          </h1>
          <p className="mt-1.5 text-sm text-[#777A73]">
            Edit, copy, and track clarification questions for{' '}
            <span className="font-medium text-[#343B38]">{analysis.clientName}</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {copyAllText && (
            <CopyButton
              text={copyAllText}
              label="Copy All Questions"
              copiedLabel="All Copied"
              variant="secondary"
            />
          )}
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#557665] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#466253] transition-colors min-h-[36px] whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Add Question</span>
          </button>
        </div>
      </div>

      {/* Safeguard Note: Never Sends Automatically */}
      <div className="rounded-xl border border-[#E5E2D9] bg-[#E8EEE8]/60 px-4 py-3 flex items-start gap-2.5 text-xs text-[#343B38]">
        <Info className="h-4 w-4 text-[#557665] shrink-0 mt-0.5" aria-hidden="true" />
        <p className="leading-relaxed">
          <span className="font-semibold">Manual Control Only:</span> PARALLAX never sends messages
          automatically. Review and edit any question, copy it to your email or chat tool, and mark
          it <strong>Asked</strong> or <strong>Deferred</strong>.
        </p>
      </div>

      {/* Optional Add Custom Question Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          className="rounded-xl border border-[#B9D1C2] bg-white p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-[#343B38]">
              Add Custom Clarification Question
            </h2>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-xs text-[#777A73] hover:text-[#343B38]"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="custom-req" className="block text-xs font-medium text-[#343B38] mb-1">
                Related Requirement
              </label>
              <select
                id="custom-req"
                value={customReqId}
                onChange={(e) => setCustomReqId(e.target.value)}
                className="w-full rounded-lg border border-[#E5E2D9] bg-[#F7F5EF]/50 px-3 py-2 text-xs text-[#343B38] focus:border-[#557665] focus:outline-none"
              >
                {analysis.requirements.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.status})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="custom-why" className="block text-xs font-medium text-[#343B38] mb-1">
                Why This Matters
              </label>
              <input
                id="custom-why"
                type="text"
                value={customWhyText}
                onChange={(e) => setCustomWhyText(e.target.value)}
                placeholder="e.g., Prevents unexpected integration work"
                className="w-full rounded-lg border border-[#E5E2D9] bg-[#F7F5EF]/50 px-3 py-2 text-xs text-[#343B38] focus:border-[#557665] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="custom-q" className="block text-xs font-medium text-[#343B38] mb-1">
              Question Text
            </label>
            <textarea
              id="custom-q"
              rows={2}
              value={customQuestionText}
              onChange={(e) => {
                setCustomQuestionText(e.target.value);
                if (customError) setCustomError(null);
              }}
              placeholder="Write the exact question you want to ask the client..."
              className="w-full rounded-lg border border-[#E5E2D9] bg-[#F7F5EF]/50 p-3 text-sm text-[#343B38] focus:border-[#557665] focus:bg-white focus:outline-none"
            />
            {customError && <p className="mt-1 text-xs text-[#9B4E38]">{customError}</p>}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-lg bg-[#557665] px-4 py-2 text-xs font-medium text-white hover:bg-[#466253]"
            >
              Add to Clarification List
            </button>
          </div>
        </form>
      )}

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['All', 'Pending', 'Asked', 'Deferred'] as const).map((tab) => {
            const count =
              tab === 'All'
                ? analysis.clarifications.length
                : analysis.clarifications.filter((q) => q.status === tab).length;
            const active = statusFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors min-h-[36px] ${
                  active
                    ? 'bg-[#557665] text-white'
                    : 'bg-white border border-[#E5E2D9] text-[#777A73] hover:text-[#343B38]'
                }`}
              >
                <span>{tab}</span>
                <span className="font-mono tabular-nums opacity-85">{count}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onNavigate('reply')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#557665] hover:underline"
        >
          <span>Have a client reply? Resolve requirements</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Questions List */}
      {orderedQuestions.length === 0 ? (
        <div className="rounded-xl border border-[#E5E2D9] bg-white p-8 text-center">
          <p className="text-sm font-medium text-[#343B38]">No clarification questions in this view</p>
          <p className="mt-1 text-xs text-[#777A73]">
            Switch filters or add a custom clarification question above.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {orderedQuestions.map((q) => {
            const linkedReq = analysis.requirements.find((r) => r.id === q.requirementId);
            const priority = linkedReq ? calculatePriority(linkedReq) : 0;
            const isEditing = editingId === q.id;
            const isFocused = focusedRequirementId === q.requirementId;

            return (
              <div
                key={q.id}
                className={`rounded-xl border bg-white p-5 space-y-4 ${
                  isFocused ? 'border-[#557665]' : 'border-[#E5E2D9]'
                }`}
              >
                {/* Top Metadata + Status Controls */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#777A73]">
                    <span className="font-semibold text-[#343B38]">{q.requirementName}</span>
                    <span aria-hidden="true">&middot;</span>
                    <span className="font-mono tabular-nums">Priority {priority}</span>
                    {linkedReq && (
                      <>
                        <span aria-hidden="true">&middot;</span>
                        <span>Current status: {linkedReq.status}</span>
                      </>
                    )}
                  </div>

                  {/* Asked / Deferred / Pending Segmented Control */}
                  <div className="flex items-center gap-1 rounded-lg bg-[#F7F5EF] p-1 border border-[#E5E2D9] self-start sm:self-auto">
                    {(['Pending', 'Asked', 'Deferred'] as const).map((statusOption) => {
                      const active = q.status === statusOption;
                      return (
                        <button
                          key={statusOption}
                          type="button"
                          onClick={() => onUpdateStatus(q.id, statusOption)}
                          className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                            active
                              ? statusOption === 'Asked'
                                ? 'bg-[#557665] text-white'
                                : statusOption === 'Deferred'
                                  ? 'bg-[#777A73] text-white'
                                  : 'bg-white text-[#343B38] shadow-xs'
                              : 'text-[#777A73] hover:text-[#343B38]'
                          }`}
                        >
                          {statusOption}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Question Text or Inline Editor */}
                {isEditing ? (
                  <div className="space-y-2.5">
                    <textarea
                      rows={3}
                      value={editDraft}
                      onChange={(e) => setEditDraft(e.target.value)}
                      className="w-full rounded-lg border border-[#557665] bg-[#F7F5EF]/40 p-3 text-sm text-[#343B38] focus:bg-white focus:outline-none"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => saveEdit(q.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#557665] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#466253]"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Save Question</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E5E2D9] bg-white px-3 py-1.5 text-xs font-medium text-[#777A73] hover:text-[#343B38]"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Cancel</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm sm:text-base font-medium leading-relaxed text-[#343B38]">
                    {q.question}
                  </p>
                )}

                {/* Why This Matters */}
                <div className="rounded-lg border border-[#E5E2D9] bg-[#F7F5EF]/60 px-3.5 py-2.5 text-xs">
                  <span className="font-semibold text-[#343B38]">Why this matters: </span>
                  <span className="text-[#777A73]">{q.whyItMatters}</span>
                </div>

                {/* Suggested Answer Options */}
                {q.suggestedOptions.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-[#777A73] mb-1.5">
                      Suggested answer options to include
                    </p>
                    <ul className="space-y-1 text-xs text-[#343B38]">
                      {q.suggestedOptions.map((opt) => (
                        <li key={opt} className="flex items-start gap-2">
                          <span className="text-[#557665] font-mono">&bull;</span>
                          <span>{opt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Footer Actions */}
                <div className="pt-2 border-t border-[#E5E2D9] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <CopyButton
                      text={`${q.question}${
                        q.suggestedOptions.length > 0
                          ? `\nOptions:\n- ${q.suggestedOptions.join('\n- ')}`
                          : ''
                      }`}
                      label="Copy Question"
                      copiedLabel="Copied"
                    />
                    {!isEditing && (
                      <button
                        type="button"
                        onClick={() => startEditing(q)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E2D9] bg-white px-3 py-1.5 text-xs font-medium text-[#343B38] hover:bg-[#F7F5EF] transition-colors min-h-[36px]"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                    )}
                  </div>

                  {linkedReq && linkedReq.status !== 'Confirmed' && (
                    <button
                      type="button"
                      onClick={() => onNavigate('reply', q.requirementId)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#557665] hover:underline"
                    >
                      <span>Log client reply</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
