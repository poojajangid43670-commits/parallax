import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  FileSearch,
  FileText,
  Gauge,
  ScanSearch,
  ShieldCheck,
} from 'lucide-react';
import { WorkflowIllustration } from '../components/landing/WorkflowIllustration';
import { LandingNavbar } from '../components/layout/LandingNavbar';
import { PageId } from '../types/parallax';

interface LandingPageProps {
  onNavigate: (page: PageId) => void;
  onTryCanonicalExample: () => void;
}

const HOW_IT_WORKS_STEPS = [
  {
    num: '01.',
    title: 'Paste a Client Request',
    icon: FileText,
    description:
      'Drop in a raw email, chat thread, or discovery note. PARALLAX reads the exact client phrasing without inventing requirements.',
  },
  {
    num: '02.',
    title: 'Identify Scope Gaps',
    icon: ScanSearch,
    description:
      'Every requirement is mapped to verbatim quotes as Confirmed, Unclear, or Missing so vague adjectives and silent omissions stand out immediately.',
  },
  {
    num: '03.',
    title: 'Align Expectations',
    icon: ClipboardCheck,
    description:
      'Ask prioritized clarification questions, re-evaluate client replies against new evidence, and assemble an editable project brief.',
  },
];

const CORE_FEATURES = [
  {
    num: '01',
    title: 'Evidence-Based Verification',
    icon: ShieldCheck,
    description:
      'Only requirements backed by exact, verifiable quotes from the client’s own words enter the Confirmed list. Unstated details stay explicitly Missing.',
  },
  {
    num: '02',
    title: 'Ambiguity Detection',
    icon: FileSearch,
    description:
      'Subjective phrases such as “modern,” “clean,” or “quickly” are highlighted inside the original request and flagged as Unclear until measurable criteria are agreed.',
  },
  {
    num: '03',
    title: 'Prioritized Clarification Questions',
    icon: Gauge,
    description:
      'Unresolved gaps are ranked by ambiguity, scope impact, and effort so you address the riskiest unknowns before quoting—without fabricating hours or cost.',
  },
  {
    num: '04',
    title: 'Editable Project Brief',
    icon: FileText,
    description:
      'Compile confirmed deliverables, open clarification items, and quarantined working assumptions into a structured, editable brief you control.',
  },
];

export function LandingPage({ onNavigate, onTryCanonicalExample }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-[#F7F5EF] text-[#343B38]">
      <LandingNavbar onNavigate={onNavigate} />

      {/* Hero Section */}
      <section className="relative overflow-hidden">
        {/* Subtle Architectural Background Accent */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[540px] bg-gradient-to-b from-[#E8EEE8]/45 via-[#F7F5EF]/20 to-transparent"
          aria-hidden="true"
        />

        <div className="relative mx-auto max-w-6xl px-4 pt-12 pb-16 sm:px-6 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center lg:gap-10">
            {/* Left Column: Value Proposition & CTAs */}
            <div className="lg:col-span-6">
              <p className="text-xs font-medium tracking-wide text-[#557665]">
                Evidence-driven scope intelligence for freelancers and small teams
              </p>
              <h1
                className="mt-4 font-display font-bold tracking-tight text-[#343B38] leading-[1.1]"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', textWrap: 'balance' }}
              >
                See the scope. Spot the gaps. Align expectations.
              </h1>
              <p className="mt-5 max-w-xl text-base sm:text-lg leading-relaxed text-[#777A73]">
                Turn ambiguous client messages into verified requirements, exact evidence quotes,
                prioritized clarification questions, and an editable project brief—without inventing
                assumptions.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => onNavigate('new-analysis')}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#557665] px-6 py-3 text-sm font-medium text-white shadow-sm hover:bg-[#466253] hover:-translate-y-px transition-all duration-200 min-h-[44px] whitespace-nowrap"
                >
                  <span>Analyze a Request</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onTryCanonicalExample}
                  className="inline-flex items-center justify-center rounded-lg border border-[#E5E2D9] bg-white px-5 py-3 text-sm font-medium text-[#343B38] hover:border-[#557665]/40 hover:bg-[#E8EEE8]/70 hover:-translate-y-px transition-all duration-200 min-h-[44px] whitespace-nowrap"
                >
                  Explore Demo Workspace
                </button>
              </div>
            </div>

            {/* Right Column: Custom Workflow Illustration */}
            <div className="lg:col-span-6">
              <WorkflowIllustration />
            </div>
          </div>
        </div>
      </section>

      {/* How It Works Section (3 Steps with Subtle Connectors) */}
      <section id="how-it-works" className="border-y border-[#E5E2D9] bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-wide text-[#557665]">How It Works</p>
            <h2
              className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#343B38]"
              style={{ textWrap: 'balance' }}
            >
              Three deliberate steps from raw inquiry to agreed scope
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#777A73]">
              Keep every deliverable anchored to written evidence before timelines or estimates are
              committed.
            </p>
          </div>

          <div className="relative mt-12">
            {/* Subtle Desktop Horizontal Connector Rule */}
            <div
              className="pointer-events-none hidden md:block absolute left-10 right-10 top-6 h-px bg-[#E5E2D9]"
              aria-hidden="true"
            />

            <div className="grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-10">
              {HOW_IT_WORKS_STEPS.map((step, index) => {
                const Icon = step.icon;
                return (
                  <div key={step.num} className="relative flex flex-col">
                    {/* Step Icon & Connector Row */}
                    <div className="flex items-center justify-between gap-4">
                      <div className="relative z-10 flex h-12 w-12 items-center justify-center rounded-xl border border-[#E5E2D9] bg-[#F7F5EF] text-[#557665]">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      {index < HOW_IT_WORKS_STEPS.length - 1 && (
                        <div
                          className="hidden md:flex items-center justify-center rounded-full bg-white px-2 text-[#557665]/60 relative z-10"
                          aria-hidden="true"
                        >
                          <ArrowRight className="h-4 w-4" />
                        </div>
                      )}
                    </div>

                    <div className="mt-5">
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono text-xs font-semibold tabular-nums text-[#557665]">
                          {step.num}
                        </span>
                        <h3 className="font-display text-lg font-semibold text-[#343B38]">
                          {step.title}
                        </h3>
                      </div>
                      <p className="mt-2.5 text-sm leading-relaxed text-[#777A73]">
                        {step.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Features Section (Clean Editorial 2x2 Hairline Layout) */}
      <section id="features" className="py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-medium tracking-wide text-[#557665]">Features</p>
              <h2
                className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#343B38]"
                style={{ textWrap: 'balance' }}
              >
                Built for evidence-first scope control
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-[#777A73]">
              Every view in the workspace traces directly back to verified client wording—never AI
              guesswork.
            </p>
          </div>

          {/* Editorial Hairline Matrix (Single outer container, 1px hairline dividers) */}
          <div className="mt-10 overflow-hidden rounded-2xl border border-[#E5E2D9] bg-[#E5E2D9] grid grid-cols-1 md:grid-cols-2 gap-px">
            {CORE_FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <article
                  key={feature.title}
                  className="bg-white p-7 sm:p-9 transition-colors duration-200 hover:bg-[#F7F5EF]/60"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#E8EEE8] text-[#557665]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <span className="font-mono text-xs tabular-nums text-[#777A73]">
                      {feature.num}
                    </span>
                  </div>

                  <h3 className="mt-5 font-display text-lg font-semibold text-[#343B38]">
                    {feature.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#777A73] max-w-md">
                    {feature.description}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Why PARALLAX */}
      <section id="why-parallax" className="border-y border-[#E5E2D9] bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium tracking-wide text-[#557665]">Why PARALLAX</p>
              <h2
                className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#343B38]"
                style={{ textWrap: 'balance' }}
              >
                Discipline before a single line of scope is promised
              </h2>
              <p className="mt-3 text-base leading-relaxed text-[#777A73]">
                Most tools rush to generate a polished proposal from thin air. PARALLAX keeps a
                strict boundary between verified client facts and unconfirmed assumptions.
              </p>
            </div>

            <div className="lg:col-span-7 divide-y divide-[#E5E2D9] border-t border-b border-[#E5E2D9] lg:border-t-0">
              {[
                {
                  title: 'Never invent requirements',
                  desc: 'Only statements directly backed by quoted client text enter the Confirmed list. Unstated items are surfaced explicitly as Missing.',
                },
                {
                  title: 'Never convert assumptions into confirmed facts',
                  desc: 'Working assumptions stay quarantined in their own brief section until the client verifies them in writing.',
                },
                {
                  title: 'You stay in full control of client communication',
                  desc: 'PARALLAX never sends emails or messages automatically. You edit, copy, send, and mark questions Asked on your terms.',
                },
              ].map((principle, idx) => (
                <div
                  key={principle.title}
                  className={`flex items-start gap-4 py-6 ${idx === 0 ? 'lg:pt-0' : ''}`}
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#DCE8DF]/75 text-[#557665] mt-0.5">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-semibold text-[#343B38]">
                      {principle.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#777A73]">{principle.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="relative overflow-hidden rounded-2xl border border-[#557665]/25 bg-[#DCE8DF]/60 px-6 py-10 sm:px-10 sm:py-12 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <h2
              className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#343B38]"
              style={{ textWrap: 'balance' }}
            >
              Audit your next client request before quoting
            </h2>
            <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-[#343B38]/80">
              Start with our illustrative demo workspace or paste a real inquiry to inspect every
              confirmed detail and missing requirement.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('new-analysis')}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#557665] px-5 py-3 text-sm font-medium text-white shadow-sm hover:bg-[#466253] hover:-translate-y-px transition-all duration-200 min-h-[44px] whitespace-nowrap"
            >
              <span>Analyze a Request</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onTryCanonicalExample}
              className="inline-flex items-center justify-center rounded-lg border border-[#E5E2D9] bg-white px-5 py-3 text-sm font-medium text-[#343B38] hover:bg-[#E8EEE8] transition-colors duration-200 min-h-[44px] whitespace-nowrap"
            >
              Explore Demo Workspace
            </button>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-[#E5E2D9] bg-white py-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#777A73]">
            <span className="font-display font-bold text-[#343B38]">PARALLAX</span>
            <span aria-hidden="true">&middot;</span>
            <span>See the scope. Spot the gaps. Align expectations.</span>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-[#777A73]">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="hover:text-[#343B38] transition-colors"
            >
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => onNavigate('new-analysis')}
              className="hover:text-[#343B38] transition-colors"
            >
              New Analysis
            </button>
            <button
              type="button"
              onClick={() => onNavigate('brief')}
              className="hover:text-[#343B38] transition-colors"
            >
              Project Brief
            </button>
            <span className="inline-flex items-center gap-1 text-[#557665]">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Evidence-First MVP</span>
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
