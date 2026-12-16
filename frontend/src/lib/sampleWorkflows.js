// @ts-check

/** @typedef {'requirement' | 'component' | 'test'} NodeKind */
/** @typedef {{ id: string, kind: NodeKind, title: string, detail: string, proposed?: string }} SampleNode */
/** @typedef {{ from: string, to: string }} SampleLink */
/** @typedef {{ slug: string, title: string, tab: string, nodes: SampleNode[], links: SampleLink[] }} SampleWorkflow */

/**
 * @param {NodeKind} kind
 * @param {string} id
 * @param {string} title
 * @param {string} detail
 * @param {string} [proposed]
 * @returns {SampleNode}
 */
const node = (kind, id, title, detail, proposed) => ({ kind, id, title, detail, proposed })

/**
 * @param {string} slug
 * @param {string} tab
 * @param {string} title
 * @param {SampleNode[]} nodes
 * @param {[string, string][]} connections
 * @returns {SampleWorkflow}
 */
function workflow(slug, tab, title, nodes, connections) {
  return {
    slug,
    tab,
    title,
    nodes,
    links: connections.map(([from, to]) => ({ from, to })),
  }
}

const waitlistMinutes = { approvedMinutes: 30, proposedMinutes: 15 }

export const sampleWorkflows = [
  workflow(
    'food-rescue',
    'Food rescue',
    'Food rescue pickup coordinator',
    [
      node(
        'requirement',
        'publish',
        'Publish a pickup',
        'Stores publish a quantity and a collection window.',
        'Stores also publish a backup collection window.',
      ),
      node(
        'requirement',
        'claim',
        'Claim a pickup',
        'One volunteer can claim an open pickup.',
        'Allow a second volunteer to share a large pickup.',
      ),
      node(
        'requirement',
        'complete',
        'Record a delivery',
        'Coordinators can confirm completed deliveries.',
        'Coordinators must record a receipt for each delivery.',
      ),
      node('component', 'listing', 'Pickup listings', 'Stores publish what is available and when.'),
      node('component', 'matching', 'Volunteer matcher', 'Matches volunteers to open pickups.'),
      node('component', 'log', 'Delivery log', 'Records the handoff and completion status.'),
      node('test', 'unique', 'Prevent double claims', 'Parallel claims resolve to one volunteer.'),
      node('test', 'receipt', 'Confirm handoff', 'A coordinator can mark a pickup as delivered.'),
    ],
    [
      ['publish', 'listing'],
      ['claim', 'matching'],
      ['complete', 'log'],
      ['listing', 'matching'],
      ['matching', 'log'],
      ['matching', 'unique'],
      ['log', 'receipt'],
    ],
  ),
  workflow(
    'neighborhood-requests',
    'Service requests',
    'Neighborhood service requests',
    [
      node(
        'requirement',
        'report',
        'Report an issue',
        'Residents report a category and location.',
        'Residents can also report a location using a map pin.',
      ),
      node(
        'requirement',
        'assign',
        'Assign a request',
        'A coordinator assigns the request to one crew.',
        'A coordinator can hand off an overdue request to another crew.',
      ),
      node(
        'requirement',
        'track',
        'Track the status',
        'Residents can look up an issue by reference.',
        'Residents receive an update when a request is closed.',
      ),
      node(
        'component',
        'intake',
        'Request intake',
        'Validates new requests and issues a reference.',
      ),
      node('component', 'queue', 'Crew queue', 'Routes requests to a crew and records ownership.'),
      node('component', 'status', 'Status page', 'Publishes the latest status for a reference.'),
      node('test', 'valid', 'Validate a report', 'Reports have a usable location and category.'),
      node(
        'test',
        'visible',
        'Show the assigned status',
        'The public status reflects crew assignment.',
      ),
    ],
    [
      ['report', 'intake'],
      ['assign', 'queue'],
      ['track', 'status'],
      ['intake', 'queue'],
      ['intake', 'valid'],
      ['queue', 'status'],
      ['status', 'visible'],
    ],
  ),
  workflow(
    'appointment-waitlist',
    'Waitlist',
    'Cancellation and waitlist manager',
    [
      node(
        'requirement',
        'hold',
        'Confirm an offered slot',
        `Customers have ${waitlistMinutes.approvedMinutes} minutes to confirm before the slot is released.`,
        `Customers have ${waitlistMinutes.proposedMinutes} minutes to confirm before the slot is released.`,
      ),
      node(
        'requirement',
        'join',
        'Join the waitlist',
        'Customers can join with a service and a preferred time.',
        'Customers can join with up to three preferred times.',
      ),
      node(
        'requirement',
        'offer',
        'Offer an open slot',
        'Staff can offer a canceled slot to the next matching customer.',
        'Staff can offer the slot to the two highest-priority customers.',
      ),
      node(
        'component',
        'portal',
        'Booking portal',
        'Shows slot availability and lets customers confirm.',
      ),
      node(
        'component',
        'waitlist',
        'Waitlist service',
        'Creates offers and manages the hold window.',
      ),
      node('component', 'store', 'Offer store', 'Records when offers expire and who confirmed.'),
      node(
        'test',
        'expiry',
        'Release expired offer',
        'An unconfirmed slot opens again after the hold expires.',
      ),
      node('test', 'single', 'Confirm only once', 'Only one customer can confirm an offered slot.'),
    ],
    [
      ['hold', 'portal'],
      ['join', 'waitlist'],
      ['offer', 'store'],
      ['portal', 'waitlist'],
      ['waitlist', 'store'],
      ['waitlist', 'expiry'],
      ['store', 'single'],
    ],
  ),
  workflow(
    'ai-draft-review',
    'Draft review',
    'Team review inbox for AI drafts',
    [
      node(
        'requirement',
        'submit',
        'Submit a draft',
        'Staff submit a draft with source material and a named reviewer.',
        'Staff can submit drafts to a shared review queue.',
      ),
      node(
        'requirement',
        'decide',
        'Review a revision',
        'Reviewers approve a revision or request changes.',
        'High-risk revisions require two approvals.',
      ),
      node(
        'requirement',
        'history',
        'See approval history',
        'Staff can see what changed and who approved it.',
        'Staff can download a revision’s approval history.',
      ),
      node('component', 'inbox', 'Draft inbox', 'Stores a draft with its source and reviewer.'),
      node(
        'component',
        'review',
        'Review service',
        'Records the decision against the exact revision.',
      ),
      node('component', 'audit', 'Approval history', 'Shows past revisions and decisions.'),
      node('test', 'ownership', 'Check reviewer access', 'Only the assigned reviewer can decide.'),
      node(
        'test',
        'version',
        'Preserve approval history',
        'A new revision retains earlier decisions.',
      ),
    ],
    [
      ['submit', 'inbox'],
      ['decide', 'review'],
      ['history', 'audit'],
      ['inbox', 'review'],
      ['review', 'audit'],
      ['review', 'ownership'],
      ['audit', 'version'],
    ],
  ),
]

export const defaultWorkflowIndex = 2

export const waitlistRehearsal = {
  workflowSlug: 'appointment-waitlist',
  requirementId: 'hold',
  ...waitlistMinutes,
  tests: {
    expiry: {
      reason: `The expiry check currently expects a ${waitlistMinutes.approvedMinutes}-minute hold. Update it to verify both sides of the new cutoff.`,
      checks: [
        {
          when: `At ${waitlistMinutes.proposedMinutes - 1}:59`,
          expected: 'The unconfirmed slot is still held.',
        },
        {
          when: `At ${waitlistMinutes.proposedMinutes}:00`,
          expected: 'The slot is available and the expired offer can no longer be confirmed.',
        },
      ],
    },
    single: {
      reason:
        'A shorter hold changes when an expired offer can overlap with a new one. Recheck that only one customer gets the slot.',
      checks: [
        { when: 'Before expiry', expected: 'Two confirmation attempts produce only one booking.' },
        {
          when: 'After expiry',
          expected: 'The old offer cannot confirm a slot offered to another customer.',
        },
      ],
    },
  },
}
