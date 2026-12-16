export const additionalStartupIdeas = [
  {
    slug: 'station-cleaning-queue',
    title: 'Rail station cleaning queue',
    category: 'Transport operations',
    problem:
      'Cleaning supervisors receive station complaints through several channels and cannot tell which platform or washroom still needs attention.',
    audience: 'Station cleaning supervisors and shift leads.',
    workflow: [
      'Record a cleaning issue against a station zone with the time and severity.',
      'Assign the task to a crew and show unclaimed tasks at shift handover.',
      'Verify completed tasks and reopen any that fail inspection.',
    ],
    pilot: 'Run one week in two zones of a station with a cleaning supervisor and one crew.',
    measure:
      'Track median time from complaint to verified completion and overdue tasks at handover.',
  },
  {
    slug: 'rail-lost-property',
    title: 'Rail lost property desk',
    category: 'Transport operations',
    problem:
      'Passengers and station desks describe lost property in different ways, making it hard to connect reports with items already handed in.',
    audience: 'Station lost-property clerks and passengers.',
    workflow: [
      'Record found items by route, station, date, and a description visible only to staff.',
      'Collect passenger reports and show clerks likely matches with reasons.',
      'Verify the claimant’s description before recording a handover.',
    ],
    pilot:
      'Pilot with a single station desk using low-value items and the existing claim procedure.',
    measure: 'Compare time spent searching and the share of items returned within a week.',
  },
  {
    slug: 'accessible-transit-handover',
    title: 'Accessible transit handover',
    category: 'Accessibility',
    problem:
      'A commuter may plan around a step-free route only to find that an elevator is out of service or that assistance was missed at a transfer.',
    audience: 'Transit accessibility staff and riders who need step-free routes.',
    workflow: [
      'Let station staff record working lifts, outage times, and temporary alternatives.',
      'Show riders route conditions with the time each update was verified.',
      'Pass assistance requests between stations and record whether each handover happened.',
    ],
    pilot: 'Test one transfer route with staff at two stations and riders who use mobility aids.',
    measure: 'Count stale outage updates and missed assistance handovers.',
  },
  {
    slug: 'school-reading-kit',
    title: 'School reading practice kit',
    category: 'Education',
    problem:
      'Teachers in mixed-level classrooms need a way to assign different reading practice without preparing separate paper packs every week.',
    audience: 'Primary school teachers working with mixed reading levels.',
    workflow: [
      'Assemble short reading sets by level and language from teacher-approved material.',
      'Assign sets to groups and make the next round available offline before class.',
      'Record the questions pupils struggled with so teachers can adjust the next lesson.',
    ],
    pilot:
      'Use two reading levels in one class for three weeks with a teacher reviewing the content.',
    measure:
      'Measure preparation time and how often pupils complete the practice assigned to their group.',
  },
  {
    slug: 'apprenticeship-skill-log',
    title: 'Apprenticeship skill log',
    category: 'Workforce training',
    problem:
      'Apprentices often leave a placement with attendance records but few verifiable examples of the work they learned to do.',
    audience: 'Small employers, training providers, and workplace mentors.',
    workflow: [
      'Set a short list of skills the placement can demonstrate.',
      'Let apprentices add work evidence without sharing customer records.',
      'Ask a mentor to verify each skill and export a record the apprentice can share.',
    ],
    pilot: 'Pilot with one workshop and five apprentices for a month.',
    measure:
      'Count skills verified with evidence and the time mentors spend reviewing each submission.',
  },
  {
    slug: 'substitute-teacher-board',
    title: 'Substitute teacher handoff board',
    category: 'Education',
    problem:
      'When a teacher is absent, a substitute may arrive without a lesson plan or know which activities have already been covered.',
    audience: 'School coordinators and substitute teachers.',
    workflow: [
      'Publish a substitute request for a subject, class, and period.',
      'Attach the lesson plan, required materials, and where the class left off.',
      'Record the material covered and pass unresolved tasks back to the regular teacher.',
    ],
    pilot: 'Run the board with one department during two weeks of planned absences.',
    measure:
      'Track how many substitute lessons start with a complete handoff and require follow-up.',
  },
  {
    slug: 'loading-bay-bookings',
    title: 'Market loading bay bookings',
    category: 'Urban logistics',
    problem:
      'Deliveries arrive together at busy markets, leaving drivers queueing and blocking pedestrian access while they wait to unload.',
    audience: 'Market associations, shop owners, and delivery dispatchers.',
    workflow: [
      'Publish loading windows and the size of vehicles each bay can accept.',
      'Let dispatchers reserve or release a slot and log late arrivals.',
      'Give a steward a walk-in queue and a way to reassign unused capacity.',
    ],
    pilot: 'Use one loading area during the morning rush for a week.',
    measure:
      'Compare driver wait time and the number of deliveries unloaded outside assigned bays.',
  },
  {
    slug: 'repair-priority-board',
    title: 'Street repair priority board',
    category: 'Civic operations',
    problem:
      'Public works crews need to rank repair requests with evidence about safety, location, and repeated damage before putting them on a schedule.',
    audience: 'Local public works supervisors responsible for street repairs.',
    workflow: [
      'Group repeated reports at the same location into one repair record.',
      'Record a reason for the priority and show dependencies before assigning a crew.',
      'Compare verified fixes with reopened reports during weekly planning.',
    ],
    pilot: 'Backfill fifty recent repairs in one ward and use the board in two planning meetings.',
    measure:
      'Measure duplicate assignments and how often high-priority jobs miss their scheduled visit.',
  },
  {
    slug: 'bus-gap-diary',
    title: 'Bus service gap diary',
    category: 'Transport planning',
    problem:
      'A timetable shows scheduled trips but gives planners little detail about where riders repeatedly wait through a missed or full bus.',
    audience: 'Route planners and community groups on low-frequency bus routes.',
    workflow: [
      'Collect reports by stop and scheduled trip without requiring passenger names.',
      'Compare weekly clusters with operator logs and mark which cases can be confirmed.',
      'Track one service adjustment and compare later reports along the same route.',
    ],
    pilot: 'Focus on one corridor and three stops over two weeks before proposing a change.',
    measure:
      'Count confirmed service gaps and compare wait reports before and after one intervention.',
  },
  {
    slug: 'grain-storage-log',
    title: 'Grain storage inspection log',
    category: 'Agriculture',
    problem:
      'Small storage operators often keep readings on paper, making it difficult to spot repeated moisture problems or see which lot was affected.',
    audience: 'Warehouse supervisors and farmer cooperatives.',
    workflow: [
      'Label lots with intake date and storage location.',
      'Record readings against the correct lot and flag readings outside the operator’s limits.',
      'Track follow-up inspections and record how lot status was resolved.',
    ],
    pilot: 'Run the log in one cooperative store for one storage cycle using existing meters.',
    measure: 'Track missing readings and time to investigate an out-of-range result.',
  },
  {
    slug: 'produce-grade-ledger',
    title: 'Produce grading and payout ledger',
    category: 'Agriculture',
    problem:
      'Growers and cooperative staff can disagree about a delivery’s grade when deductions are recorded after produce has already been mixed.',
    audience: 'Produce cooperatives and grading desk operators.',
    workflow: [
      'Record the weight and grade of each delivery and issue a receipt before goods are pooled.',
      'Publish the grading rules and show staff which rate was used for a payout.',
      'Let a grower request a review while retaining the original grade and decision.',
    ],
    pilot: 'Use one crop and one collection centre across two market days.',
    measure: 'Compare disputes over grades and payouts against the previous collection days.',
  },
  {
    slug: 'harvest-collection-board',
    title: 'Harvest collection board',
    category: 'Agriculture',
    problem:
      'A shared truck can leave half empty while boxes at another farm wait because harvest readiness and collection times were planned separately.',
    audience: 'Farmer groups that share transport to wholesale markets.',
    workflow: [
      'Collect estimated box counts and pickup windows from each farm.',
      'Plan collection rounds within the existing truck’s capacity.',
      'Record actual box counts and mark loads that need a second pickup.',
    ],
    pilot: 'Coordinate one truck serving three farms on a single produce route.',
    measure: 'Compare truck fill rate and the weight left waiting after each trip.',
  },
  {
    slug: 'reusable-container-return',
    title: 'Reusable container return desk',
    category: 'Circular economy',
    problem:
      'Shops using returnable containers struggle to reconcile how many were issued, returned, and retired when several staff share the same counter.',
    audience: 'Small food businesses piloting reusable takeaway packaging.',
    workflow: [
      'Give each container a simple label and record when a customer takes it.',
      'Accept returns at participating counters and record damaged containers separately.',
      'Reconcile deposits against returns before closing each shift.',
    ],
    pilot: 'Track one container type across two takeaway counters for a month.',
    measure: 'Measure return rates by week and unresolved deposit discrepancies.',
  },
  {
    slug: 'repair-parts-exchange',
    title: 'Repair parts exchange',
    category: 'Circular economy',
    problem:
      'Repair shops can have compatible parts sitting unused nearby while technicians order replacements or decline a fix.',
    audience: 'Independent appliance and electronics repair shops.',
    workflow: [
      'List spare parts with model compatibility, condition, and pickup availability.',
      'Let shops request a hold and confirm compatibility before collecting.',
      'Close fulfilled or cancelled requests and remove listings that are out of stock.',
    ],
    pilot: 'Start with three shops and a single appliance category.',
    measure: 'Count repairs completed using a matched part and track time from request to pickup.',
  },
  {
    slug: 'construction-material-reuse',
    title: 'Construction material reuse board',
    category: 'Circular economy',
    problem:
      'Small renovations discard usable fixtures because removal dates and resale or donation requests are handled separately.',
    audience: 'Renovation contractors and local reuse centres.',
    workflow: [
      'Record items due for removal with dimensions, condition, and collection date.',
      'Let recipients reserve items and confirm vehicle or lifting needs.',
      'Update each item with its actual handover or disposal outcome.',
    ],
    pilot: 'Run on one refurbishment project with a single reuse partner.',
    measure: 'Compare usable items recovered with the number of uncollected reservations.',
  },
  {
    slug: 'shared-tank-refill-board',
    title: 'Shared water tank refill board',
    category: 'Water conservation',
    problem:
      'Buildings that rely on scheduled refills need a simple way to avoid duplicate orders and to tell residents when a delivery is delayed.',
    audience: 'Building managers coordinating shared storage and refill vendors.',
    workflow: [
      'Record measured tank levels and show when a reorder threshold is reached.',
      'Assign and acknowledge one refill booking at a time.',
      'Record quantity received and share delivery status with residents.',
    ],
    pilot: 'Test one building for four weeks with manual level readings.',
    measure: 'Count duplicate orders and time periods with inadequate reserve.',
  },
  {
    slug: 'water-meter-reconciliation',
    title: 'Water meter reconciliation desk',
    category: 'Water conservation',
    problem:
      'Facility teams can miss leaks when the building’s incoming meter and the readings from individual sections are checked on different days.',
    audience: 'Facilities teams at campuses and mixed-use buildings.',
    workflow: [
      'Schedule coordinated readings using a consistent unit and time window.',
      'Compare the incoming total with valid section readings and flag missing data separately.',
      'Assign investigations and record whether the discrepancy was explained.',
    ],
    pilot: 'Track one building with an existing main meter and three submeters.',
    measure: 'Measure unexplained differences and how long they stay open.',
  },
  {
    slug: 'solar-service-scheduler',
    title: 'Rooftop solar service scheduler',
    category: 'Energy operations',
    problem:
      'Small solar installers struggle to find the right site records when an owner reports a drop in output months after installation.',
    audience: 'Rooftop solar installers and their service coordinators.',
    workflow: [
      'Register each installation with its service plan, equipment list, and contact person.',
      'Open a service ticket against the correct installation with recent readings.',
      'Schedule a technician and record the likely cause and final work completed.',
    ],
    pilot: 'Use the tool on ten existing installations during one service cycle.',
    measure: 'Track first-response time and repeat visits for the same issue.',
  },
  {
    slug: 'shared-charger-desk',
    title: 'Shared EV charger desk',
    category: 'Energy operations',
    problem:
      'Residents with a shared charger need a fair way to book time and report faults without tying up the charger with abandoned reservations.',
    audience: 'Housing societies with a shared EV charger.',
    workflow: [
      'Publish available charging windows and let residents cancel unused bookings.',
      'Record check-in against a reservation and release windows that go unused.',
      'Log blocked or faulty chargers and show when a booking has to be rescheduled.',
    ],
    pilot: 'Pilot with one charger and residents who already share it.',
    measure: 'Measure unused bookings, disputes, and rescheduled sessions.',
  },
  {
    slug: 'building-energy-rounds',
    title: 'Building energy rounds',
    category: 'Energy operations',
    problem:
      'School and office managers need a way to spot equipment that runs overnight before spending money on new energy controls.',
    audience: 'Facility managers at schools and small offices.',
    workflow: [
      'Set a checklist of rooms and equipment expected to be off after hours.',
      'Record exceptions and assign a person to investigate repeat findings.',
      'Compare weekly meter readings against operating hours and recent changes.',
    ],
    pilot: 'Run evening inspections for two weeks across one building with an accessible meter.',
    measure: 'Track repeat exceptions and overnight consumption before and after fixes.',
  },
  {
    slug: 'air-quality-activity-log',
    title: 'Workshop dust activity log',
    category: 'Environmental monitoring',
    problem:
      'Workshop managers may have dust readings but no record of which activities or maintenance changes coincided with a spike.',
    audience: 'Small workshops operating existing air-quality monitors.',
    workflow: [
      'Record scheduled tasks and log when dust-producing work actually starts.',
      'Align existing sensor readings with the task timeline and flag missing readings.',
      'Review patterns alongside maintenance records and note which control was checked.',
    ],
    pilot: 'Use one existing monitor and one work area during two weeks of normal operations.',
    measure:
      'Measure the share of elevated readings with a usable activity record and time to investigate.',
  },
  {
    slug: 'public-restroom-inspection',
    title: 'Public restroom inspection board',
    category: 'Facilities',
    problem:
      'A restroom can be marked inspected without giving the next shift enough information about a broken fixture or missing supplies.',
    audience: 'Contract cleaning teams and facility supervisors.',
    workflow: [
      'Create a short inspection checklist for each location.',
      'Flag repairs separately from cleaning or supply needs and assign an owner.',
      'Verify fixes at the next inspection and keep unresolved items visible.',
    ],
    pilot: 'Pilot in three facilities already covered by the same contractor.',
    measure: 'Compare repeat findings and time from first report to verified repair.',
  },
  {
    slug: 'shelter-foster-handoff',
    title: 'Animal foster handoff board',
    category: 'Animal welfare',
    problem:
      'Shelters coordinating temporary homes need a reliable record of which animal is placed where and when supplies or collection are due.',
    audience: 'Animal shelter coordinators and foster volunteers.',
    workflow: [
      'Record an animal’s foster placement dates and supplies that travel with it.',
      'Confirm pickup and return details with the volunteer.',
      'Flag overdue handovers and keep the contact record visible to authorized coordinators.',
    ],
    pilot: 'Run the handoff board for ten placements in one shelter.',
    measure: 'Count missed pickups and the time coordinators spend checking placement status.',
  },
  {
    slug: 'school-meal-planning',
    title: 'School meal portions planner',
    category: 'Food operations',
    problem:
      'Meal teams can overprepare on low-attendance days or make last-minute adjustments when attendance is passed to the kitchen too late.',
    audience: 'Schools with an on-site kitchen or meal provider.',
    workflow: [
      'Share expected meal counts by class before the kitchen starts preparation.',
      'Record attendance changes and the final number of portions served.',
      'Compare prepared and served counts while recording leftover or shortfall reasons.',
    ],
    pilot: 'Use one menu cycle in a single kitchen and keep existing food service procedures.',
    measure:
      'Track days with shortages, portions left over, and when final counts reach the kitchen.',
  },
  {
    slug: 'shareable-benefits-checklist',
    title: 'Community benefits paperwork checklist',
    category: 'Community services',
    problem:
      'Help desks spend repeated visits explaining which documents someone should bring before the relevant public office can review a request.',
    audience: 'Community help-desk staff and people preparing for an appointment.',
    workflow: [
      'Create a checklist from office-provided guidance and date each update.',
      'Let a visitor mark what they have and print a list of the documents still needed.',
      'Record common missing documents without retaining identity scans or making eligibility decisions.',
    ],
    pilot:
      'Test one administrative process with an existing help desk and office-approved guidance.',
    measure: 'Track return visits caused by missing paperwork and errors in the checklist.',
  },
]
