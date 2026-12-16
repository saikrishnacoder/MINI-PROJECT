import { additionalStartupIdeas } from './additionalStartupIdeas.js'
import { founderStartupIdeas } from './founderStartupIdeas.js'

export const startupIdeas = [
  {
    slug: 'food-rescue',
    title: 'Food rescue pickup coordinator',
    category: 'Community logistics',
    problem:
      'Small community groups need a reliable way to connect stores with surplus food to volunteers who can collect it.',
    audience: 'Food rescue coordinators, partner stores, and pickup volunteers.',
    workflow: [
      'Stores must publish a pickup with a location, available quantity, and collection window.',
      'Volunteers must be able to claim an open pickup or release it for someone else.',
      'Coordinators must be able to see which pickups were completed or still need a volunteer.',
    ],
    pilot:
      'Run one week of pickups with one grocery store and one community partner. Measure how many pickups go unclaimed.',
    measure: 'Track collection completion and how long food waits for a volunteer.',
    businessModel:
      'Charge a food rescue network or sponsor per participating neighbourhood for coordination and reporting.',
    firstFunding:
      'Ask one grocery partner or community sponsor to cover volunteer coordination for the first week. Share completed pickups and unclaimed offers before requesting a longer pilot.',
  },
  {
    slug: 'neighborhood-requests',
    legacySlug: 'neighborhood-service-requests',
    title: 'Neighborhood service requests',
    category: 'Civic tools',
    problem:
      'Residents need a clear way to report local maintenance problems and see what happened to their report.',
    audience: 'Campus or neighborhood maintenance teams and residents who report issues.',
    workflow: [
      'Residents must be able to submit a location, issue category, and description.',
      'A coordinator must be able to assign the report and update its status.',
      'Residents must be able to look up the status using a reference number.',
    ],
    pilot:
      'Pilot with one campus or neighborhood and two issue categories. Measure time from submission to assignment.',
    measure: 'Compare the time to assignment and the share of reports that reach a clear outcome.',
  },
  {
    slug: 'appointment-waitlist',
    legacySlug: 'cancellation-waitlist',
    title: 'Cancellation and waitlist manager',
    category: 'Small business',
    problem:
      'Appointment-based businesses lose time when a customer cancels and nobody can find the newly available slot.',
    audience: 'Small appointment businesses and staff who manage last-minute cancellations.',
    workflow: [
      'Customers must be able to join a waitlist with a service and preferred times.',
      'Staff must be able to release a cancelled slot to matching customers.',
      'The first customer to confirm must receive the appointment, and staff must see who accepted.',
    ],
    pilot:
      'Use one service calendar and manual notifications for two weeks. Measure the share of cancelled slots filled.',
    measure: 'Track filled cancellations, time to acceptance, and double bookings.',
    businessModel:
      'Charge a subscription per location based on the value of appointment slots recovered.',
    firstFunding:
      'Ask an appointment business to fund a two-week paid pilot and compare the value of filled slots with its fee.',
  },
  {
    slug: 'ai-draft-review',
    legacySlug: 'ai-draft-review-inbox',
    title: 'Team review inbox for AI drafts',
    category: 'Team productivity',
    problem:
      'Small teams lose decisions in individual AI chats when drafts need feedback from several people.',
    audience: 'Small teams that review AI-assisted drafts before sharing them.',
    workflow: [
      'Staff must be able to submit a draft with its source material and a named reviewer.',
      'Reviewers must be able to request changes or approve a specific revision.',
      'The team must be able to see what changed and who approved the final revision.',
    ],
    pilot:
      'Start with one internal document type. Compare review turnaround and repeated feedback before and after the pilot.',
    measure: 'Compare review turnaround and the number of repeated change requests.',
  },
  ...founderStartupIdeas,
  {
    slug: 'pdf-generation-api',
    title: 'PDF generation API',
    category: 'Developer tools',
    problem:
      'Software teams need a repeatable way to produce invoices, certificates, and reports without maintaining a separate document renderer in each application.',
    audience: 'Software teams that generate invoices or other recurring documents.',
    workflow: [
      'Developers publish a versioned document template with a list of required fields.',
      'The API validates incoming data and returns a job reference for each render request.',
      'Developers can download the completed PDF or see which fields prevented generation.',
    ],
    pilot:
      'Generate one team’s invoices from a single template. Track rendering errors and compare the PDFs with their current invoices.',
    measure: 'Track successful renders, output consistency, and how often support is needed.',
  },
  {
    slug: 'sustainable-packaging-marketplace',
    title: 'Sustainable packaging marketplace',
    category: 'Sustainability',
    problem:
      'Small brands comparing packaging suppliers often have to request the same information separately about materials, minimum orders, and lead times.',
    audience: 'Small brands buying packaging and suppliers who quote on modest orders.',
    workflow: [
      'Suppliers list materials, minimum order quantities, lead times, and documentation for any product claims.',
      'Buyers filter listings by packaging type and order size, then compare shortlisted options.',
      'Buyers send a quote request with dimensions and quantity, and suppliers respond in the same thread.',
    ],
    pilot:
      'List shipping mailers from three suppliers and ask five small brands to request quotes. Track how many find an option that meets their order size.',
    measure: 'Track how many qualified buyers get a usable quote and how long it takes.',
  },
  {
    slug: 'corporate-microlearning',
    title: 'Corporate microlearning platform',
    category: 'Workplace learning',
    problem:
      'Team leads need to teach short, recurring procedures without scheduling a full training session or tracking completion by hand.',
    audience: 'Training leads who teach short procedures to staff.',
    workflow: [
      'A training lead publishes a short lesson with one or two knowledge checks.',
      'Employees complete assigned lessons on their phones and can revisit the material.',
      'Team leads can see completion and identify questions that people frequently miss.',
    ],
    pilot:
      'Turn one onboarding procedure into three short lessons. Compare completion and follow-up questions with the existing onboarding checklist.',
    measure:
      'Compare lesson completion and follow-up questions with the current onboarding materials.',
  },
  {
    slug: 'real-estate-crm-agents',
    title: 'AI follow-up CRM for real estate agents',
    category: 'Real estate tools',
    problem:
      'Real estate agents lose track of promised follow-ups when inquiry details and contact notes are scattered across email and calendars.',
    audience: 'Real estate agents coordinating follow-ups across email and calendars.',
    workflow: [
      'Agents record an inquiry, its follow-up date, and the contact’s preferred channel.',
      'The CRM drafts a follow-up from the agent’s notes and queues it for review.',
      'Agents edit and approve the message, then record the next action in the contact history.',
    ],
    pilot:
      'Have one agency use the review queue for two weeks. Count overdue follow-ups and track how often agents rewrite the suggested messages.',
    measure: 'Track overdue follow-ups and how often agents rewrite a suggested message.',
  },
  {
    slug: 'accessible-venue-guide',
    title: 'Accessible venue guide',
    category: 'Accessibility',
    problem:
      'Visitors who need step-free access often have to call ahead to find out whether a venue has a usable entrance, lift, or restroom.',
    audience: 'People planning an accessible visit and staff who maintain venue information.',
    workflow: [
      'Venue managers publish entrance, lift, and restroom details with the date they last checked them.',
      'Visitors filter venues by the features they need and see which details are still unverified.',
      'Visitors report outdated information so venue managers can verify and correct it.',
    ],
    pilot:
      'Map ten public venues with a local disability advocacy group. Ask participants to plan a visit and note which details still require a phone call.',
    measure: 'Count how many participants can choose a suitable entrance using the guide alone.',
  },
  {
    slug: 'waste-collection-handoff',
    title: 'Waste collection handoff tracker',
    category: 'Waste management',
    problem:
      'Apartment managers and collection crews need a shared record of which sorted waste was picked up, which bins were rejected, and what needs a follow-up.',
    audience: 'Apartment managers and crews handling separated waste streams.',
    workflow: [
      'Building managers record pickup points and the waste streams available at each one.',
      'Collectors mark each stream as collected, missed, or rejected and record the reason.',
      'Managers review unresolved pickups and share recurring sorting issues with residents.',
    ],
    pilot:
      'Run the workflow in two apartment buildings for two weeks. Compare missed pickups and repeated sorting problems with the existing log.',
    measure: 'Compare missed pickups and repeat sorting problems with the current log.',
  },
  {
    slug: 'community-water-leak-tracker',
    title: 'Community water leak tracker',
    category: 'Water conservation',
    problem:
      'In a housing society, small leaks at shared taps and tanks can go unresolved when reports arrive through several chats and nobody owns the repair.',
    audience: 'Housing society residents, caretakers, and maintenance staff.',
    workflow: [
      'Residents submit a leak report with a location and an optional photo.',
      'A caretaker merges duplicate reports, assigns the repair, and records the expected visit.',
      'Maintenance staff mark the repair complete and residents can report a leak that returns.',
    ],
    pilot:
      'Use the tracker in one housing society for a month. Compare the time between a report and a confirmed repair with the prior maintenance log.',
    measure:
      'Track the share of reports resolved and the median time from report to verified repair.',
  },
  ...additionalStartupIdeas,
]

/**
 * @param {{title: string, problem: string, workflow: string[], pilot: string, audience?: string, measure?: string}} idea
 */
export function ideaDraft(idea) {
  return {
    title: idea.title,
    brief: [
      idea.problem,
      idea.audience ? `Who it serves\n${idea.audience}` : '',
      `Workflow\n${idea.workflow.map((step, index) => `${index + 1}. ${step}`).join('\n')}`,
      `First pilot\n${idea.pilot}`,
      idea.measure ? `What to measure\n${idea.measure}` : '',
    ]
      .filter(Boolean)
      .join('\n\n'),
  }
}
