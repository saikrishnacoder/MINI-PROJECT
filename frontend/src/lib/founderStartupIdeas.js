export const founderStartupIdeas = [
  {
    slug: 'ai-answer-quality-bench',
    title: 'Quality bench for AI support answers',
    category: 'Developer tools',
    problem:
      'A support team can change an AI model or knowledge base without knowing which previously reliable answers will get worse.',
    audience: 'Support operations leads and engineers who maintain help-desk assistants.',
    workflow: [
      'A lead creates a benchmark from redacted questions and records the source the answer should use.',
      'An engineer runs the same questions against two configurations and queues changed answers for review.',
      'Reviewers mark factual, policy, or citation errors and export the failures that should block release.',
    ],
    pilot:
      'Use 40 redacted questions from one support queue and compare one model or prompt change with the current configuration.',
    measure: 'Track material errors found before release and reviewer minutes per configuration.',
    businessModel:
      'Charge a support team per benchmark workspace and include an initial setup fee.',
    firstFunding:
      'Ask the support lead to fund a four-week pilot tied to a release already on the calendar.',
  },
  {
    slug: 'api-change-notice-router',
    title: 'API change notice router',
    category: 'Developer tools',
    problem:
      'Internal API changes reach client teams late because a changelog does not show which team owns each affected integration.',
    audience: 'Platform engineering leads and teams maintaining internal API clients.',
    workflow: [
      'API owners register versioned schemas and record which teams consume each interface.',
      'The tool compares versions and opens a review item for changes that remove fields or change types.',
      'Client teams acknowledge the notice, record their migration date, and flag an unresolved dependency.',
    ],
    pilot: 'Run on two APIs and three client teams for one release cycle using exported schemas.',
    measure:
      'Compare time between schema change and owner acknowledgment and count unexpected breakages.',
    businessModel: 'Sell a subscription based on the number of tracked APIs to the platform team.',
    firstFunding:
      'Offer a fixed-price release pilot to a platform lead with recurring migration work.',
  },
  {
    slug: 'supplier-document-expiry-desk',
    title: 'Supplier document expiry desk',
    category: 'Team productivity',
    problem:
      'Procurement teams often discover outdated supplier paperwork when a renewal or site visit is already underway.',
    audience: 'Procurement coordinators and regional suppliers serving facilities teams.',
    workflow: [
      'A coordinator records which documents each supplier must provide and assigns a review date.',
      'The supplier uploads a replacement and the reviewer marks it accepted, incomplete, or awaiting clarification.',
      'Managers see upcoming expiries and export the reviewed status before renewing a contract.',
    ],
    pilot:
      'Track 15 suppliers and two document types for one renewal period. Keep sensitive originals in the buyer’s existing storage.',
    measure: 'Track review turnaround and the number of expired items found before renewal.',
    businessModel:
      'Charge facilities operators per supplier portfolio with a separate onboarding fee.',
    firstFunding:
      'Ask a procurement team to pay for a renewal-cycle pilot rather than promising full supplier compliance.',
  },
  {
    slug: 'cold-room-door-loss-log',
    title: 'Cold-room door and loss log',
    category: 'Agriculture',
    problem:
      'Small produce warehouses record damaged stock but struggle to connect losses to repeated temperature excursions or doors left open.',
    audience: 'Cold-room operators and producer cooperatives storing fresh produce.',
    workflow: [
      'Operators log door openings and temperature readings or import them from a compatible sensor.',
      'Shift leads review excursions against the relevant storage zone and add a note about the likely cause.',
      'Managers compare the event history with discarded batches and assign one corrective action per week.',
    ],
    pilot:
      'Instrument one cold room for two weeks and compare event notes and discarded batches with the previous log.',
    measure:
      'Track time spent outside the operator’s targets and spoilage by batch and storage zone.',
    businessModel: 'Charge per site for hardware setup and a recurring reporting subscription.',
    firstFunding:
      'Ask a cooperative to share installation costs in return for a loss report and a decision on a second site.',
  },
  {
    slug: 'irrigation-pump-share-board',
    title: 'Shared irrigation pump booking',
    category: 'Water conservation',
    problem:
      'Farmers sharing irrigation equipment cannot reliably plan around informal bookings and unexpected breakdowns.',
    audience: 'Farmer groups, equipment custodians, and small farms sharing a pump.',
    workflow: [
      'Members request a slot by field and record the approximate operating time they need.',
      'The custodian confirms priority and blocks unavailable slots during repairs.',
      'Members log actual use and the group reviews conflicts and maintenance costs at month-end.',
    ],
    pilot:
      'Trial one pump with one farmer group during a short irrigation cycle alongside its existing paper log.',
    measure:
      'Compare missed turns, unplanned downtime, and time spent resolving booking conflicts.',
    businessModel:
      'Offer an annual group subscription, with optional paid onboarding for cooperatives.',
    firstFunding:
      'Ask the group to co-fund a trial and use agreed maintenance and utilization figures to justify expansion.',
  },
  {
    slug: 'workshop-offcut-exchange',
    title: 'Workshop offcut exchange',
    category: 'Circular economy',
    problem:
      'Furniture workshops discard useful offcuts while nearby training centres buy small quantities of the same materials for practice.',
    audience: 'Small workshops, vocational training staff, and collection coordinators.',
    workflow: [
      'Workshops list offcuts by material, usable dimensions, and safe handling notes.',
      'Training centres reserve batches and agree a pickup or delivery date.',
      'Both sides verify the received batch and record which pieces were usable.',
    ],
    pilot:
      'Match three workshops and one training centre for a month using only clean, untreated wood.',
    measure: 'Track usable weight collected, pickup cost, and repeat reservations.',
    businessModel:
      'Charge for consolidated collections or sell a monthly material supply plan to training centres.',
    firstFunding:
      'Ask one centre to prepay for scheduled collections after the first successful batch.',
  },
  {
    slug: 'clinic-referral-handoff',
    title: 'Clinic referral handoff tracker',
    category: 'Health operations',
    problem:
      'A clinic may issue a referral without knowing whether the receiving provider booked it or whether the patient needs help rescheduling.',
    audience: 'Clinic reception teams and partner referral coordinators.',
    workflow: [
      'Clinic staff create a referral reference and record only the contact details needed for scheduling.',
      'A receiving coordinator updates booking status and flags requests that need a callback.',
      'Staff review unresolved handoffs and record completion without sharing clinical notes in the tracker.',
    ],
    pilot:
      'Use synthetic records first, then run an approved scheduling-only pilot with one referring clinic and one partner.',
    measure: 'Track completed handoffs, scheduling turnaround, and unresolved referrals.',
    businessModel: 'Charge clinic networks per participating site for scheduling coordination.',
    firstFunding:
      'Ask the clinic operations manager to fund a scheduling pilot after agreeing the data-handling plan.',
  },
  {
    slug: 'assistive-device-loan-desk',
    title: 'Assistive equipment loan desk',
    category: 'Accessibility',
    problem:
      'Community lending programmes cannot confirm which mobility or communication aids are available until a volunteer checks storage.',
    audience: 'Disability organisations, equipment librarians, and borrowers.',
    workflow: [
      'Staff record available devices, condition checks, and return dates.',
      'Borrowers request an item and receive an accessible confirmation or a waitlist position.',
      'Staff inspect returned items before lending them again and queue repairs if needed.',
    ],
    pilot:
      'Catalog 20 devices at one partner site and follow one complete checkout and return cycle.',
    measure: 'Track reservation turnaround, overdue items, and equipment lost to repair delays.',
    businessModel:
      'Charge partner organisations per lending site with optional migration and training.',
    firstFunding:
      'Ask the partner to budget for onboarding and demonstrate how many additional loans current stock could support.',
  },
  {
    slug: 'accessible-event-setup',
    title: 'Accessible event setup planner',
    category: 'Accessibility',
    problem:
      'Accommodation requests for small events get lost between event staff, venues, and the contractors responsible for setup.',
    audience: 'Event producers, venue managers, and accessibility coordinators.',
    workflow: [
      'Attendees state what would help them participate without entering a medical diagnosis.',
      'An organiser assigns actions for seating, captioning, or access routes and confirms them with the relevant supplier.',
      'The team checks completion before doors open and follows up on unresolved requests.',
    ],
    pilot:
      'Run one event with a venue partner and review the setup checklist with people who requested accommodations.',
    measure: 'Track requests confirmed before the event and issues discovered only on arrival.',
    businessModel: 'Sell an event-based fee or an annual plan to venues that run recurring events.',
    firstFunding:
      'Offer a paid pilot as part of one event’s operations budget and include the venue in the results review.',
  },
  {
    slug: 'repair-shop-quote-desk',
    title: 'Repair shop quote and deposit desk',
    category: 'Small business',
    problem:
      'Repair shops order parts based on informal approvals and sometimes absorb the cost when customers never confirm the quote.',
    audience: 'Independent appliance and bicycle repair shops.',
    workflow: [
      'Staff create an itemized quote with part costs, estimated labour, and a decision deadline.',
      'The customer approves or declines and receives a receipt for any agreed deposit.',
      'Staff order parts only after approval and notify the customer when collection is ready.',
    ],
    pilot: 'Use one repair counter for 30 jobs and continue using its existing payment provider.',
    measure:
      'Track approval time, unclaimed repairs, and cost of parts ordered without a confirmed quote.',
    businessModel: 'Charge a monthly fee per counter for quotes, approvals, and reminders.',
    firstFunding:
      'Collect a paid first month from shops that save enough staff time during the pilot to renew.',
  },
  {
    slug: 'bulk-pantry-preorder',
    title: 'Bulk pantry preorder board',
    category: 'Food operations',
    problem:
      'Small specialty food sellers buy stock before knowing how much repeat customers will collect on market day.',
    audience: 'Independent pantry shops and producers who sell through weekly pickup.',
    workflow: [
      'A shop publishes a limited preorder list with quantity limits and a collection window.',
      'Customers reserve items and the shop closes orders before placing its supplier request.',
      'A clerk checks off pickups and records cancellations and uncollected stock.',
    ],
    pilot:
      'Run three weekly pickup windows with one shop and a small list of shelf-stable products.',
    measure:
      'Compare leftover stock, order collection rates, and gross margin with ordinary counter sales.',
    businessModel: 'Charge shops a fixed monthly fee for inventory planning and pickup management.',
    firstFunding:
      'Use confirmed orders to test demand before asking a lender to finance inventory.',
  },
  {
    slug: 'returnable-crate-accounts',
    title: 'Returnable crate deposit accounts',
    category: 'Urban logistics',
    problem:
      'Wholesalers and shopkeepers lose track of which reusable delivery crates came back and who is owed a deposit refund.',
    audience: 'Local wholesalers, delivery crews, and the shops returning containers.',
    workflow: [
      'A wholesaler assigns a crate quantity and deposit to an outbound delivery.',
      'The driver records verified returns and missing or damaged crates on the next visit.',
      'Shops review a balance statement and dispute incorrect entries before refunds are processed.',
    ],
    pilot:
      'Use one wholesale route with five shops and run weekly balance reconciliation for a month.',
    measure: 'Track crate loss, disputed balances, and time spent reconciling deposits.',
    businessModel: 'Sell route-based subscriptions to wholesalers with optional labels and setup.',
    firstFunding:
      'Have one wholesaler pay for labels and setup if the expected loss reduction covers the pilot cost.',
  },
  {
    slug: 'offline-library-returns',
    title: 'Offline classroom library loans',
    category: 'Education',
    problem:
      'Schools with intermittent connectivity lose borrowing records when books are taken home and paper registers move between classrooms.',
    audience: 'School librarians, teachers, and community reading programmes.',
    workflow: [
      'Teachers record loans and returns without a connection and see which changes still await sync.',
      'A librarian resolves conflicting entries and prints a pick list for the next classroom visit.',
      'Students can browse available books using only the classroom collection information.',
    ],
    pilot:
      'Run in two classrooms for one month with a small book collection and minimal student identifiers.',
    measure: 'Track accurate returns, unresolved conflicts, and staff time per library visit.',
    businessModel:
      'Charge school networks for setup and support or sell a sponsor-funded rollout per school.',
    firstFunding:
      'Ask a reading programme to cover one school pilot and agree what borrowing and return data it will review.',
  },
  {
    slug: 'heat-relief-site-status',
    title: 'Neighbourhood heat-relief status board',
    category: 'Civic operations',
    problem:
      'People looking for water or a shaded cooling location during hot days may travel to a site that is closed or has run out of supplies.',
    audience: 'Ward coordinators and community groups operating public cooling sites.',
    workflow: [
      'Site operators publish hours and update water, seating, and accessibility status.',
      'The board flags stale updates and lets a coordinator verify availability by phone.',
      'Residents view open facilities and the time each listing was last confirmed.',
    ],
    pilot:
      'Track five sites with a local partner for a defined heat-response period and audit posted hours against actual availability.',
    measure:
      'Track fresh status updates and the number of unsuccessful visits reported by participants.',
    businessModel:
      'Offer seasonal setup and support to municipalities, employers, or implementation partners.',
    firstFunding:
      'Ask a ward or foundation partner to fund the operating pilot and assign staff for verifying updates.',
  },
  {
    slug: 'skills-cohort-employer-check-in',
    title: 'Training placement follow-up board',
    category: 'Workforce training',
    problem:
      'Short training programmes can count completions but often lose track of interviews and job starts after participants leave.',
    audience: 'Training providers, employment coordinators, and employer partners.',
    workflow: [
      'Staff record participant consent and queue agreed follow-up dates.',
      'Employers verify interview or placement milestones with an assigned coordinator.',
      'The programme tracks verified starts and records where a participant needs additional support.',
    ],
    pilot: 'Use one graduating cohort and two employers for 60 days with a clear opt-out process.',
    measure: 'Track verified placements, participant response rates, and staff time per follow-up.',
    businessModel: 'Sell per-cohort tracking and support to workforce programmes.',
    firstFunding:
      'Ask a training operator or its sponsor to add the pilot to an existing placement budget.',
  },
]
