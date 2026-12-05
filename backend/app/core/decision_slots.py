"""Configurable website-project decision slots (MVP: website projects only)."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Dict, List, Optional

from app.domain.models import DecisionSlotDefinition


DEFAULT_WEBSITE_DECISION_SLOTS: List[DecisionSlotDefinition] = [
    DecisionSlotDefinition(
        slot_id="website_purpose",
        requirement_name="Website requested",
        category="Deliverable",
        description="Whether a website (or specific website type such as marketing site, portfolio, or e-commerce store) is explicitly requested.",
        default_scope_impact=5,
        default_relative_effort=3,
        clarification_question="What type of website do you need (for example: brochure site, portfolio, SaaS marketing site, or online store) and what is its main goal?",
        why_it_matters="Defines overall architecture, page structure, and technical complexity.",
        suggested_options=[
            "Company / service marketing website",
            "Portfolio or showcase website",
            "E-commerce / online store",
        ],
    ),
    DecisionSlotDefinition(
        slot_id="target_audience",
        requirement_name="Target audience",
        category="Strategy",
        description="Intended visitors, customers, or user groups the website must serve.",
        default_scope_impact=3,
        default_relative_effort=2,
        clarification_question="Who is the primary target audience for this website, and what action should visitors take first?",
        why_it_matters="Guides information hierarchy, tone, and conversion flow.",
        suggested_options=[
            "B2B buyers / enterprise teams",
            "Local consumers / retail shoppers",
            "General public / prospective clients",
        ],
    ),
    DecisionSlotDefinition(
        slot_id="page_count",
        requirement_name="Number of pages",
        category="Scope",
        description="Explicit number of pages, views, or unique layout templates required.",
        default_scope_impact=5,
        default_relative_effort=4,
        clarification_question="Approximately how many pages should the website include?",
        why_it_matters="Page count and unique layout templates directly determine build effort.",
        suggested_options=[
            "Single-page landing site",
            "4–5 core pages (Home, About, Services, Contact)",
            "6+ pages or dynamic CMS collections",
        ],
    ),
    DecisionSlotDefinition(
        slot_id="design_style",
        requirement_name="Design style",
        category="Design",
        description="Concrete visual direction, layout density, or reference websites.",
        default_scope_impact=4,
        default_relative_effort=3,
        clarification_question="Could you share a reference website or describe the visual style you prefer?",
        why_it_matters="Prevents subjective redesign cycles once visual implementation begins.",
        suggested_options=[
            "2–3 reference URLs to guide layout and tone",
            "Follow an existing Figma design or style guide",
            "Propose a visual direction during discovery",
        ],
        vague_sensitive=True,
    ),
    DecisionSlotDefinition(
        slot_id="branding_assets",
        requirement_name="Branding requirements",
        category="Design",
        description="Availability or creation of logo, color palette, typography, and brand kit.",
        default_scope_impact=3,
        default_relative_effort=3,
        clarification_question="Do you already have a logo, color palette, and brand guidelines, or is brand styling needed?",
        why_it_matters="Clarifies whether brand design is supplied by the client or quoted separately.",
        suggested_options=[
            "Existing logo and brand guidelines provided",
            "Basic color/font styling only",
            "Brand identity work required",
        ],
    ),
    DecisionSlotDefinition(
        slot_id="mobile_responsiveness",
        requirement_name="Mobile responsiveness",
        category="Technical",
        description="Explicit support for mobile, tablet, and desktop viewports.",
        default_scope_impact=3,
        default_relative_effort=2,
        clarification_question="Should the website be optimized for mobile phones and tablets in addition to desktop?",
        why_it_matters="Confirms responsive layout testing and breakpoint scope.",
        suggested_options=[
            "Fully responsive across mobile, tablet, and desktop",
            "Mobile-first priority",
        ],
    ),
    DecisionSlotDefinition(
        slot_id="required_features",
        requirement_name="Required features",
        category="Features",
        description="Concrete functional capabilities such as search, filtering, dashboards, or gated areas.",
        default_scope_impact=5,
        default_relative_effort=4,
        clarification_question="Which specific interactive features (such as search, booking, member login, or catalog filtering) must be included for launch?",
        why_it_matters="Unstated interactive features can dramatically expand engineering scope.",
        suggested_options=[
            "Informational pages only (no custom app logic)",
            "Blog / CMS content updates",
            "Custom interactive workflows or user accounts",
        ],
        vague_sensitive=True,
    ),
    DecisionSlotDefinition(
        slot_id="forms_interactions",
        requirement_name="Forms and user interactions",
        category="Features",
        description="Contact forms, lead capture, newsletter signups, or booking inquiries.",
        default_scope_impact=3,
        default_relative_effort=2,
        clarification_question="Which forms or visitor interactions (such as a contact form, quote request, or newsletter signup) are needed?",
        why_it_matters="Defines validation, spam protection, and email routing requirements.",
        suggested_options=[
            "Standard contact form only",
            "Contact form plus newsletter signup",
            "Multi-step intake or booking form",
        ],
    ),
    DecisionSlotDefinition(
        slot_id="content_responsibility",
        requirement_name="Content responsibility",
        category="Content",
        description="Ownership of written website copy, headings, and legal text.",
        default_scope_impact=4,
        default_relative_effort=3,
        clarification_question="Who will provide the written copy for each page, and when will it be ready?",
        why_it_matters="Unassigned or delayed copywriting is a primary cause of stalled launches.",
        suggested_options=[
            "Client provides final copy before build",
            "Client provides rough notes; editing included",
            "Copywriting needs to be scoped separately",
        ],
    ),
    DecisionSlotDefinition(
        slot_id="media_responsibility",
        requirement_name="Image / media responsibility",
        category="Content",
        description="Ownership and sourcing of photography, illustrations, icons, or video.",
        default_scope_impact=3,
        default_relative_effort=2,
        clarification_question="Will you supply product photos and imagery, or should stock/custom media sourcing be included?",
        why_it_matters="Prevents launch delays caused by missing or low-resolution visual assets.",
        suggested_options=[
            "Client supplies high-resolution photography",
            "Licensed stock photography to be sourced",
            "Custom graphics or illustrations needed",
        ],
    ),
    DecisionSlotDefinition(
        slot_id="integrations",
        requirement_name="Integrations",
        category="Technical",
        description="Third-party tools such as Stripe, CRM, analytics, scheduling, or email marketing.",
        default_scope_impact=4,
        default_relative_effort=4,
        clarification_question="Does the website need to connect with any external tools (for example: Stripe, HubSpot, Calendly, or Google Analytics)?",
        why_it_matters="External API credentials, webhooks, and billing flows add testing effort.",
        suggested_options=[
            "No third-party integrations needed",
            "Basic analytics and email form forwarding",
            "Payments, CRM, or booking integration required",
        ],
    ),
    DecisionSlotDefinition(
        slot_id="seo_requirements",
        requirement_name="SEO requirements",
        category="Technical",
        description="Metadata, sitemap, redirects, structured data, or search optimization expectations.",
        default_scope_impact=3,
        default_relative_effort=2,
        clarification_question="Are there specific SEO requirements beyond standard page titles, meta descriptions, and clean URLs (such as 301 redirects from an existing site)?",
        why_it_matters="Distinguishes baseline technical hygiene from ongoing SEO strategy.",
        suggested_options=[
            "Baseline technical SEO (titles, meta tags, sitemap)",
            "URL redirects from existing website required",
            "Advanced schema / content SEO campaign",
        ],
    ),
    DecisionSlotDefinition(
        slot_id="deadline",
        requirement_name="Deadline",
        category="Timeline",
        description="Concrete launch date, milestone window, or schedule constraint.",
        default_scope_impact=4,
        default_relative_effort=2,
        clarification_question="Could you confirm the expected delivery date?",
        why_it_matters="Establishes milestone pacing, client feedback turnaround, and rush boundaries.",
        suggested_options=[
            "Target launch within 3–4 weeks",
            "Fixed calendar launch date (please specify)",
            "Flexible timeline based on scope",
        ],
        vague_sensitive=True,
    ),
    DecisionSlotDefinition(
        slot_id="hosting_deployment",
        requirement_name="Hosting / deployment responsibility",
        category="Technical",
        description="Domain registrar ownership, hosting platform, SSL, and deployment responsibility.",
        default_scope_impact=3,
        default_relative_effort=2,
        clarification_question="Where should the website be hosted, and do you already own the domain and hosting account?",
        why_it_matters="Avoids launch-day bottlenecks around DNS access and billing ownership.",
        suggested_options=[
            "Client already has domain and hosting",
            "Recommend and configure hosting under client account",
        ],
    ),
    DecisionSlotDefinition(
        slot_id="maintenance_support",
        requirement_name="Maintenance / support",
        category="Operations",
        description="Post-launch updates, backups, bug fixes, or ongoing retainer expectations.",
        default_scope_impact=3,
        default_relative_effort=2,
        clarification_question="What level of post-launch support or ongoing maintenance do you expect after the site goes live?",
        why_it_matters="Separates one-time launch delivery from ongoing support obligations.",
        suggested_options=[
            "Handoff only after launch verification",
            "Short post-launch bug-fix window (e.g., 14–30 days)",
            "Ongoing monthly maintenance plan",
        ],
    ),
]


def load_decision_slots(config_path: Optional[str] = None) -> List[DecisionSlotDefinition]:
    """Load decision slot definitions, allowing external JSON configuration overrides."""
    if config_path:
        path = Path(config_path)
        if path.is_file():
            raw_items = json.loads(path.read_text(encoding="utf-8"))
            return [DecisionSlotDefinition(**item) for item in raw_items]
    return list(DEFAULT_WEBSITE_DECISION_SLOTS)


def slots_by_id(slots: List[DecisionSlotDefinition]) -> Dict[str, DecisionSlotDefinition]:
    return {slot.slot_id: slot for slot in slots}
