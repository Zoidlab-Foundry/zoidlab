// The zoidlab project registry. One entry per project — the whole site
// (cards, detail pages, the access form) generates from this array.
// status: upcoming | in-lab | beta | live | graduated
// access: request  — accepting access requests now
//         waitlist — registrations queue until the project opens
export const projects = [
  {
    slug: 'fin-node',
    name: 'FIN-NODE',
    kind: 'EXPERIMENT',
    status: 'in-lab',
    access: 'request',
    tagline: 'Autonomous financial research node',
    blurb: 'An always-on research agent that watches markets, reads filings, and writes up what it finds — thinking around the clock.',
    stack: ['Claude agents', 'Ubuntu node', 'Market data feeds'],
    body: [
      'FIN-NODE is a self-directed financial research system running on dedicated lab hardware. It monitors markets, ingests filings and news, cross-checks claims against primary sources, and produces daily research notes — without anyone driving it.',
      'The experiment: how far can an autonomous agent stack go as a genuine research analyst, not a summarizer? FIN-NODE keeps its own research memory, revises past conclusions when new data lands, and flags where its confidence is low.',
      'Approved members get access to the private repo or a secrets-cleared prototype build with full documentation for running a node of their own.',
    ],
    deliverables: 'Private repo access, or a secrets-cleared prototype build + docs.',
  },
  {
    slug: 'wp-nyquest',
    name: 'Nyquest for WordPress',
    kind: 'PLUGIN',
    status: 'upcoming',
    access: 'waitlist',
    tagline: 'The Nyquest AI relay, as a WordPress plugin',
    blurb: 'Drop multi-model AI into any WordPress site — content, chat, and automation wired to the Nyquest relay.',
    stack: ['WordPress', 'PHP', 'Nyquest Relay API'],
    body: [
      'A WordPress plugin that connects any site to the Nyquest relay: multi-model AI for content drafting, on-site assistants, and admin automation — with the routing, cost visibility, and model choice Nyquest is built on.',
      'Currently in design on the lab bench. Registering now puts you on the waitlist: early builds go to waitlist members first, and your feedback steers what ships.',
    ],
    deliverables: 'Waitlist now — early plugin builds + docs when testing opens.',
  },
  {
    slug: 'air-raid',
    name: 'AIR-RAID',
    kind: 'APP',
    status: 'in-lab',
    access: 'waitlist',
    tagline: 'Mixed-reality arcade shooter for Quest 3',
    blurb: 'Your living room is the battlefield. A vertical slice is flying in the lab — not ready for outside hands yet.',
    stack: ['Unity 6', 'Quest 3', 'OpenXR'],
    body: [
      'AIR-RAID turns your actual room into an arcade shooter: enemies breach through your real walls and ceiling, and you defend the space you are standing in. The vertical slice is built and playable on the lab bench.',
      'It is not ready for external testers yet. Registering now puts you on the beta waitlist — Quest 3 owners get first invites when beta opens.',
    ],
    deliverables: 'Beta waitlist — Quest builds ship to the list when ready.',
  },
];

export const statusLabel = {
  'upcoming': 'UPCOMING',
  'in-lab': 'IN LAB',
  'beta': 'BETA',
  'live': 'LIVE',
  'graduated': 'GRADUATED',
};

export function getProject(slug) {
  return projects.find((p) => p.slug === slug);
}
