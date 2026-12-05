import { ArrowRight, CheckCircle2, Info, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { StatusBadge } from '../components/ui/StatusBadge';
import { calculatePriority, PageId, ScopeAnalysis } from '../types/parallax';

interface ScopeIntelligencePageProps {
  analysis: ScopeAnalysis;
  onUpdateScores: (
    requirementId: string,
    scores: { ambiguity: number; scopeImpact: number; relativeEffort: number }
  ) => void;
  onNavigate: (page: PageId, focusRequirementId?: string) => void;
}

export function ScopeIntelligencePage({
  analysis,
  onUpdateScores,
  onNavigate,
}: ScopeIntelligencePageProps) {
  const [showConfirmed, setShowConfirmed] = useState(false);

  const rankedRequirements = useMemo(() => {
    const filtered = showConfirmed
      ? [...analysis.requirements]
      : analysis.requirements.filter((r) => r.status !== 'Confirmed');

    return filtered.sort((a, b) => calculatePriority(b) - calculatePriority(a));
  }, [analysis.requirements, showConfirmed]);

  const unresolvedCount = analysis.requirements.filter((r) => r.status !== 'Confirmed').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#343B38]">
            Scope Intelligence
          </h1>
          <p className="mt-1.5 text-sm text-[#777A73]">
            Unresolved requirements ranked by clarification priority for{' '}
            <span className="font-medium text-[#343B38]">{analysis.title}</span>.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('clarification')}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#557665] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#466253] transition-colors min-h-[42px] whitespace-nowrap shrink-0"
        >
          <span>Prepare Clarification Questions</span>
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      </div>

      {/* Formula & Disclaimer Card */}
      <div className="rounded-xl border border-[#E5E2D9] bg-white p-5 sm:p-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5">
            <p className="text-xs font-medium text-[#777A73]">PARALLAX Prioritization Formula</p>
            <div className="mt-2 inline-flex items-center rounded-lg border border-[#B9D1C2] bg-[#E8EEE8] px-4 py-2.5 font-mono text-base sm:text-lg font-semibold text-[#343B38]">
              Priority = A &times; (S + E)
            </div>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#777A73]">
              <span>
                <strong className="font-mono text-[#343B38]">A</strong> = Ambiguity (1–5)
              </span>
              <span>
                <strong className="font-mono text-[#343B38]">S</strong> = Scope impact (1–5)
              </span>
              <span>
                <strong className="font-mono text-[#343B38]">E</strong> = Relative effort (1–5)
              </span>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-lg border border-[#E5E2D9] bg-[#F7F5EF]/70 p-4 flex items-start gap-3">
            <Info className="h-4 w-4 text-[#557665] shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-xs sm:text-sm leading-relaxed text-[#343B38]">
              <strong>Important:</strong> Priority scores strictly rank which ambiguities and missing
              requirements should be clarified with the client first. They do{' '}
              <strong>not</strong> predict exact project cost, development hours, or delivery dates.
            </p>
          </div>
        </div>
      </div>

      {/* View Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#777A73] font-mono tabular-nums">
          Showing {rankedRequirements.length}{' '}
          {showConfirmed ? 'total requirements' : 'unresolved requirements'}
        </p>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-[#343B38] cursor-pointer">
          <input
            type="checkbox"
            checked={showConfirmed}
            onChange={(e) => setShowConfirmed(e.target.checked)}
            className="h-4 w-4 rounded border-[#E5E2D9] text-[#557665] focus:ring-[#557665]"
          />
          <span>Include Confirmed items for comparison</span>
        </label>
      </div>

      {/* Ranked Table / Cards */}
      {unresolvedCount === 0 && !showConfirmed ? (
        <div className="rounded-xl border border-[#B9D1C2] bg-[#E8EEE8]/60 p-8 text-center">
          <CheckCircle2 className="mx-auto h-7 w-7 text-[#557665]" aria-hidden="true" />
          <h2 className="mt-3 font-display text-lg font-semibold text-[#343B38]">
            All requirements are confirmed
          </h2>
          <p className="mt-1 text-sm text-[#777A73]">
            Every identified requirement in this request is backed by verified client evidence.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('brief')}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#557665] px-4 py-2 text-xs font-medium text-white hover:bg-[#466253]"
          >
            <span>Open Project Brief</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {rankedRequirements.map((req, index) => {
            const priority = calculatePriority(req);
            const isHigh = priority >= 30;
            const isMedium = priority >= 18 && priority < 30;

            return (
              <div
                key={req.id}
                className="rounded-xl border border-[#E5E2D9] bg-white p-4 sm:p-5"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  {/* Left: Rank & Requirement */}
                  <div className="min-w-0 space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-xs font-semibold tabular-nums text-[#777A73]">
                        #{index + 1}
                      </span>
                      <StatusBadge status={req.status} compact />
                      <span className="text-xs text-[#777A73]">{req.category}</span>
                    </div>

                    <h2 className="font-display text-base font-semibold text-[#343B38]">
                      {req.name}
                    </h2>

                    <p className="text-xs leading-relaxed text-[#777A73]">{req.riskNote}</p>
                  </div>

                  {/* Middle: Adjustable A, S, E controls */}
                  <div className="flex flex-wrap items-center gap-3 sm:gap-4 shrink-0">
                    <div className="flex items-center gap-3 rounded-lg border border-[#E5E2D9] bg-[#F7F5EF]/60 px-3 py-2">
                      {(
                        [
                          { key: 'ambiguity', label: 'A', title: 'Ambiguity (1-5)', value: req.ambiguity },
                          { key: 'scopeImpact', label: 'S', title: 'Scope Impact (1-5)', value: req.scopeImpact },
                          { key: 'relativeEffort', label: 'E', title: 'Relative Effort (1-5)', value: req.relativeEffort },
                        ] as const
                      ).map((factor) => (
                        <div key={factor.key} className="flex flex-col items-center">
                          <label
                            htmlFor={`${req.id}-${factor.key}`}
                            className="font-mono text-[11px] font-medium text-[#777A73]"
                            title={factor.title}
                          >
                            {factor.label}
                          </label>
                          <select
                            id={`${req.id}-${factor.key}`}
                            value={factor.value}
                            onChange={(e) => {
                              const nextVal = Number(e.target.value);
                              onUpdateScores(req.id, {
                                ambiguity: factor.key === 'ambiguity' ? nextVal : req.ambiguity,
                                scopeImpact: factor.key === 'scopeImpact' ? nextVal : req.scopeImpact,
                                relativeEffort:
                                  factor.key === 'relativeEffort' ? nextVal : req.relativeEffort,
                              });
                            }}
                            aria-label={`${req.name} ${factor.title}`}
                            className="mt-0.5 rounded border border-[#E5E2D9] bg-white px-1.5 py-1 font-mono text-xs font-semibold tabular-nums text-[#343B38] focus:border-[#557665] focus:outline-none"
                          >
                            {[1, 2, 3, 4, 5].map((n) => (
                              <option key={n} value={n}>
                                {n}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>

                    {/* Priority Score Output */}
                    <div className="text-right min-w-[92px]">
                      <p className="text-[11px] text-[#777A73]">Priority Score</p>
                      <p
                        className={`font-mono text-xl font-bold tabular-nums ${
                          isHigh
                            ? 'text-[#9B4E38]'
                            : isMedium
                              ? 'text-[#8C5A2B]'
                              : 'text-[#557665]'
                        }`}
                      >
                        {priority}
                      </p>
                      <p className="font-mono text-[11px] text-[#777A73] tabular-nums">
                        {req.ambiguity} &times; ({req.scopeImpact}+{req.relativeEffort})
                      </p>
                    </div>

                    {req.status !== 'Confirmed' ? (
                      <button
                        type="button"
                        onClick={() => onNavigate('clarification', req.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E2D9] bg-white px-3 py-2 text-xs font-medium text-[#343B38] hover:bg-[#E8EEE8] transition-colors min-h-[38px] whitespace-nowrap"
                      >
                        <span>Clarify</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs text-[#557665] px-2">
                        <RotateCcw className="h-3.5 w-3.5 opacity-0" aria-hidden="true" />
                        <span>Verified</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
