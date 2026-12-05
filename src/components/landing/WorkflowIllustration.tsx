import {
  AlertCircle,
  CheckCircle2,
  FileText,
  HelpCircle,
  ScanSearch,
  ShieldCheck,
} from 'lucide-react';

export function WorkflowIllustration() {
  return (
    <div className="relative mx-auto w-full max-w-lg lg:max-w-none">
      {/* Subtle Architectural Background Shapes */}
      <div
        className="pointer-events-none absolute -right-4 -top-4 h-48 w-48 rounded-full bg-[#DCE8DF]/60 blur-2xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-5 -left-5 h-40 w-40 rounded-full bg-[#E8EEE8]/85 blur-xl"
        aria-hidden="true"
      />
      <svg
        className="pointer-events-none absolute -right-3 -top-3 h-24 w-24 text-[#E5E2D9]"
        viewBox="0 0 96 96"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <pattern id="parallax-grid-dots" width="12" height="12" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.25" fill="currentColor" />
          </pattern>
        </defs>
        <rect width="96" height="96" fill="url(#parallax-grid-dots)" />
      </svg>

      {/* Main Illustration Frame */}
      <div
        className="relative rounded-2xl border border-[#E5E2D9] bg-white p-5 sm:p-6 shadow-[0_18px_42px_-18px_rgba(52,59,56,0.12)]"
        role="img"
        aria-label="PARALLAX workflow diagram: Client Request leads to Evidence Verification, classifying items into Confirmed, Unclear, or Missing, producing a Clear Project Scope."
      >
        {/* Subtle Editorial Frame Caption */}
        <div className="flex items-center justify-between gap-3 border-b border-[#E5E2D9] pb-3.5">
          <span className="font-display text-xs font-semibold tracking-tight text-[#343B38]">
            Scope Alignment Pipeline
          </span>
          <span className="text-xs text-[#777A73]">Evidence-First Architecture</span>
        </div>

        <div className="mt-4 flex flex-col items-stretch">
          {/* Step 1: Client Request */}
          <div className="rounded-xl border border-[#E5E2D9] bg-[#F7F5EF]/80 p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E5E2D9] bg-white text-[#557665]">
                  <FileText className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-sm font-semibold text-[#343B38]">
                    Client Request
                  </p>
                  <p className="text-xs text-[#777A73]">
                    Raw email, brief, or discovery note
                  </p>
                </div>
              </div>
              <span className="font-mono text-[11px] font-medium text-[#777A73] shrink-0">
                Input
              </span>
            </div>

            {/* Abstract Schematic Text Lines (No Fake Data) */}
            <div className="mt-3 space-y-2 border-t border-[#E5E2D9]/80 pt-3" aria-hidden="true">
              <div className="flex items-center gap-2">
                <span className="h-2 w-16 rounded-full bg-[#E5E2D9]" />
                <span className="h-2 w-24 rounded-full bg-[#DCE8DF]" />
                <span className="h-2 flex-1 rounded-full bg-[#E5E2D9]/80" />
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2 w-12 rounded-full bg-[#E5E2D9]/80" />
                <span className="h-2 w-20 rounded-full bg-[#C9826B]/40" />
                <span className="h-2 w-14 rounded-full bg-[#E5E2D9]" />
                <span className="h-2 flex-1 rounded-full bg-[#DCE8DF]" />
              </div>
            </div>
          </div>

          {/* Connector 1 -> 2 */}
          <div className="flex justify-center py-1" aria-hidden="true">
            <svg className="h-6 w-6 text-[#557665]/60" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 2V20M12 20L7.5 15.5M12 20L16.5 15.5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          {/* Step 2: Evidence Verification */}
          <div className="rounded-xl border border-[#557665]/30 bg-[#E8EEE8]/75 p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#557665] text-white">
                  <ScanSearch className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-sm font-semibold text-[#343B38]">
                    Evidence Verification
                  </p>
                  <p className="text-xs text-[#777A73]">
                    Anchors every requirement to verbatim source text
                  </p>
                </div>
              </div>
              {/* Custom Parallax Optical Alignment Mark */}
              <svg
                className="h-8 w-8 shrink-0 text-[#557665]"
                viewBox="0 0 32 32"
                fill="none"
                aria-hidden="true"
              >
                <circle cx="13" cy="16" r="8" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.45" />
                <circle cx="19" cy="16" r="8" stroke="currentColor" strokeWidth="1.5" />
                <circle cx="16" cy="16" r="2" fill="currentColor" />
              </svg>
            </div>
          </div>

          {/* Branching Connector 2 -> 3 */}
          <div className="flex justify-center py-0.5" aria-hidden="true">
            <svg
              className="hidden sm:block h-7 w-full max-w-[340px] text-[#557665]/55"
              viewBox="0 0 340 28"
              fill="none"
              preserveAspectRatio="none"
            >
              <path
                d="M170 2V13M170 13H56V25M170 13V25M170 13H284V25"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <svg className="sm:hidden h-6 w-6 text-[#557665]/60" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 2V20M12 20L7.5 15.5M12 20L16.5 15.5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          {/* Step 3: Confirmed / Unclear / Missing */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="rounded-xl border border-[#557665]/30 bg-[#DCE8DF]/65 p-3">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#557665]" aria-hidden="true" />
                <span className="font-display text-xs font-semibold text-[#343B38]">
                  Confirmed
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-[#777A73]">
                Exact quote verified
              </p>
            </div>

            <div className="rounded-xl border border-[#E5E2D9] bg-[#F7F5EF] p-3">
              <div className="flex items-center gap-1.5">
                <HelpCircle className="h-4 w-4 shrink-0 text-[#777A73]" aria-hidden="true" />
                <span className="font-display text-xs font-semibold text-[#343B38]">
                  Unclear
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-[#777A73]">
                Ambiguous phrasing
              </p>
            </div>

            <div className="rounded-xl border border-[#C9826B]/45 bg-[#C9826B]/10 p-3">
              <div className="flex items-center gap-1.5">
                <AlertCircle className="h-4 w-4 shrink-0 text-[#C9826B]" aria-hidden="true" />
                <span className="font-display text-xs font-semibold text-[#343B38]">
                  Missing
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-[#777A73]">
                No evidence found
              </p>
            </div>
          </div>

          {/* Converging Connector 3 -> 4 */}
          <div className="flex justify-center py-0.5" aria-hidden="true">
            <svg
              className="hidden sm:block h-7 w-full max-w-[340px] text-[#557665]/55"
              viewBox="0 0 340 28"
              fill="none"
              preserveAspectRatio="none"
            >
              <path
                d="M56 2V13H170M170 2V25M284 2V13H170M170 25L165.5 20.5M170 25L174.5 20.5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <svg className="sm:hidden h-6 w-6 text-[#557665]/60" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 2V20M12 20L7.5 15.5M12 20L16.5 15.5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          {/* Step 4: Clear Project Scope */}
          <div className="rounded-xl bg-[#557665] px-4 py-3.5 text-white">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/15 text-white">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-sm font-semibold text-white">
                    Clear Project Scope
                  </p>
                  <p className="text-xs text-[#DCE8DF]">
                    Confirmed brief &amp; prioritized clarification path
                  </p>
                </div>
              </div>
              <span className="font-mono text-[11px] font-medium text-[#DCE8DF] shrink-0">
                Aligned
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
