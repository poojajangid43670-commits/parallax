import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  HelpCircle,
  Plus,
} from 'lucide-react';
import { ActivityEntry, PageId, ScopeAnalysis } from '../types/parallax';

interface DashboardPageProps {
  analyses: ScopeAnalysis[];
  activeAnalysisId: string;
  activities: ActivityEntry[];
  onSelectAndOpen: (id: string, targetPage: PageId) => void;
  onNavigate: (page: PageId) => void;
}

function formatShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function DashboardPage({
  analyses,
  activeAnalysisId,
  activities,
  onSelectAndOpen,
  onNavigate,
}: DashboardPageProps) {
  const totals = analyses.reduce(
    (acc, analysis) => {
      for (const req of analysis.requirements) {
        if (req.status === 'Confirmed') acc.confirmed += 1;
        else if (req.status === 'Unclear') acc.unclear += 1;
        else acc.missing += 1;
      }
      return acc;
    },
    { confirmed: 0, unclear: 0, missing: 0 }
  );

  return (
    <div className="space-y-8">
      {/* Header Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#343B38]">
            Scope Workspace
          </h1>
          <p className="mt-1.5 text-sm text-[#777A73]">
            Review recent client request analyses, inspect unresolved gaps, and track brief
            readiness.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('new-analysis')}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#557665] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#466253] transition-colors min-h-[42px] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>New Analysis</span>
        </button>
      </div>

      {/* Summary Bar (Confirmed / Unclear / Missing across workspace) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[#E5E2D9] bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#777A73]">Confirmed Requirements</span>
            <CheckCircle2 className="h-4 w-4 text-[#557665]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#343B38]">
            {totals.confirmed}
          </p>
          <p className="mt-1 text-xs text-[#777A73]">Backed by quoted client evidence</p>
        </div>

        <div className="rounded-xl border border-[#E5E2D9] bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#777A73]">Unclear Requirements</span>
            <HelpCircle className="h-4 w-4 text-[#B0733B]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#8C5A2B]">
            {totals.unclear}
          </p>
          <p className="mt-1 text-xs text-[#777A73]">Vague terms needing criteria</p>
        </div>

        <div className="rounded-xl border border-[#E5E2D9] bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#777A73]">Missing Requirements</span>
            <AlertCircle className="h-4 w-4 text-[#C9826B]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#9B4E38]">
            {totals.missing}
          </p>
          <p className="mt-1 text-xs text-[#777A73]">No evidence found in requests</p>
        </div>
      </div>

      {/* Main Two-Column Grid: Recent Analyses + Recent Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Recent Analyses */}
        <section className="lg:col-span-8 rounded-xl border border-[#E5E2D9] bg-white overflow-hidden">
          <div className="border-b border-[#E5E2D9] px-5 py-4 flex items-center justify-between gap-4">
            <h2 className="font-display text-base font-semibold text-[#343B38]">
              Recent Analyses
            </h2>
            <span className="font-mono text-xs tabular-nums text-[#777A73]">
              {analyses.length} {analyses.length === 1 ? 'request' : 'requests'}
            </span>
          </div>

          {analyses.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-[#343B38]">No analyses yet</p>
              <p className="mt-1 text-xs text-[#777A73]">
                Paste a client inquiry to extract confirmed requirements and identify missing scope.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('new-analysis')}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#557665] px-4 py-2 text-xs font-medium text-white hover:bg-[#466253]"
              >
                <span>Analyze First Request</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#E5E2D9]">
              {analyses.map((item) => {
                const confirmed = item.requirements.filter((r) => r.status === 'Confirmed').length;
                const unclear = item.requirements.filter((r) => r.status === 'Unclear').length;
                const missing = item.requirements.filter((r) => r.status === 'Missing').length;
                const isActive = item.id === activeAnalysisId;

                return (
                  <div
                    key={item.id}
                    className={`p-5 transition-colors ${
                      isActive ? 'bg-[#E8EEE8]/45' : 'hover:bg-[#F7F5EF]/50'
                    }`}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#777A73]">
                          <span>{item.clientName}</span>
                          <span aria-hidden="true">&middot;</span>
                          <span>Updated {formatShortDate(item.updatedAt)}</span>
                          <span aria-hidden="true">&middot;</span>
                          <span>
                            {item.sourceMode === 'demo-illustrative'
                              ? 'Demo example'
                              : item.sourceMode === 'api-fallback'
                                ? 'API (AI fallback)'
                                : 'API verified'}
                          </span>
                          {isActive && (
                            <>
                              <span aria-hidden="true">&middot;</span>
                              <span className="font-medium text-[#557665]">Active</span>
                            </>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onSelectAndOpen(item.id, 'results')}
                          className="mt-1 text-left font-display text-base font-semibold text-[#343B38] hover:text-[#557665] transition-colors"
                        >
                          {item.title}
                        </button>
                        <p className="mt-1 text-xs text-[#777A73] line-clamp-2">
                          &ldquo;{item.rawRequest}&rdquo;
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onSelectAndOpen(item.id, 'results')}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E5E2D9] bg-white px-3 py-1.5 text-xs font-medium text-[#343B38] hover:bg-[#F7F5EF] transition-colors min-h-[36px] whitespace-nowrap"
                        >
                          <span>Results</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectAndOpen(item.id, 'brief')}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E5E2D9] bg-white px-3 py-1.5 text-xs font-medium text-[#343B38] hover:bg-[#F7F5EF] transition-colors min-h-[36px] whitespace-nowrap"
                        >
                          <FileText className="h-3.5 w-3.5 text-[#557665]" aria-hidden="true" />
                          <span>Brief</span>
                        </button>
                      </div>
                    </div>

                    {/* Breakdown Counts */}
                    <div className="mt-3.5 flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums">
                      <span className="text-[#365445]">{confirmed} Confirmed</span>
                      <span className="text-[#8C5A2B]">{unclear} Unclear</span>
                      <span className="text-[#9B4E38]">{missing} Missing</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent Activity */}
        <section className="lg:col-span-4 rounded-xl border border-[#E5E2D9] bg-white overflow-hidden">
          <div className="border-b border-[#E5E2D9] px-5 py-4 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#343B38]">
              Recent Activity
            </h2>
            <Clock className="h-4 w-4 text-[#777A73]" aria-hidden="true" />
          </div>

          {activities.length === 0 ? (
            <div className="p-6 text-xs text-[#777A73]">
              Actions taken during scope review will appear here.
            </div>
          ) : (
            <div className="divide-y divide-[#E5E2D9]">
              {activities.slice(0, 8).map((act) => (
                <div key={act.id} className="p-4">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#777A73]">
                    <span className="font-medium text-[#343B38] truncate">{act.action}</span>
                    <span className="shrink-0 tabular-nums">{formatShortDate(act.timestamp)}</span>
                  </div>
                  <p className="mt-1 text-xs font-medium text-[#557665] truncate">
                    {act.analysisTitle}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#777A73]">{act.detail}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
