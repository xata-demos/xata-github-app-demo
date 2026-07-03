-- Canonical Rocketry KB dataset. Idempotent for demos and CI.

begin;

delete from access_audit_log;
delete from path_permissions;
delete from kb_articles;
delete from global_permissions;
delete from user_groups;
delete from groups;
delete from users;

insert into users (id, email, full_name, title, persona) values
    ('00000000-0000-4000-8000-000000000101', 'alex@rocketry.test',  'Alex Admin',      'Knowledge base administrator', 'admin'),
    ('00000000-0000-4000-8000-000000000102', 'morgan@rocketry.test','Morgan Manager',  'Leadership team',             'leadership'),
    ('00000000-0000-4000-8000-000000000103', 'casey@rocketry.test', 'Casey Editor',    'Content editor',              'contributor'),
    ('00000000-0000-4000-8000-000000000104', 'taylor@rocketry.test','Taylor Teammate', 'Team member',                 'team');

insert into groups (id, key, name, description) values
    ('00000000-0000-4000-8000-000000000201', 'everyone',   'Everyone',   'Every signed-in teammate'),
    ('00000000-0000-4000-8000-000000000202', 'team',       'Team',       'Internal employees'),
    ('00000000-0000-4000-8000-000000000203', 'leadership', 'Leadership', 'Leadership team members'),
    ('00000000-0000-4000-8000-000000000205', 'content',    'Content',    'Knowledge-base editors');

insert into user_groups (user_id, group_id) values
    ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000201'),
    ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000202'),
    ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000203'),
    ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000205'),
    ('00000000-0000-4000-8000-000000000102', '00000000-0000-4000-8000-000000000201'),
    ('00000000-0000-4000-8000-000000000102', '00000000-0000-4000-8000-000000000202'),
    ('00000000-0000-4000-8000-000000000102', '00000000-0000-4000-8000-000000000203'),
    ('00000000-0000-4000-8000-000000000103', '00000000-0000-4000-8000-000000000201'),
    ('00000000-0000-4000-8000-000000000103', '00000000-0000-4000-8000-000000000202'),
    ('00000000-0000-4000-8000-000000000103', '00000000-0000-4000-8000-000000000205'),
    ('00000000-0000-4000-8000-000000000104', '00000000-0000-4000-8000-000000000201'),
    ('00000000-0000-4000-8000-000000000104', '00000000-0000-4000-8000-000000000202');

insert into global_permissions (user_id, permission_key) values
    ('00000000-0000-4000-8000-000000000101', 'kb:admin'),
    ('00000000-0000-4000-8000-000000000101', 'kb:manage_users'),
    ('00000000-0000-4000-8000-000000000101', 'kb:manage_permissions');

insert into kb_articles (id, slug, path, title, summary, body, category, created_by, updated_at) values
    (
      '00000000-0000-4000-8000-000000000301',
      'launch-readiness-checklist',
      '/internal/launch-readiness-checklist',
      'Launch readiness checklist',
      'Shared checklist for internal launch reviews.',
      '## Launch readiness checklist

- Confirm telemetry dashboards are live.
- Assign a rollback owner.
- Confirm support staffing for the launch window.
- Send customer communication drafts for review.

### Release gate

Every item needs an owner before the release moves from staged to live.',
      'Internal',
      '00000000-0000-4000-8000-000000000103',
      now() - interval '3 days'
    ),
    (
      '00000000-0000-4000-8000-000000000302',
      'leadership-pricing-notes',
      '/leadership/pricing-notes',
      'Leadership pricing notes',
      'Private notes for the leadership planning session.',
      '## Pricing planning

Draft pricing options, risk notes, and decision owners for the next planning meeting.

### Decision owners

- Packaging: Morgan
- Rollout sequencing: Alex
- Customer messaging: leadership review',
      'Leadership',
      '00000000-0000-4000-8000-000000000102',
      now() - interval '2 days'
    ),
    (
      '00000000-0000-4000-8000-000000000303',
      'board-narrative-draft',
      '/leadership/board-narrative-draft',
      'Board narrative draft',
      'Draft storyline for the next board update.',
      '## Board narrative draft

The leadership team is aligning the board update around product momentum, customer adoption, and operating focus.

### Open questions

- Which product metric should anchor the story?
- Where do we need sharper risk language?
- What follow-up material should be ready after the meeting?',
      'Leadership',
      '00000000-0000-4000-8000-000000000102',
      now() - interval '6 days'
    ),
    (
      '00000000-0000-4000-8000-000000000305',
      'runway-planning-snapshot',
      '/leadership/runway-planning-snapshot',
      'Runway planning snapshot',
      'Finance planning snapshot for leadership review.',
      '## Runway planning snapshot

This snapshot summarizes current hiring pace, infrastructure spend, and expected runway under the base operating plan.

### Review points

- Confirm current forecast assumptions.
- Identify discretionary spend that can move by quarter.
- Flag decisions that need finance follow-up.',
      'Leadership',
      '00000000-0000-4000-8000-000000000102',
      now() - interval '5 days'
    ),
    (
      '00000000-0000-4000-8000-000000000306',
      'enterprise-deal-review',
      '/leadership/enterprise-deal-review',
      'Enterprise deal review',
      'Private review notes for strategic customer conversations.',
      '## Enterprise deal review

Leadership is tracking late-stage enterprise conversations that require pricing, support, or roadmap decisions.

### Decision points

- Confirm executive sponsor coverage.
- Decide which roadmap commitments are acceptable.
- Align on discount boundaries before procurement.',
      'Leadership',
      '00000000-0000-4000-8000-000000000102',
      now() - interval '4 days'
    ),
    (
      '00000000-0000-4000-8000-000000000307',
      'executive-roadmap-briefing',
      '/leadership/executive-roadmap-briefing',
      'Executive roadmap briefing',
      'Roadmap framing for executive planning.',
      '## Executive roadmap briefing

This note frames the next roadmap discussion around customer evidence, engineering capacity, and sequencing tradeoffs.

### Agenda

- Review the top customer requests.
- Confirm launch sequencing.
- Decide what will not fit this cycle.',
      'Leadership',
      '00000000-0000-4000-8000-000000000102',
      now() - interval '3 days'
    ),
    (
      '00000000-0000-4000-8000-000000000308',
      'partner-risk-register',
      '/leadership/partner-risk-register',
      'Partner risk register',
      'Leadership-only register for partner dependencies and mitigations.',
      '## Partner risk register

The current partner review focuses on launch dependencies, support commitments, and contingency plans.

### Mitigations

- Assign an owner for each external dependency.
- Confirm escalation contacts.
- Prepare fallback messaging for delayed partner milestones.',
      'Leadership',
      '00000000-0000-4000-8000-000000000102',
      now() - interval '2 days'
    ),
    (
      '00000000-0000-4000-8000-000000000309',
      'hiring-plan-assumptions',
      '/leadership/hiring-plan-assumptions',
      'Hiring plan assumptions',
      'Assumptions behind the next leadership hiring plan.',
      '## Hiring plan assumptions

This document captures the role timing, team capacity, and operating assumptions behind the hiring plan.

### Assumptions to confirm

- Which roles unlock committed roadmap work?
- Which hires can move without changing plan quality?
- Which teams need interim support before headcount lands?',
      'Leadership',
      '00000000-0000-4000-8000-000000000102',
      now() - interval '1 day'
    ),
    (
      '00000000-0000-4000-8000-000000000304',
      'contractor-onboarding-faq',
      '/public/contractor-onboarding-faq',
      'Contractor onboarding FAQ',
      'Basic information safe for external collaborators.',
      '## Contractor onboarding FAQ

Contractors receive project-specific docs, a support contact, and time-boxed access to the knowledge base.

### Before work starts

- Confirm repository access.
- Confirm project contact.
- Confirm data handling expectations.',
      'Public',
      '00000000-0000-4000-8000-000000000101',
      now() - interval '1 day'
    );

-- Initial article access is intentionally empty. Alex Admin can see every
-- article through kb:admin; everyone else starts at 0 accessible articles until
-- a group is granted space access in the UI.

commit;
