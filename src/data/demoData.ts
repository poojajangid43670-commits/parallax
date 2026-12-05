import { ActivityEntry, ScopeAnalysis } from '../types/parallax';
import { analyzeClientRequestDemo } from '../services/demoAnalyzer';

export const EXAMPLE_REQUESTS = [
  {
    id: 'ex-canonical',
    label: 'Short Ambiguous Request (Proposal Demo)',
    title: 'Quick Mobile-Friendly Website',
    clientName: 'Northwind Studio',
    text: 'Build a modern, mobile-friendly website quickly.',
  },
  {
    id: 'ex-bakery',
    label: 'Local Business E-Commerce Inquiry',
    title: 'Artisan Bakery Online Ordering',
    clientName: 'Linden Street Bakery',
    text: 'We need a clean, user-friendly online store for our bakery with Stripe checkout and mobile responsiveness. It should look warm and professional, and we want to launch soon before our seasonal menu drops. Let us know what you need from us.',
  },
  {
    id: 'ex-saas',
    label: 'B2B Client Portal Request',
    title: 'Client Onboarding Portal',
    clientName: 'Harborline Advisory',
    text: 'Looking to build a 5-page web application with user accounts, a contact form, and a client dashboard. We already have our Figma design mockups ready and want to launch within 6 weeks. Need it to be scalable and seamless.',
  },
];

function buildDemoSeed(): ScopeAnalysis[] {
  const canonical = analyzeClientRequestDemo(
    EXAMPLE_REQUESTS[0].text,
    EXAMPLE_REQUESTS[0].title,
    EXAMPLE_REQUESTS[0].clientName
  );
  canonical.id = 'demo-canonical-website';
  canonical.createdAt = '2026-12-03T14:20:00.000Z';
  canonical.updatedAt = '2026-12-04T09:15:00.000Z';

  const bakery = analyzeClientRequestDemo(
    EXAMPLE_REQUESTS[1].text,
    EXAMPLE_REQUESTS[1].title,
    EXAMPLE_REQUESTS[1].clientName
  );
  bakery.id = 'demo-bakery-store';
  bakery.createdAt = '2026-12-01T10:05:00.000Z';
  bakery.updatedAt = '2026-12-02T16:40:00.000Z';
  // Mark one question as Asked in demo seed
  if (bakery.clarifications[0]) {
    bakery.clarifications[0].status = 'Asked';
  }

  const portal = analyzeClientRequestDemo(
    EXAMPLE_REQUESTS[2].text,
    EXAMPLE_REQUESTS[2].title,
    EXAMPLE_REQUESTS[2].clientName
  );
  portal.id = 'demo-client-portal';
  portal.createdAt = '2026-11-28T11:30:00.000Z';
  portal.updatedAt = '2026-11-29T18:10:00.000Z';

  return [canonical, bakery, portal];
}

export const INITIAL_DEMO_ANALYSES: ScopeAnalysis[] = buildDemoSeed();

export const INITIAL_DEMO_ACTIVITIES: ActivityEntry[] = [
  {
    id: 'act-1',
    analysisId: 'demo-canonical-website',
    analysisTitle: 'Quick Mobile-Friendly Website',
    action: 'Loaded demo analysis',
    detail: '2 Confirmed, 2 Unclear, 2 Missing requirements extracted from client prompt.',
    timestamp: '2026-12-04T09:15:00.000Z',
  },
  {
    id: 'act-2',
    analysisId: 'demo-bakery-store',
    analysisTitle: 'Artisan Bakery Online Ordering',
    action: 'Marked clarification Asked',
    detail: 'Prepared design direction & reference links question for Linden Street Bakery.',
    timestamp: '2026-12-02T16:40:00.000Z',
  },
  {
    id: 'act-3',
    analysisId: 'demo-client-portal',
    analysisTitle: 'Client Onboarding Portal',
    action: 'Generated draft brief',
    detail: 'Populated confirmed deliverables checklist from verified Figma & 6-week timeline evidence.',
    timestamp: '2026-11-29T18:10:00.000Z',
  },
];
