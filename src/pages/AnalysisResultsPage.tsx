import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Gauge,
  HelpCircle,
  Info,
  MessageSquareReply,
  Search,
} from 'lucide-react';
import { Fragment, useMemo, useState } from 'react';
import { StatusBadge } from '../components/ui/StatusBadge';
import { PageId, RequirementItem, RequirementStatus, ScopeAnalysis } from '../types/parallax';

interface AnalysisResultsPageProps {
  analysis: ScopeAnalysis;
  onNavigate: (page: PageId, focusRequirementId?: string) => void;
}

type StatusFilter = 'All' | RequirementStatus;

interface HighlightSpan {
  start: number;
  end: number;
  reqId: string;
  status: RequirementStatus;
}

function buildHighlightedRequest(
  rawRequest: string,
  requirements: RequirementItem[],
  focusedReqId: string | null,
  onSelectReq: (reqId: string) => void,
  backendSession?: Record<string, unknown>
) {
  const spans: HighlightSpan[] = [];
  const reqStatusById = new Map(requirements.map((r) => [r.id, r.status]));

  const sessionSpans = Array.isArray(backendSession?.verified_spans)
    ? (backendSession.verified_spans as Array<{
        slot_id?: string;
        text?: string;
        start_offset?: number;
        end_offset?: number;
        source_type?: string;
      }>)
    : null;

  if (sessionSpans && sessionSpans.length > 0) {
    for (const sp of sessionSpans) {
      if (sp.source_type !== 'original_request') continue;
      if (
        typeof sp.start_offset === 'number' &&
        typeof sp.end_offset === 'number' &&
        sp.slot_id &&
        sp.start_offset >= 0 &&
        sp.end_offset <= rawRequest.length
      ) {
        const status = reqStatusById.get(sp.slot_id) || 'Unclear';
        spans.push({
          start: sp.start_offset,
          end: sp.end_offset,
          reqId: sp.slot_id,
          status,
        });
      }
    }
  } else {
    for (const req of requirements) {
      if (!req.evidence) continue;
      const idx = rawRequest.toLowerCase().indexOf(req.evidence.toLowerCase());
      if (idx !== -1) {
        spans.push({
          start: idx,
          end: idx + req.evidence.length,
          reqId: req.id,
          status: req.status,
        });
      }
    }
  }

  spans.sort((a, b) => a.start - b.start);
  const nonOverlapping: HighlightSpan[] = [];
  let cursor = 0;
  for (const s of spans) {
    if (s.start >= cursor) {
      nonOverlapping.push(s);
      cursor = s.end;
    }
  }

  if (nonOverlapping.length === 0) {
    return <span>{rawRequest}</span>;
  }

  const nodes: Array<{ key: string; text: string; span?: HighlightSpan }> = [];
  let pos = 0;

  for (const span of nonOverlapping) {
    if (span.start > pos) {
      nodes.push({ key: `t-${pos}`, text: rawRequest.slice(pos, span.start) });
    }
    nodes.push({
      key: `h-${span.reqId}-${span.start}`,
      text: rawRequest.slice(span.start, span.end),
      span,
    });
    pos = span.end;
  }

  if (pos < rawRequest.length) {
    nodes.push({ key: `t-${pos}`, text: rawRequest.slice(pos) });
  }

  return (
    <>
      {nodes.map((node) => {
        if (!node.span) {
          return <Fragment key={node.key}>{node.text}</Fragment>;
        }
        const isFocused = focusedReqId === node.span.reqId;
        const toneClass =
          node.span.status === 'Confirmed'
            ? 'bg-[#DCE8DF] text-[#343B38] border-b-2 border-[#557665]'
            : 'bg-[#F7EFE4] text-[#8C5A2B] border-b-2 border-[#C9826B]';

        return (
          <button
            key={node.key}
            type="button"
            onClick={() => onSelectReq(node.span!.reqId)}
            className={`inline rounded px-1 py-0.5 text-left transition-all ${toneClass} ${
              isFocused ? 'ring-2 ring-[#557665] ring-offset-1' : 'hover:opacity-85'
            }`}
            title="Click to inspect linked requirement in Evidence Breakdown"
          >
            {node.text}
          </button>
        );
      })}
    </>
  );
}

export function AnalysisResultsPage({ analysis, onNavigate }: AnalysisResultsPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [focusedReqId, setFocusedReqId] = useState<string | null>(null);

  const counts = useMemo(() => {
    if (analysis.summaryCounts) {
      return {
        all: analysis.summaryCounts.total,
        Confirmed: analysis.summaryCounts.Confirmed,
        Unclear: analysis.summaryCounts.Unclear,
        Missing: analysis.summaryCounts.Missing,
      };
    }
    return {
      all: analysis.requirements.length,
      Confirmed: analysis.requirements.filter((r) => r.status === 'Confirmed').length,
      Unclear: analysis.requirements.filter((r) => r.status === 'Unclear').length,
      Missing: analysis.requirements.filter((r) => r.status === 'Missing').length,
    };
  }, [analysis.requirements, analysis.summaryCounts]);

  const filteredRequirements = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return analysis.requirements.filter((req) => {
      if (statusFilter !== 'All' && req.status !== statusFilter) return false;
      if (!q) return true;
      return (
        req.name.toLowerCase().includes(q) ||
        req.category.toLowerCase().includes(q) ||
        (req.evidence ? req.evidence.toLowerCase().includes(q) : 'no evidence'.includes(q)) ||
        (req.vagueTerm && req.vagueTerm.toLowerCase().includes(q)) ||
        req.explanation.toLowerCase().includes(q)
      );
    });
  }, [analysis.requirements, searchQuery, statusFilter]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
    setFocusedReqId(id);
  };

  const handleSelectFromSource = (reqId: string) => {
    setStatusFilter('All');
    setSearchQuery('');
    setFocusedReqId(reqId);
    setExpandedIds((prev) => ({ ...prev, [reqId]: true }));
  };

  const vagueTermsList = useMemo(() => {
    const terms = analysis.requirements
      .map((r) => r.vagueTerm)
      .filter((t): t is string => Boolean(t));
    return Array.from(new Set(terms));
  }, [analysis.requirements]);

  const prioritisedGaps = useMemo(() => {
    const unresolved = analysis.requirements
      .filter((r) => r.status !== 'Confirmed')
      .map((r) => ({
        req: r,
        score: r.ambiguity * (r.scopeImpact + r.relativeEffort),
      }));

    if (analysis.priorityRanking && analysis.priorityRanking.length > 0) {
      const rankMap = new Map(
        analysis.priorityRanking.map((item, idx) => [item.slot_id, { idx, score: item.priority_score }])
      );
      unresolved.sort((a, b) => {
        const ra = rankMap.get(a.req.id);
        const rb = rankMap.get(b.req.id);
        if (ra && rb) return ra.idx - rb.idx;
        return b.score - a.score;
      });
    } else {
      unresolved.sort((a, b) => b.score - a.score);
    }
    return unresolved;
  }, [analysis.priorityRanking, analysis.requirements]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#777A73]">
            <span>{analysis.clientName}</span>
            <span aria-hidden="true">&middot;</span>
            <span>Evidence Breakdown</span>
          </div>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#343B38]">
            {analysis.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('intelligence')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E2D9] bg-white px-3.5 py-2 text-xs font-medium text-[#343B38] hover:bg-[#F7F5EF] transition-colors min-h-[38px]"
          >
            <span>Prioritize Gaps</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('clarification')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#557665] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#466253] transition-colors min-h-[38px]"
          >
            <span>Draft Clarifications</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Explicit Mode Notice: Demo vs Backend Fallback vs Backend AI Verified */}
      {analysis.sourceMode === 'api-verified' && (
        <div className="rounded-xl border border-[#B9D1C2] bg-[#E8EEE8]/60 px-4 py-3 flex items-start gap-2.5 text-xs text-[#343B38]">
          <CheckCircle2 className="h-4 w-4 text-[#557665] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            <span className="font-semibold">Verified Evidence Analysis:</span> Requirements marked{' '}
            <strong>Confirmed</strong> are backed by exact quotes verified against your client
            request. Unstated or vague items remain <strong>Missing</strong> or{' '}
            <strong>Unclear</strong>.
          </p>
        </div>
      )}

      {analysis.sourceMode === 'demo-illustrative' && (
        <div className="rounded-xl border border-[#E5E2D9] bg-[#E8EEE8]/65 px-4 py-3 flex items-start gap-2.5 text-xs text-[#343B38]">
          <Info className="h-4 w-4 text-[#557665] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            <span className="font-semibold">Illustrative Demo Results:</span> Classifications below
            are generated locally for demonstration and are not backend-verified AI results. Every{' '}
            <strong>Confirmed</strong> requirement requires verified supporting evidence.
          </p>
        </div>
      )}

      {analysis.sourceMode === 'api-fallback' && (
        <div className="rounded-xl border border-[#E4CEB4] bg-[#F7EFE4]/70 px-4 py-3 flex items-start gap-2.5 text-xs text-[#8C5A2B]">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            <span className="font-semibold">Backend Deterministic Fallback Mode:</span>{' '}
            {analysis.aiStatusMessage ||
              'AI provider was unavailable; backend conservative rules classified requirements using verbatim evidence only.'}
          </p>
        </div>
      )}

      {/* Total Counts Summary Bar (Confirmed / Unclear / Missing) */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'Confirmed' ? 'All' : 'Confirmed')}
          className={`rounded-xl border p-3.5 sm:p-4 text-left transition-colors ${
            statusFilter === 'Confirmed'
              ? 'border-[#557665] bg-[#DCE8DF]/60'
              : 'border-[#E5E2D9] bg-white hover:bg-[#F7F5EF]/60'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#365445]">Confirmed</span>
            <CheckCircle2 className="h-4 w-4 text-[#557665] shrink-0" aria-hidden="true" />
          </div>
          <p className="mt-1.5 font-mono text-xl sm:text-2xl font-bold tabular-nums text-[#343B38]">
            {counts.Confirmed}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'Unclear' ? 'All' : 'Unclear')}
          className={`rounded-xl border p-3.5 sm:p-4 text-left transition-colors ${
            statusFilter === 'Unclear'
              ? 'border-[#C9826B] bg-[#F7EFE4]/80'
              : 'border-[#E5E2D9] bg-white hover:bg-[#F7F5EF]/60'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#8C5A2B]">Unclear</span>
            <HelpCircle className="h-4 w-4 text-[#B0733B] shrink-0" aria-hidden="true" />
          </div>
          <p className="mt-1.5 font-mono text-xl sm:text-2xl font-bold tabular-nums text-[#8C5A2B]">
            {counts.Unclear}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'Missing' ? 'All' : 'Missing')}
          className={`rounded-xl border p-3.5 sm:p-4 text-left transition-colors ${
            statusFilter === 'Missing'
              ? 'border-[#C9826B] bg-[#F9ECE8]/90'
              : 'border-[#E5E2D9] bg-white hover:bg-[#F7F5EF]/60'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#9B4E38]">Missing</span>
            <AlertCircle className="h-4 w-4 text-[#C9826B] shrink-0" aria-hidden="true" />
          </div>
          <p className="mt-1.5 font-mono text-xl sm:text-2xl font-bold tabular-nums text-[#9B4E38]">
            {counts.Missing}
          </p>
        </button>
      </div>

      {/* Side-by-Side Split Layout: Original Request + Evidence Breakdown Table */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Pane: Original Client Request with Highlighted Phrases */}
        <section className="lg:col-span-5 lg:sticky lg:top-20 rounded-xl border border-[#E5E2D9] bg-white overflow-hidden">
          <div className="border-b border-[#E5E2D9] bg-[#F7F5EF]/70 px-5 py-3.5 flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-[#343B38]">
              Original Client Request
            </h2>
            <span className="text-xs text-[#777A73]">Highlighted phrases</span>
          </div>

          <div className="p-5">
            <p className="text-sm sm:text-base leading-relaxed text-[#343B38] whitespace-pre-wrap">
              {buildHighlightedRequest(
                analysis.rawRequest,
                analysis.requirements,
                focusedReqId,
                handleSelectFromSource,
                analysis.backendSession
              )}
            </p>

            {/* Legend */}
            <div className="mt-5 pt-4 border-t border-[#E5E2D9] flex flex-wrap items-center gap-4 text-xs text-[#777A73]">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-3 w-3 rounded bg-[#DCE8DF] border border-[#557665]" />
                <span>Confirmed evidence</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-3 w-3 rounded bg-[#F7EFE4] border border-[#C9826B]" />
                <span>Unclear / vague term</span>
              </span>
            </div>

            {/* Vague-term indicators summary */}
            {vagueTermsList.length > 0 && (
              <div className="mt-4 rounded-lg border border-[#E4CEB4] bg-[#F7EFE4]/60 p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#8C5A2B]">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Vague terms flagged</span>
                </div>
                <p className="mt-1 text-xs text-[#343B38] leading-relaxed">
                  {vagueTermsList.map((term, idx) => (
                    <Fragment key={term}>
                      <code className="font-mono font-medium">&ldquo;{term}&rdquo;</code>
                      {idx < vagueTermsList.length - 1 ? ', ' : ''}
                    </Fragment>
                  ))}
                  {' — '}requires measurable criteria before confirming.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Right Pane: Evidence Breakdown Table */}
        <section className="lg:col-span-7 rounded-xl border border-[#E5E2D9] bg-white overflow-hidden">
          {/* Header + Search & Filter Controls */}
          <div className="border-b border-[#E5E2D9] p-4 sm:px-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-[#343B38]">
                Evidence Breakdown
              </h2>
              <span className="font-mono text-xs tabular-nums text-[#777A73]">
                {filteredRequirements.length} of {counts.all} items
              </span>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777A73]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search requirements or evidence..."
                  aria-label="Search requirements or evidence"
                  className="w-full rounded-lg border border-[#E5E2D9] bg-[#F7F5EF]/50 py-2 pl-9 pr-3 text-xs sm:text-sm text-[#343B38] placeholder:text-[#777A73] focus:border-[#557665] focus:bg-white focus:outline-none"
                />
              </div>

              <div
                className="flex flex-wrap items-center gap-1"
                role="tablist"
                aria-label="Filter requirements by status"
              >
                {(['All', 'Confirmed', 'Unclear', 'Missing'] as const).map((tab) => {
                  const active = statusFilter === tab;
                  const count = tab === 'All' ? counts.all : counts[tab];
                  return (
                    <button
                      key={tab}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setStatusFilter(tab)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors min-h-[34px] whitespace-nowrap ${
                        active
                          ? 'bg-[#557665] text-white'
                          : 'bg-[#F7F5EF] text-[#777A73] hover:text-[#343B38] hover:bg-[#E8EEE8]'
                      }`}
                    >
                      <span>{tab}</span>
                      <span className="font-mono tabular-nums opacity-85">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Structured Requirement | Status | Evidence Table */}
          {filteredRequirements.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-[#343B38]">No matching requirements</p>
              <p className="mt-1 text-xs text-[#777A73]">
                Try clearing your search term or switching the status filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('All');
                }}
                className="mt-3 rounded-lg border border-[#E5E2D9] bg-[#F7F5EF] px-3 py-1.5 text-xs font-medium text-[#343B38] hover:bg-[#E8EEE8]"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div>
              {/* Column Header (Desktop / Tablet) */}
              <div className="hidden sm:grid sm:grid-cols-12 gap-3 border-b border-[#E5E2D9] bg-[#F7F5EF]/60 px-5 py-2.5 text-xs font-medium text-[#777A73]">
                <div className="col-span-5">Requirement</div>
                <div className="col-span-3">Status</div>
                <div className="col-span-4">Verified Evidence</div>
              </div>

              <div className="divide-y divide-[#E5E2D9]">
                {filteredRequirements.map((req) => {
                  const isExpanded = Boolean(expandedIds[req.id]);
                  const isFocused = focusedReqId === req.id;

                  return (
                    <div
                      key={req.id}
                      className={`transition-colors ${
                        isFocused ? 'bg-[#E8EEE8]/45' : 'hover:bg-[#F7F5EF]/45'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleExpand(req.id)}
                        aria-expanded={isExpanded}
                        className="w-full px-4 py-3.5 sm:px-5 text-left grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-center sm:gap-3"
                      >
                        {/* Requirement Name */}
                        <div className="sm:col-span-5 min-w-0">
                          <p className="font-display text-sm font-semibold text-[#343B38]">
                            {req.name}
                          </p>
                          <p className="mt-0.5 text-xs text-[#777A73]">
                            {req.category}
                            {req.vagueTerm ? ` · Vague: "${req.vagueTerm}"` : ''}
                          </p>
                        </div>

                        {/* Status Badge */}
                        <div className="sm:col-span-3 flex items-center">
                          <StatusBadge status={req.status} compact />
                        </div>

                        {/* Exact Supporting Evidence or "No evidence" */}
                        <div className="sm:col-span-4 flex items-center justify-between gap-2 min-w-0">
                          {req.evidence ? (
                            <span className="font-mono text-xs text-[#343B38] break-words">
                              &ldquo;{req.evidence}&rdquo;
                            </span>
                          ) : (
                            <span className="font-mono text-xs italic text-[#9B4E38]">
                              No evidence
                            </span>
                          )}

                          {isExpanded ? (
                            <ChevronUp
                              className="h-4 w-4 text-[#777A73] shrink-0"
                              aria-hidden="true"
                            />
                          ) : (
                            <ChevronDown
                              className="h-4 w-4 text-[#777A73] shrink-0"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                      </button>

                      {/* Expandable Details */}
                      {isExpanded && (
                        <div className="border-t border-[#E5E2D9] bg-[#F7F5EF]/50 px-4 py-4 sm:px-5 space-y-3 text-xs">
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                              <p className="font-semibold text-[#343B38]">Assessment Explanation</p>
                              <p className="mt-1 leading-relaxed text-[#777A73]">
                                {req.explanation}
                              </p>
                            </div>
                            <div>
                              <p className="font-semibold text-[#343B38]">Scope Risk Note</p>
                              <p className="mt-1 leading-relaxed text-[#777A73]">{req.riskNote}</p>
                            </div>
                          </div>

                          {req.status !== 'Confirmed' && (
                            <div className="pt-1 flex flex-wrap items-center gap-2.5">
                              <button
                                type="button"
                                onClick={() => onNavigate('reply', req.id)}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#557665] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#466253] transition-colors min-h-[34px]"
                              >
                                <span>Resolve with Client Reply</span>
                                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onNavigate('clarification', req.id)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E2D9] bg-white px-3 py-1.5 text-xs font-medium text-[#343B38] hover:bg-[#E8EEE8] transition-colors min-h-[34px]"
                              >
                                <span>Draft Clarification Question</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Prioritised Gaps & Draft Clarifications Summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
        {/* Prioritised Gaps */}
        <section className="rounded-xl border border-[#E5E2D9] bg-white overflow-hidden">
          <div className="border-b border-[#E5E2D9] px-5 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Gauge className="h-4 w-4 text-[#557665]" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold text-[#343B38]">
                Prioritised Gaps
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('intelligence')}
              className="text-xs font-medium text-[#557665] hover:underline whitespace-nowrap"
            >
              Adjust Priority Scores
            </button>
          </div>

          {prioritisedGaps.length === 0 ? (
            <div className="p-5 text-xs text-[#777A73]">
              All tracked requirements are confirmed with verified evidence.
            </div>
          ) : (
            <div className="divide-y divide-[#E5E2D9]">
              {prioritisedGaps.slice(0, 5).map(({ req, score }, idx) => (
                <div
                  key={req.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F7F5EF]/45 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#777A73] tabular-nums">
                        #{idx + 1}
                      </span>
                      <span className="font-display text-sm font-semibold text-[#343B38] truncate">
                        {req.name}
                      </span>
                      <StatusBadge status={req.status} compact />
                    </div>
                    <p className="mt-1 text-xs text-[#777A73] line-clamp-1">{req.riskNote}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-mono text-sm font-bold tabular-nums text-[#343B38]">
                      {score}
                    </span>
                    <p className="text-[11px] text-[#777A73]">Priority</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Draft Clarifications */}
        <section className="rounded-xl border border-[#E5E2D9] bg-white overflow-hidden">
          <div className="border-b border-[#E5E2D9] px-5 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <MessageSquareReply className="h-4 w-4 text-[#557665]" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold text-[#343B38]">
                Draft Clarifications
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('clarification')}
              className="text-xs font-medium text-[#557665] hover:underline whitespace-nowrap"
            >
              Open Clarification Studio
            </button>
          </div>

          {analysis.clarifications.length === 0 ? (
            <div className="p-5 text-xs text-[#777A73]">
              No open clarification questions remain for this request.
            </div>
          ) : (
            <div className="divide-y divide-[#E5E2D9]">
              {analysis.clarifications.slice(0, 5).map((q) => (
                <div
                  key={q.id}
                  className="px-5 py-3.5 space-y-1.5 hover:bg-[#F7F5EF]/45 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#557665]">
                      {q.requirementName}
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigate('reply', q.requirementId)}
                      className="text-xs font-medium text-[#343B38] hover:text-[#557665] hover:underline whitespace-nowrap"
                    >
                      Resolve Reply
                    </button>
                  </div>
                  <p className="text-sm text-[#343B38] leading-snug">{q.question}</p>
                  <p className="text-xs text-[#777A73] leading-relaxed">{q.whyItMatters}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
