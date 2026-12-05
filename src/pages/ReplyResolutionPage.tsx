import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { StatusBadge } from '../components/ui/StatusBadge';
import {
  BackendUnavailableError,
  resolveRequirement,
  resolveRequirementLocalDemo,
} from '../services/api';
import { PageId, ResolveResponse, ScopeAnalysis } from '../types/parallax';

interface ReplyResolutionPageProps {
  analysis: ScopeAnalysis;
  focusedRequirementId?: string | null;
  onApplyResolution: (
    requirementId: string,
    replyText: string,
    evaluation: ResolveResponse
  ) => void;
  onNavigate: (page: PageId) => void;
}

export function ReplyResolutionPage({
  analysis,
  focusedRequirementId,
  onApplyResolution,
  onNavigate,
}: ReplyResolutionPageProps) {
  const unresolved = analysis.requirements.filter((r) => r.status !== 'Confirmed');
  const initialReqId =
    focusedRequirementId && analysis.requirements.some((r) => r.id === focusedRequirementId)
      ? focusedRequirementId
      : unresolved[0]?.id || analysis.requirements[0]?.id || '';

  const [selectedReqId, setSelectedReqId] = useState(initialReqId);
  const [replyText, setReplyText] = useState('');
  const [workingAssumption, setWorkingAssumption] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [backendUnavailable, setBackendUnavailable] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [evaluation, setEvaluation] = useState<ResolveResponse | null>(null);
  const [appliedBanner, setAppliedBanner] = useState<string | null>(null);

  useEffect(() => {
    if (
      focusedRequirementId &&
      analysis.requirements.some((r) => r.id === focusedRequirementId)
    ) {
      setSelectedReqId(focusedRequirementId);
      setEvaluation(null);
      setAppliedBanner(null);
      setValidationError(null);
      setBackendUnavailable(false);
    }
  }, [focusedRequirementId, analysis.requirements]);

  const selectedReq = analysis.requirements.find((r) => r.id === selectedReqId);

  const insertSampleReply = (kind: 'concrete' | 'vague') => {
    setValidationError(null);
    setBackendUnavailable(false);
    setEvaluation(null);
    setAppliedBanner(null);

    if (kind === 'vague') {
      setReplyText('We just need it to look modern and go live asap.');
      return;
    }

    const name = selectedReq?.name.toLowerCase() || '';
    if (name.includes('page')) {
      setReplyText('We need 5 pages: Home, About, Services, Case Studies, and Contact.');
    } else if (name.includes('deadline') || name.includes('timeline')) {
      setReplyText('Our target launch date is June 15, roughly 4 weeks from kickoff.');
    } else if (name.includes('design')) {
      setReplyText(
        'We already have our brand kit in Figma and want to match the layout density of stripe.com/docs.'
      );
    } else if (name.includes('content')) {
      setReplyText(
        'We will provide all written copy and product photography in Google Drive by May 25.'
      );
    } else {
      setReplyText(
        'Confirmed for Phase 1: hosted on Vercel with our existing domain and delivered within 4 weeks.'
      );
    }
  };

  const validateInputs = (): boolean => {
    setValidationError(null);
    setAppliedBanner(null);

    if (!selectedReq) {
      setValidationError('Please select a requirement to evaluate.');
      return false;
    }

    if (replyText.trim().length < 3 && workingAssumption.trim().length < 3) {
      setValidationError('Please paste a client reply (or enter a working assumption) to evaluate.');
      return false;
    }

    return true;
  };

  const runBackendResolution = async () => {
    setBackendUnavailable(false);
    if (!validateInputs() || !selectedReq) return;

    setIsEvaluating(true);
    try {
      const result = await resolveRequirement(
        {
          analysisId: analysis.id,
          requirementId: selectedReq.id,
          replyText: replyText.trim(),
          workingAssumption: workingAssumption.trim() || undefined,
        },
        analysis
      );
      setEvaluation(result);
    } catch (err) {
      if (err instanceof BackendUnavailableError) {
        setBackendUnavailable(true);
      }
      setValidationError(
        err instanceof Error ? err.message : 'Unable to evaluate client reply.'
      );
    } finally {
      setIsEvaluating(false);
    }
  };

  const runLocalDemoResolution = async () => {
    if (!validateInputs() || !selectedReq) return;
    setBackendUnavailable(false);
    setValidationError(null);
    setIsEvaluating(true);
    try {
      const result = await resolveRequirementLocalDemo(
        {
          analysisId: analysis.id,
          requirementId: selectedReq.id,
          replyText: replyText.trim(),
          workingAssumption: workingAssumption.trim() || undefined,
        },
        analysis
      );
      setEvaluation(result);
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : 'Unable to evaluate in demo mode.');
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleEvaluate = async (e: FormEvent) => {
    e.preventDefault();
    await runBackendResolution();
  };

  const handleConfirmApply = () => {
    if (!selectedReq || !evaluation) return;
    onApplyResolution(selectedReq.id, replyText.trim(), evaluation);
    setAppliedBanner(
      evaluation.canConfirm
        ? `"${selectedReq.name}" updated to Confirmed with new verified evidence.`
        : `Reply logged for "${selectedReq.name}". Status remains ${evaluation.proposedStatus} until concrete specifics are provided.`
    );
    setReplyText('');
    setWorkingAssumption('');
    setEvaluation(null);
  };

  const allHistory = analysis.requirements.flatMap((req) =>
    (req.resolutionHistory || []).map((rec) => ({
      ...rec,
      requirementName: req.name,
    }))
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#343B38]">
            Client Reply Resolution
          </h1>
          <p className="mt-1.5 text-sm text-[#777A73]">
            Paste a client response, extract new evidence via{' '}
            <code className="font-mono text-[#557665]">POST /api/v1/resolve</code>, and re-evaluate
            requirement status.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('brief')}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#E5E2D9] bg-white px-4 py-2 text-xs font-medium text-[#343B38] hover:bg-[#E8EEE8] transition-colors min-h-[38px] whitespace-nowrap shrink-0"
        >
          <span>View Project Brief</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Evidence Rule Banner */}
      <div className="rounded-xl border border-[#E5E2D9] bg-[#E8EEE8]/65 px-4 py-3 flex items-start gap-2.5 text-xs text-[#343B38]">
        <ShieldAlert className="h-4 w-4 text-[#557665] shrink-0 mt-0.5" aria-hidden="true" />
        <p className="leading-relaxed">
          <span className="font-semibold">Evidence Gate:</span> Only verified, specific evidence
          from the client&apos;s reply can change a requirement to <strong>Confirmed</strong>.
          Vague replies keep the item unresolved.
        </p>
      </div>

      {appliedBanner && (
        <div
          role="status"
          className="rounded-xl border border-[#B9D1C2] bg-[#DCE8DF] px-4 py-3 flex items-center justify-between gap-3 text-xs font-medium text-[#343B38]"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#557665] shrink-0" aria-hidden="true" />
            <span>{appliedBanner}</span>
          </span>
          <button
            type="button"
            onClick={() => onNavigate('results')}
            className="text-[#557665] underline whitespace-nowrap"
          >
            View Updated Results
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Input Form */}
        <form
          onSubmit={handleEvaluate}
          className="lg:col-span-7 rounded-xl border border-[#E5E2D9] bg-white p-5 sm:p-6 space-y-5"
        >
          <div>
            <label
              htmlFor="resolve-req-select"
              className="block text-xs font-medium text-[#343B38] mb-1.5"
            >
              Select Related Requirement
            </label>
            <select
              id="resolve-req-select"
              value={selectedReqId}
              onChange={(e) => {
                setSelectedReqId(e.target.value);
                setEvaluation(null);
                setAppliedBanner(null);
                setValidationError(null);
                setBackendUnavailable(false);
              }}
              className="w-full rounded-lg border border-[#E5E2D9] bg-[#F7F5EF]/50 px-3.5 py-2.5 text-sm text-[#343B38] focus:border-[#557665] focus:bg-white focus:outline-none"
            >
              {analysis.requirements.map((req) => (
                <option key={req.id} value={req.id}>
                  {req.name} — [{req.status}]
                </option>
              ))}
            </select>
          </div>

          {selectedReq && (
            <div className="rounded-lg border border-[#E5E2D9] bg-[#F7F5EF]/60 p-3.5 space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#343B38]">Current Requirement State</span>
                <StatusBadge status={selectedReq.status} compact />
              </div>
              <p className="text-[#777A73]">
                Current evidence:{' '}
                {selectedReq.evidence ? (
                  <span className="font-mono text-[#343B38]">
                    &ldquo;{selectedReq.evidence}&rdquo;
                  </span>
                ) : (
                  <span className="italic text-[#9B4E38]">No evidence</span>
                )}
              </p>
            </div>
          )}

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <label htmlFor="client-reply-input" className="text-xs font-medium text-[#343B38]">
                Paste Client Reply
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => insertSampleReply('concrete')}
                  className="text-xs font-medium text-[#557665] hover:underline"
                >
                  Insert specific reply
                </button>
                <span className="text-[#E5E2D9]" aria-hidden="true">
                  |
                </span>
                <button
                  type="button"
                  onClick={() => insertSampleReply('vague')}
                  className="text-xs font-medium text-[#8C5A2B] hover:underline"
                >
                  Test vague reply
                </button>
              </div>
            </div>

            <textarea
              id="client-reply-input"
              rows={5}
              value={replyText}
              onChange={(e) => {
                setReplyText(e.target.value);
                setValidationError(null);
                setBackendUnavailable(false);
              }}
              placeholder="Paste the client's email or chat response addressing this requirement..."
              className="w-full rounded-lg border border-[#E5E2D9] bg-[#F7F5EF]/40 p-3.5 text-sm text-[#343B38] placeholder:text-[#777A73]/70 focus:border-[#557665] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="working-assumption-input"
              className="block text-xs font-medium text-[#343B38] mb-1.5"
            >
              Optional Working Assumption{' '}
              <span className="font-normal text-[#777A73]">
                (logged separately; never marks requirement Confirmed)
              </span>
            </label>
            <input
              id="working-assumption-input"
              type="text"
              value={workingAssumption}
              onChange={(e) => setWorkingAssumption(e.target.value)}
              placeholder="e.g., Assuming 5 standard marketing pages unless client specifies otherwise"
              className="w-full rounded-lg border border-[#E5E2D9] bg-[#F7F5EF]/40 px-3.5 py-2 text-xs text-[#343B38] placeholder:text-[#777A73]/70 focus:border-[#557665] focus:bg-white focus:outline-none"
            />
          </div>

          {validationError && (
            <div
              role="alert"
              className="rounded-lg border border-[#E6C3B8] bg-[#F9ECE8] p-3.5 space-y-2.5 text-xs text-[#9B4E38]"
            >
              <p className="flex items-start gap-1.5 font-medium">
                <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{validationError}</span>
              </p>
              <div className="flex flex-wrap items-center gap-2 pl-5">
                <button
                  type="button"
                  onClick={() => void runBackendResolution()}
                  disabled={isEvaluating}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#C9826B] bg-white px-2.5 py-1 text-xs font-medium text-[#343B38] hover:bg-[#F7F5EF]"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  <span>Retry Backend</span>
                </button>
                {backendUnavailable && (
                  <button
                    type="button"
                    onClick={() => void runLocalDemoResolution()}
                    disabled={isEvaluating}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E5E2D9] bg-[#F7F5EF] px-2.5 py-1 text-xs font-medium text-[#343B38] hover:bg-[#E8EEE8]"
                  >
                    <span>Evaluate in Offline Demo Mode</span>
                  </button>
                )}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={isEvaluating || !selectedReq}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#557665] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#466253] disabled:opacity-60 transition-colors min-h-[42px]"
          >
            {isEvaluating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Evaluating Reply...</span>
              </>
            ) : (
              <>
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Re-Evaluate Requirement</span>
              </>
            )}
          </button>
        </form>

        {/* Right: Evaluation Output & Status Transition */}
        <section className="lg:col-span-5 rounded-xl border border-[#E5E2D9] bg-white p-5 sm:p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#343B38]">
            Evidence Re-Evaluation
          </h2>

          {!evaluation ? (
            <div className="rounded-lg border border-dashed border-[#E5E2D9] bg-[#F7F5EF]/50 p-6 text-center text-xs text-[#777A73]">
              Paste a client reply and click <strong>Re-Evaluate Requirement</strong> to verify
              whether new evidence supports confirming the requirement.
            </div>
          ) : (
            <div className="space-y-4">
              {/* Source / Fallback Indicator */}
              {evaluation.source === 'demo-local' && (
                <div className="rounded-lg border border-[#E5E2D9] bg-[#E8EEE8]/60 px-3 py-2 text-xs text-[#343B38]">
                  Evaluated in <strong>Offline Demo Mode</strong> (not backend-verified).
                </div>
              )}
              {evaluation.source === 'api' && evaluation.aiFallbackMode && (
                <div className="rounded-lg border border-[#E4CEB4] bg-[#F7EFE4]/70 px-3 py-2 text-xs text-[#8C5A2B]">
                  {evaluation.aiStatusMessage ||
                    'Backend deterministic fallback mode evaluated this reply.'}
                </div>
              )}

              {/* Status Change Comparison */}
              <div className="rounded-lg border border-[#E5E2D9] bg-[#F7F5EF]/60 p-4">
                <p className="text-xs font-medium text-[#777A73] mb-2">Status Evaluation</p>
                <div className="flex flex-wrap items-center gap-2.5">
                  <StatusBadge status={evaluation.previousStatus} />
                  <ArrowRight className="h-4 w-4 text-[#777A73]" aria-hidden="true" />
                  <StatusBadge status={evaluation.proposedStatus} />
                </div>
              </div>

              {/* Extracted Evidence */}
              <div>
                <p className="text-xs font-medium text-[#777A73]">Extracted New Evidence</p>
                <p className="mt-1 rounded-lg border border-[#E5E2D9] bg-white px-3 py-2 font-mono text-xs text-[#343B38]">
                  {evaluation.extractedEvidence
                    ? `"${evaluation.extractedEvidence}"`
                    : 'No verifiable evidence extracted'}
                </p>
              </div>

              {/* Explanation */}
              <div
                className={`rounded-lg border p-3.5 text-xs leading-relaxed ${
                  evaluation.canConfirm
                    ? 'border-[#B9D1C2] bg-[#E8EEE8]/70 text-[#343B38]'
                    : 'border-[#E4CEB4] bg-[#F7EFE4]/80 text-[#8C5A2B]'
                }`}
              >
                {evaluation.explanation}
              </div>

              <button
                type="button"
                onClick={handleConfirmApply}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#557665] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#466253] transition-colors min-h-[42px]"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>
                  {evaluation.canConfirm
                    ? 'Apply Verified Confirmation'
                    : 'Log Reply (Keep Unresolved)'}
                </span>
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Resolution History */}
      {allHistory.length > 0 && (
        <section className="rounded-xl border border-[#E5E2D9] bg-white overflow-hidden">
          <div className="border-b border-[#E5E2D9] px-5 py-3.5">
            <h2 className="font-display text-sm font-semibold text-[#343B38]">
              Resolution Audit Trail
            </h2>
          </div>
          <div className="divide-y divide-[#E5E2D9]">
            {allHistory.map((item) => (
              <div
                key={item.id}
                className="p-4 sm:px-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-[#343B38]">{item.requirementName}</span>
                    <span className="text-[#777A73]">&middot;</span>
                    <span className="text-[#777A73]">
                      {item.previousStatus} &rarr; {item.newStatus}
                    </span>
                  </div>
                  <p className="text-xs text-[#777A73]">
                    Client reply: &ldquo;{item.replyText}&rdquo;
                  </p>
                  {item.extractedEvidence && (
                    <p className="font-mono text-xs text-[#557665]">
                      Verified quote: &ldquo;{item.extractedEvidence}&rdquo;
                    </p>
                  )}
                </div>
                <StatusBadge status={item.newStatus} compact />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
