import {
  BriefDeliverable,
  ClarificationQuestion,
  ProjectBrief,
  RequirementItem,
  RequirementStatus,
  ResolveResponse,
  ScopeAnalysis,
} from '../types/parallax';

const CANONICAL_EXAMPLE = 'Build a modern, mobile-friendly website quickly.';

const VAGUE_TERMS_DICT: Array<{ term: string; category: string; why: string }> = [
  { term: 'modern', category: 'Design', why: 'Subjective aesthetic descriptor with no visual reference, layout density, or brand guidelines.' },
  { term: 'quickly', category: 'Timeline', why: 'Relative urgency without a calendar date, milestone window, or launch dependency.' },
  { term: 'asap', category: 'Timeline', why: 'Unbounded urgency that creates misaligned delivery expectations.' },
  { term: 'soon', category: 'Timeline', why: 'No concrete target date or review cadence specified.' },
  { term: 'fast', category: 'Performance / Timeline', why: 'Ambiguous between delivery speed and runtime performance metrics.' },
  { term: 'clean', category: 'Design', why: 'Subjective visual preference without typography, spacing, or component references.' },
  { term: 'sleek', category: 'Design', why: 'Aesthetic adjective lacking concrete reference sites or design tokens.' },
  { term: 'simple', category: 'Scope', why: 'Clients often call complex workflows "simple" without listing states or edge cases.' },
  { term: 'user-friendly', category: 'UX', why: 'General usability goal with no defined user personas, accessibility level, or flows.' },
  { term: 'seamless', category: 'Integration / UX', why: 'Hides technical complexity around data sync, error handling, and edge states.' },
  { term: 'scalable', category: 'Architecture', why: 'Undefined traffic volume, concurrency, or growth horizon.' },
  { term: 'affordable', category: 'Budget', why: 'No numeric budget range or phased scope constraint.' },
  { term: 'budget-friendly', category: 'Budget', why: 'No ceiling or trade-off priority established.' },
  { term: 'flexible', category: 'Scope', why: 'Unclear which fields, layouts, or workflows must be configurable.' },
  { term: 'professional', category: 'Design / Content', why: 'Unclear visual tone, photography needs, and brand assets.' },
];

function extractQuotedMatch(text: string, patterns: RegExp[]): string | null {
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match && match[0]) {
      return match[0].trim();
    }
  }
  return null;
}

function buildClarificationsForRequirements(requirements: RequirementItem[]): ClarificationQuestion[] {
  const unresolved = requirements.filter((r) => r.status !== 'Confirmed');

  return unresolved.map((req, idx) => {
    const lower = req.name.toLowerCase();

    if (lower.includes('design') || lower.includes('brand') || lower.includes('ui')) {
      return {
        id: `clar-${req.id}-${idx}`,
        requirementId: req.id,
        requirementName: req.name,
        question: req.vagueTerm
          ? `You mentioned "${req.vagueTerm}" for the visual direction. Could you share 2–3 reference websites you like and confirm whether brand guidelines (logo, colors, fonts) already exist?`
          : 'Do you have existing brand guidelines, typography, and color palettes, or should visual direction be included in scope?',
        whyItMatters: 'Prevents subjective redesign cycles after layout implementation begins.',
        suggestedOptions: [
          'We have a Figma / brand kit ready',
          'Here are 2–3 reference URLs to guide style',
          'Need visual direction proposed as part of scope',
        ],
        status: 'Pending',
      };
    }

    if (lower.includes('deadline') || lower.includes('timeline') || lower.includes('launch')) {
      return {
        id: `clar-${req.id}-${idx}`,
        requirementId: req.id,
        requirementName: req.name,
        question: req.vagueTerm
          ? `To plan milestones around "${req.vagueTerm}", what is your target launch date, and is it tied to a fixed external event?`
          : 'What is your target launch date, and how quickly can your team turn around feedback between review rounds?',
        whyItMatters: 'Establishes realistic sprint pacing, review windows, and rush-fee boundaries.',
        suggestedOptions: [
          'Target launch within 3–4 weeks',
          'Fixed launch date (please specify calendar date)',
          'Flexible timeline — quality over speed',
        ],
        status: 'Pending',
      };
    }

    if (lower.includes('page') || lower.includes('screen') || lower.includes('view')) {
      return {
        id: `clar-${req.id}-${idx}`,
        requirementId: req.id,
        requirementName: req.name,
        question: 'How many distinct pages or unique layout templates are required for the initial launch (for example: Home, About, Services, Contact)?',
        whyItMatters: 'Page count and unique layout complexity directly drive design and build effort.',
        suggestedOptions: [
          'Single-page landing site (4–6 sections)',
          'Standard 4–5 page marketing site',
          '6+ pages or dynamic CMS collections',
        ],
        status: 'Pending',
      };
    }

    if (lower.includes('content') || lower.includes('copy')) {
      return {
        id: `clar-${req.id}-${idx}`,
        requirementId: req.id,
        requirementName: req.name,
        question: 'Who will provide final copywriting, imagery, and product assets—and when will those assets be ready before build?',
        whyItMatters: 'Missing or late client copy is the most common cause of stalled website launches.',
        suggestedOptions: [
          'Client will supply final copy and images before design',
          'Client provides rough draft; freelancer edits for web',
          'Copywriting and asset sourcing should be quoted separately',
        ],
        status: 'Pending',
      };
    }

    if (lower.includes('hosting') || lower.includes('domain') || lower.includes('deploy')) {
      return {
        id: `clar-${req.id}-${idx}`,
        requirementId: req.id,
        requirementName: req.name,
        question: 'Where should the finished site be hosted, and do you already have domain/DNS access ready?',
        whyItMatters: 'Avoids launch-day delays around registrar access, SSL, or CMS hosting fees.',
        suggestedOptions: [
          'Client already has hosting & domain (Vercel / Netlify / Webflow / WP)',
          'Need recommendation and initial setup included',
        ],
        status: 'Pending',
      };
    }

    if (lower.includes('budget')) {
      return {
        id: `clar-${req.id}-${idx}`,
        requirementId: req.id,
        requirementName: req.name,
        question: 'Do you have an allocated budget range for this phase so we can align deliverables accordingly?',
        whyItMatters: 'Ensures proposed technical architecture and polish match financial constraints.',
        suggestedOptions: [
          'Under $2,500 (focused MVP scope)',
          '$2,500 – $6,000 (custom responsive build)',
          '$6,000+ (full custom design + integrations)',
        ],
        status: 'Pending',
      };
    }

    return {
      id: `clar-${req.id}-${idx}`,
      requirementId: req.id,
      requirementName: req.name,
      question: `Could you clarify the exact scope and acceptance criteria for "${req.name}"${req.vagueTerm ? ` (currently described as "${req.vagueTerm}")` : ''}?`,
      whyItMatters: req.riskNote,
      suggestedOptions: [
        'Required for initial launch (Phase 1)',
        'Nice-to-have for Phase 2 after launch',
        'Out of scope for this engagement',
      ],
      status: 'Pending',
    };
  });
}

export function buildBriefFromAnalysis(
  title: string,
  rawRequest: string,
  requirements: RequirementItem[],
  clarifications: ClarificationQuestion[],
  existingBrief?: Partial<ProjectBrief>
): ProjectBrief {
  const confirmed = requirements.filter((r) => r.status === 'Confirmed');
  const deliverables: BriefDeliverable[] =
    existingBrief?.deliverables && existingBrief.deliverables.length > 0
      ? existingBrief.deliverables
      : confirmed.map((req, index) => ({
          id: `del-${req.id}-${index}`,
          text: `${req.name} (evidenced by "${req.evidence}")`,
          completed: false,
          linkedRequirementId: req.id,
        }));

  const defaultOverview =
    existingBrief?.overview ||
    `Project "${title}" based strictly on verified client evidence. ${confirmed.length} requirement${confirmed.length === 1 ? '' : 's'} confirmed from client statements; ${requirements.length - confirmed.length} item${requirements.length - confirmed.length === 1 ? '' : 's'} remain open pending client clarification.`;

  const defaultAssumptions =
    existingBrief?.workingAssumptions && existingBrief.workingAssumptions.length > 0
      ? existingBrief.workingAssumptions
      : [
          'Work proceeds only on confirmed deliverables; unconfirmed items are excluded from fixed pricing.',
          'Client feedback turnaround is assumed within 2 business days per milestone.',
          'Third-party hosting, font licenses, and paid plugins are billed directly to the client.',
        ];

  void rawRequest;
  void clarifications;

  return {
    overview: defaultOverview,
    deliverables,
    workingAssumptions: defaultAssumptions,
    lastUpdated: new Date().toISOString(),
  };
}

export function analyzeClientRequestDemo(rawInput: string, customTitle?: string, customClient?: string): ScopeAnalysis {
  const trimmed = rawInput.trim();
  const normalized = trimmed.toLowerCase();
  const now = new Date().toISOString();
  const id = `an-${Date.now()}`;

  // Exact canonical example from the PARALLAX proposal
  if (trimmed === CANONICAL_EXAMPLE || normalized === 'build a modern, mobile-friendly website quickly.') {
    const requirements: RequirementItem[] = [
      {
        id: 'req-web-1',
        name: 'Website requested',
        category: 'Deliverable',
        status: 'Confirmed',
        evidence: 'website',
        vagueTerm: null,
        explanation: 'The client explicitly requests a website as the core deliverable.',
        riskNote: 'Core deliverable is confirmed, though platform/CMS choice is still open.',
        ambiguity: 1,
        scopeImpact: 4,
        relativeEffort: 3,
      },
      {
        id: 'req-mob-2',
        name: 'Mobile responsiveness',
        category: 'Technical',
        status: 'Confirmed',
        evidence: 'mobile-friendly',
        vagueTerm: null,
        explanation: 'Responsive mobile layout support is explicitly stated in the request.',
        riskNote: 'Verify minimum supported breakpoints during design review.',
        ambiguity: 1,
        scopeImpact: 3,
        relativeEffort: 2,
      },
      {
        id: 'req-des-3',
        name: 'Design style',
        category: 'Design',
        status: 'Unclear',
        evidence: 'modern',
        vagueTerm: 'modern',
        explanation: '"modern" is subjective and gives no concrete layout, typography, or brand reference.',
        riskNote: 'High risk of subjective design revisions without visual benchmarks.',
        ambiguity: 4,
        scopeImpact: 4,
        relativeEffort: 3,
      },
      {
        id: 'req-dead-4',
        name: 'Deadline',
        category: 'Timeline',
        status: 'Unclear',
        evidence: 'quickly',
        vagueTerm: 'quickly',
        explanation: '"quickly" expresses urgency without specifying a calendar date or review cadence.',
        riskNote: 'Mismatched timeline expectations can trigger rush conflict mid-project.',
        ambiguity: 5,
        scopeImpact: 4,
        relativeEffort: 2,
      },
      {
        id: 'req-pages-5',
        name: 'Number of pages',
        category: 'Scope',
        status: 'Missing',
        evidence: null,
        vagueTerm: null,
        explanation: 'No page count, sitemap, or template list appears anywhere in the client request.',
        riskNote: 'Cannot estimate build effort reliably until page count is bounded.',
        ambiguity: 5,
        scopeImpact: 5,
        relativeEffort: 4,
      },
      {
        id: 'req-content-6',
        name: 'Content responsibility',
        category: 'Content',
        status: 'Missing',
        evidence: null,
        vagueTerm: null,
        explanation: 'Request does not state whether the client or contractor supplies copy, photos, and icons.',
        riskNote: 'Unassigned copywriting frequently stalls project delivery and causes scope creep.',
        ambiguity: 4,
        scopeImpact: 4,
        relativeEffort: 3,
      },
    ];

    const clarifications = buildClarificationsForRequirements(requirements);
    const title = customTitle?.trim() || 'Quick Mobile-Friendly Website';

    return {
      id,
      title,
      clientName: customClient?.trim() || 'Prospective Client',
      createdAt: now,
      updatedAt: now,
      sourceMode: 'demo-illustrative',
      rawRequest: trimmed,
      requirements,
      clarifications,
      brief: buildBriefFromAnalysis(title, trimmed, requirements, clarifications),
    };
  }

  // General deterministic evidence-first extractor for arbitrary user inputs
  const requirements: RequirementItem[] = [];
  let reqCounter = 1;
  const pushReq = (item: Omit<RequirementItem, 'id'>) => {
    requirements.push({ ...item, id: `req-${Date.now()}-${reqCounter++}` });
  };

  // 1. Core deliverable detection
  const deliverableQuote = extractQuotedMatch(trimmed, [
    /\b(marketing\s+website|company\s+website|portfolio\s+website|e-?commerce\s+store|online\s+store|web\s+application|web\s+app|mobile\s+app|landing\s+page|saas\s+dashboard|client\s+portal|booking\s+system|website|site|platform|portal|dashboard)\b/i,
  ]);
  if (deliverableQuote) {
    pushReq({
      name: 'Primary digital deliverable',
      category: 'Deliverable',
      status: 'Confirmed',
      evidence: deliverableQuote,
      vagueTerm: null,
      explanation: `Core deliverable is directly evidenced by "${deliverableQuote}" in the client message.`,
      riskNote: 'Ensure technology stack and platform boundaries match client expectations.',
      ambiguity: 1,
      scopeImpact: 4,
      relativeEffort: 3,
    });
  } else {
    pushReq({
      name: 'Primary deliverable format',
      category: 'Deliverable',
      status: 'Missing',
      evidence: null,
      vagueTerm: null,
      explanation: 'No specific deliverable format (website, web app, landing page, or redesign) was stated.',
      riskNote: 'Deliverable architecture cannot be scoped without confirming format.',
      ambiguity: 5,
      scopeImpact: 5,
      relativeEffort: 4,
    });
  }

  // 2. Mobile / responsive check
  const mobileQuote = extractQuotedMatch(trimmed, [
    /\b(mobile-friendly|mobile\s+responsive|responsive\s+design|responsive|mobile\s+first|ios\s+and\s+android|mobile\s+view)\b/i,
  ]);
  if (mobileQuote) {
    pushReq({
      name: 'Mobile responsiveness',
      category: 'Technical',
      status: 'Confirmed',
      evidence: mobileQuote,
      vagueTerm: null,
      explanation: `Responsive/mobile compatibility is explicitly requested via "${mobileQuote}".`,
      riskNote: 'Confirm target devices and browser support matrix.',
      ambiguity: 1,
      scopeImpact: 3,
      relativeEffort: 2,
    });
  }

  // 3. Page count / screens check
  const pageCountQuote = extractQuotedMatch(trimmed, [
    /\b(\d+\s*(?:-\s*\d+\s*)?(?:pages?|screens?|views?|sections?|templates?))\b/i,
    /\b(single[\s-]page|one[\s-]page|multi[\s-]page)\b/i,
  ]);
  if (pageCountQuote) {
    pushReq({
      name: 'Number of pages / screens',
      category: 'Scope',
      status: 'Confirmed',
      evidence: pageCountQuote,
      vagueTerm: null,
      explanation: `Page or screen count is bounded in the request ("${pageCountQuote}").`,
      riskNote: 'List exact page names in the project brief to lock scope.',
      ambiguity: 2,
      scopeImpact: 4,
      relativeEffort: 3,
    });
  } else {
    pushReq({
      name: 'Number of pages',
      category: 'Scope',
      status: 'Missing',
      evidence: null,
      vagueTerm: null,
      explanation: 'No specific number of pages, routes, or unique screen templates was mentioned.',
      riskNote: 'Unbounded page count is the #1 driver of scope expansion.',
      ambiguity: 5,
      scopeImpact: 5,
      relativeEffort: 4,
    });
  }

  // 4. Functional features present in text
  const featureChecks: Array<{ name: string; category: string; patterns: RegExp[]; effort: number; impact: number }> = [
    {
      name: 'Contact / lead capture form',
      category: 'Features',
      patterns: [/\b(contact\s+form|lead\s+form|inquiry\s+form|signup\s+form|newsletter\s+signup|newsletter)\b/i],
      effort: 2,
      impact: 2,
    },
    {
      name: 'Payment / checkout integration',
      category: 'Integrations',
      patterns: [/\b(stripe|paypal|checkout|payment\s+processing|online\s+payments?|subscriptions?|billing)\b/i],
      effort: 4,
      impact: 5,
    },
    {
      name: 'Content management (CMS) / blog',
      category: 'Technical',
      patterns: [/\b(cms|wordpress|webflow|sanity|contentful|shopify|blog|admin\s+panel|edit\s+content)\b/i],
      effort: 3,
      impact: 4,
    },
    {
      name: 'Booking / scheduling workflow',
      category: 'Features',
      patterns: [/\b(booking|appointment|calendar|scheduling|calendly|reservations?)\b/i],
      effort: 3,
      impact: 4,
    },
    {
      name: 'User accounts / authentication',
      category: 'Technical',
      patterns: [/\b(login|sign\s*in|user\s+accounts?|authentication|member\s+portal|roles?|permissions?)\b/i],
      effort: 4,
      impact: 5,
    },
  ];

  for (const fc of featureChecks) {
    const match = extractQuotedMatch(trimmed, fc.patterns);
    if (match) {
      pushReq({
        name: fc.name,
        category: fc.category,
        status: 'Confirmed',
        evidence: match,
        vagueTerm: null,
        explanation: `Explicitly requested via "${match}" in the client brief.`,
        riskNote: 'Confirm exact edge cases, fields, and third-party account credentials.',
        ambiguity: 2,
        scopeImpact: fc.impact,
        relativeEffort: fc.effort,
      });
    }
  }

  // 5. Explicit deadline vs vague timeline
  const concreteDateQuote = extractQuotedMatch(trimmed, [
    /\b(\d+\s*(?:weeks?|days?|months?))\b/i,
    /\b((?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}(?:st|nd|rd|th)?(?:\s*,?\s*\d{4})?)\b/i,
    /\b(by\s+q[1-4](?:\s+\d{4})?|by\s+\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)\b/i,
  ]);
  const vagueTimeQuote = extractQuotedMatch(trimmed, [/\b(quickly|asap|soon|urgently|right\s+away|fast\s+turnaround|tight\s+deadline)\b/i]);

  if (concreteDateQuote) {
    pushReq({
      name: 'Target timeline / deadline',
      category: 'Timeline',
      status: 'Confirmed',
      evidence: concreteDateQuote,
      vagueTerm: null,
      explanation: `A measurable timeframe or date ("${concreteDateQuote}") is stated in the request.`,
      riskNote: 'Confirm milestone review dates and client feedback turnaround.',
      ambiguity: 2,
      scopeImpact: 4,
      relativeEffort: 2,
    });
  } else if (vagueTimeQuote) {
    pushReq({
      name: 'Deadline',
      category: 'Timeline',
      status: 'Unclear',
      evidence: vagueTimeQuote,
      vagueTerm: vagueTimeQuote,
      explanation: `"${vagueTimeQuote}" signals urgency without a verifiable calendar date or launch window.`,
      riskNote: 'Urgency without dates often leads to uncompensated rush expectations.',
      ambiguity: 5,
      scopeImpact: 4,
      relativeEffort: 2,
    });
  } else {
    pushReq({
      name: 'Target deadline',
      category: 'Timeline',
      status: 'Missing',
      evidence: null,
      vagueTerm: null,
      explanation: 'No launch date, timeline window, or schedule constraint appears in the request.',
      riskNote: 'Schedule availability cannot be reserved without a target timeline.',
      ambiguity: 4,
      scopeImpact: 4,
      relativeEffort: 2,
    });
  }

  // 6. Design style / vague aesthetic terms
  const designRefQuote = extractQuotedMatch(trimmed, [
    /\b(figma\s+(?:file|design|mockups?)|brand\s+guidelines|style\s+guide|existing\s+branding)\b/i,
  ]);
  const vagueDesignQuote = extractQuotedMatch(trimmed, [
    /\b(modern|clean|sleek|minimalist|minimal|fresh|high-end|premium|professional|nice|stylish|eye-catching)\b/i,
  ]);

  if (designRefQuote) {
    pushReq({
      name: 'Design assets & direction',
      category: 'Design',
      status: 'Confirmed',
      evidence: designRefQuote,
      vagueTerm: null,
      explanation: `Visual direction references concrete assets ("${designRefQuote}").`,
      riskNote: 'Request direct access to source files before kickoff.',
      ambiguity: 2,
      scopeImpact: 3,
      relativeEffort: 2,
    });
  } else if (vagueDesignQuote) {
    pushReq({
      name: 'Design style',
      category: 'Design',
      status: 'Unclear',
      evidence: vagueDesignQuote,
      vagueTerm: vagueDesignQuote,
      explanation: `"${vagueDesignQuote}" is a subjective aesthetic term with no reference links or brand kit.`,
      riskNote: 'Subjective aesthetic expectations can trigger excessive design iterations.',
      ambiguity: 4,
      scopeImpact: 4,
      relativeEffort: 3,
    });
  } else {
    pushReq({
      name: 'Visual design & branding',
      category: 'Design',
      status: 'Missing',
      evidence: null,
      vagueTerm: null,
      explanation: 'No design direction, reference sites, or existing brand assets were specified.',
      riskNote: 'Clarify whether branding/UI design is supplied or part of deliverables.',
      ambiguity: 4,
      scopeImpact: 4,
      relativeEffort: 3,
    });
  }

  // 7. Content responsibility check
  const contentQuote = extractQuotedMatch(trimmed, [
    /\b(we\s+will\s+provide\s+(?:copy|content|text|photos)|copy\s+is\s+ready|content\s+provided|need\s+copywriting|write\s+the\s+copy)\b/i,
  ]);
  if (contentQuote) {
    pushReq({
      name: 'Content responsibility',
      category: 'Content',
      status: 'Confirmed',
      evidence: contentQuote,
      vagueTerm: null,
      explanation: `Content ownership is explicitly addressed ("${contentQuote}").`,
      riskNote: 'Set a firm content handoff date in the project schedule.',
      ambiguity: 1,
      scopeImpact: 3,
      relativeEffort: 2,
    });
  } else {
    pushReq({
      name: 'Content responsibility',
      category: 'Content',
      status: 'Missing',
      evidence: null,
      vagueTerm: null,
      explanation: 'No statement defines who supplies written copy, photography, or product media.',
      riskNote: 'Unassigned copywriting frequently delays final launch.',
      ambiguity: 4,
      scopeImpact: 4,
      relativeEffort: 3,
    });
  }

  // 8. Scan for any additional vague terms not yet captured
  for (const vt of VAGUE_TERMS_DICT) {
    const alreadyCaptured = requirements.some(
      (r) => r.vagueTerm?.toLowerCase() === vt.term.toLowerCase()
    );
    if (alreadyCaptured) continue;
    const regex = new RegExp(`\\b${vt.term.replace('-', '[-\\s]?')}\\b`, 'i');
    const found = trimmed.match(regex);
    if (found && found[0]) {
      pushReq({
        name: `${vt.category} expectations ("${found[0]}")`,
        category: vt.category,
        status: 'Unclear',
        evidence: found[0],
        vagueTerm: found[0],
        explanation: vt.why,
        riskNote: 'Clarify measurable acceptance criteria before locking scope.',
        ambiguity: 4,
        scopeImpact: 3,
        relativeEffort: 3,
      });
    }
  }

  // 9. Hosting / deployment check if not mentioned
  const hostingQuote = extractQuotedMatch(trimmed, [
    /\b(vercel|netlify|aws|cloudflare|godaddy|bluehost|hosting|domain\s+setup|deploy(?:ment)?)\b/i,
  ]);
  if (!hostingQuote) {
    pushReq({
      name: 'Hosting & deployment ownership',
      category: 'Technical',
      status: 'Missing',
      evidence: null,
      vagueTerm: null,
      explanation: 'Request does not state where the project will be hosted or who owns domain/DNS setup.',
      riskNote: 'Avoid launch-day confusion over hosting accounts and recurring fees.',
      ambiguity: 3,
      scopeImpact: 3,
      relativeEffort: 2,
    });
  }

  const title =
    customTitle?.trim() ||
    (deliverableQuote
      ? `${deliverableQuote.charAt(0).toUpperCase() + deliverableQuote.slice(1)} Scope`
      : 'Client Request Analysis');

  const clarifications = buildClarificationsForRequirements(requirements);

  return {
    id,
    title,
    clientName: customClient?.trim() || 'Client Inquiry',
    createdAt: now,
    updatedAt: now,
    sourceMode: 'demo-illustrative',
    rawRequest: trimmed,
    requirements,
    clarifications,
    brief: buildBriefFromAnalysis(title, trimmed, requirements, clarifications),
  };
}

export function evaluateClientReplyDemo(
  analysisId: string,
  requirement: RequirementItem,
  replyText: string
): ResolveResponse {
  const trimmed = replyText.trim();
  const lower = trimmed.toLowerCase();

  // Reject vague or non-committal replies from becoming Confirmed
  const vagueReplyMatch = extractQuotedMatch(trimmed, [
    /\b(asap|quickly|soon|not\s+sure|maybe|probably|whatever\s+you\s+think|tbd|depends|make\s+it\s+look\s+nice|modern|clean|something\s+simple)\b/i,
  ]);

  const concreteEvidencePatterns: RegExp[] = [
    /\b(\d+\s*(?:pages?|screens?|views?|sections?|weeks?|days?|months?|hours?))\b/i,
    /\b((?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}(?:st|nd|rd|th)?(?:\s*,?\s*\d{4})?)\b/i,
    /\b(\$\s?\d[\d,]*(?:\s*-\s*\$?\d[\d,]*)?)\b/i,
    /\b(we\s+will\s+provide[^.,;]*|our\s+team\s+will\s+supply[^.,;]*|you\s+write[^.,;]*|copywriting\s+is\s+not\s+needed[^.,;]*|already\s+have\s+our\s+brand\s+kit[^.,;]*)\b/i,
    /\b(home,\s*about[^.;]*|figma\s+link[^.;]*|hosted\s+on\s+\w+|vercel|netlify|shopify|wordpress|webflow|stripe)\b/i,
    /https?:\/\/\S+/i,
  ];

  const concreteEvidence = extractQuotedMatch(trimmed, concreteEvidencePatterns);

  // If concrete evidence exists (and it's not purely a vague deflection), allow Confirmed
  if (concreteEvidence) {
    return {
      source: 'demo-local',
      requirementId: requirement.id,
      previousStatus: requirement.status,
      proposedStatus: 'Confirmed',
      extractedEvidence: concreteEvidence,
      vagueTerm: null,
      explanation: `Verified client reply supplies concrete evidence ("${concreteEvidence}") resolving "${requirement.name}".`,
      canConfirm: true,
    };
  }

  // If reply is substantial (>= 20 chars) and does NOT rely on vague terms, extract key phrase
  if (trimmed.length >= 20 && !vagueReplyMatch) {
    const firstClause = trimmed.split(/[.!?\n]/)[0]?.trim() || trimmed;
    const excerpt = firstClause.length > 90 ? `${firstClause.slice(0, 87)}...` : firstClause;
    return {
      source: 'demo-local',
      requirementId: requirement.id,
      previousStatus: requirement.status,
      proposedStatus: 'Confirmed',
      extractedEvidence: excerpt,
      vagueTerm: null,
      explanation: `Client provided explicit written clarification ("${excerpt}"). Sufficient evidence to confirm this requirement.`,
      canConfirm: true,
    };
  }

  // Otherwise, remain Unclear — never invent confirmation without concrete evidence
  const nextStatus: RequirementStatus = requirement.status === 'Missing' && trimmed.length > 0 ? 'Unclear' : requirement.status;
  return {
    source: 'demo-local',
    requirementId: requirement.id,
    previousStatus: requirement.status,
    proposedStatus: nextStatus,
    extractedEvidence: vagueReplyMatch || (trimmed.length > 0 ? trimmed : null),
    vagueTerm: vagueReplyMatch,
    explanation: vagueReplyMatch
      ? `Reply still contains vague wording ("${vagueReplyMatch}") without measurable criteria. Requirement cannot be marked Confirmed until concrete specifics are given.`
      : 'Reply is too brief to verify concrete scope facts. Ask for specific numbers, dates, or deliverables before confirming.',
    canConfirm: false,
  };
}
