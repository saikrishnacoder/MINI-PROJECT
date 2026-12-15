export const startupIdeas = [
  {
    slug: 'food-rescue',
    title: 'Food rescue pickup coordinator',
    category: 'Community logistics',
    problem:
      'Small community groups need a reliable way to connect stores with surplus food to volunteers who can collect it.',
    workflow: [
      'Stores must publish a pickup with a location, available quantity, and collection window.',
      'Volunteers must be able to claim an open pickup or release it for someone else.',
      'Coordinators must be able to see which pickups were completed or still need a volunteer.',
    ],
    pilot:
      'Run one week of pickups with one grocery store and one community partner. Measure how many pickups go unclaimed.',
    source: { name: 'Karrot', url: 'https://foodsaving.world/karrot' },
  },
  {
    slug: 'neighborhood-requests',
    legacySlug: 'neighborhood-service-requests',
    title: 'Neighborhood service requests',
    category: 'Civic tools',
    problem:
      'Residents need a clear way to report local maintenance problems and see what happened to their report.',
    workflow: [
      'Residents must be able to submit a location, issue category, and description.',
      'A coordinator must be able to assign the report and update its status.',
      'Residents must be able to look up the status using a reference number.',
    ],
    pilot:
      'Pilot with one campus or neighborhood and two issue categories. Measure time from submission to assignment.',
    source: {
      name: 'Open311 GeoReport',
      url: 'https://github.com/open311/open311.github.io/blob/master/GeoReport/v2/index.md',
    },
  },
  {
    slug: 'appointment-waitlist',
    legacySlug: 'cancellation-waitlist',
    title: 'Cancellation and waitlist manager',
    category: 'Small business',
    problem:
      'Appointment-based businesses lose time when a customer cancels and nobody can find the newly available slot.',
    workflow: [
      'Customers must be able to join a waitlist with a service and preferred times.',
      'Staff must be able to release a cancelled slot to matching customers.',
      'The first customer to confirm must receive the appointment, and staff must see who accepted.',
    ],
    pilot:
      'Use one service calendar and manual notifications for two weeks. Measure the share of cancelled slots filled.',
    source: {
      name: 'Easy!Appointments',
      url: 'https://github.com/alextselegidis/easyappointments',
    },
  },
  {
    slug: 'ai-draft-review',
    legacySlug: 'ai-draft-review-inbox',
    title: 'Team review inbox for AI drafts',
    category: 'Team productivity',
    problem:
      'Small teams lose decisions in individual AI chats when drafts need feedback from several people.',
    workflow: [
      'Staff must be able to submit a draft with its source material and a named reviewer.',
      'Reviewers must be able to request changes or approve a specific revision.',
      'The team must be able to see what changed and who approved the final revision.',
    ],
    pilot:
      'Start with one internal document type. Compare review turnaround and repeated feedback before and after the pilot.',
    source: { name: 'Y Combinator Requests for Startups', url: 'https://www.ycombinator.com/rfs/' },
  },
]

/**
 * @param {{title: string, problem: string, workflow: string[], pilot: string, source?: {url: string}}} idea
 */
export function ideaDraft(idea) {
  return {
    title: idea.title,
    brief: [
      idea.problem,
      `Workflow\n${idea.workflow.map((step, index) => `${index + 1}. ${step}`).join('\n')}`,
      `First pilot\n${idea.pilot}`,
      idea.source ? `Public reference\n${idea.source.url}` : '',
    ]
      .filter(Boolean)
      .join('\n\n'),
  }
}
