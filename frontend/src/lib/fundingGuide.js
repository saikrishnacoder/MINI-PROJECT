export const fundingSourcesReviewed = '2026-12-29'

export const fundingRoutes = [
  {
    name: 'Paid pilot',
    stage: 'You can deliver a measurable result',
    detail:
      'Find a buyer with a budget. Agree on the price, scope, acceptance test, invoice dates and what happens after the pilot.',
  },
  {
    name: 'Grant',
    stage: 'You have a prototype or validation milestone',
    detail:
      'Match the work to the published call. Check eligible expenses, your contribution, reporting and when each payment is released.',
  },
  {
    name: 'Loan or subsidy',
    stage: 'The business can repay from cash flow',
    detail:
      'Estimate repayment in a slow month. Review the full interest and fee schedule, collateral terms and when any subsidy is credited.',
  },
  {
    name: 'Equity',
    stage: 'You can show repeatable growth',
    detail:
      'Explain what the capital buys and how the business grows. Compare ownership dilution, investor rights and the terms for later rounds.',
  },
]

export const fundingTypes = [
  { id: 'grants', label: 'Grants' },
  { id: 'debt', label: 'Loans & subsidies' },
  { id: 'equity', label: 'Equity' },
  { id: 'credits', label: 'Cloud credits' },
  { id: 'procurement', label: 'Public procurement' },
  { id: 'incubation', label: 'Incubator support' },
]

export const fundingResearchLinks = [
  {
    label: 'Startup India schemes playbook',
    publisher: 'Startup India',
    detail:
      'Compare central government schemes and find the agencies responsible for each one in the June 2026 PDF.',
    url: 'https://www.startupindia.gov.in/content/dam/startupindia/homebanners/Startup-Schemes-Playbook-June-2026.pdf',
  },
  {
    label: 'DPIIT recognition',
    publisher: 'Startup India',
    detail:
      'Check who qualifies and how to submit recognition through the National Single Window System.',
    url: 'https://www.startupindia.gov.in/content/sih/en/startupgov/startup_recognition_page.html',
  },
  {
    label: 'Find a technology incubator',
    publisher: 'Department of Science and Technology',
    detail:
      'Locate a Technology Business Incubator and check its website for upcoming application windows.',
    url: 'https://nidhi.dst.gov.in/nidhitbi/',
  },
  {
    label: 'Current biotech calls',
    publisher: 'BIRAC',
    detail:
      'Find opening and closing dates for BIRAC calls and follow the individual notice for application instructions.',
    url: 'https://birac.nic.in/cfp.php',
  },
]

export const fundingGuide = {
  software: {
    firstMove:
      'Offer a paid pilot to one team with a named budget owner. Measure time saved or errors avoided before building integrations or training a custom model.',
    evidence:
      'Bring a working demo, signed pilot scope, delivery and support costs, and a baseline for the outcome you will measure. For AI, show failure cases and who reviews outputs.',
    routes: [
      {
        name: 'MeitY GENESIS',
        kind: 'Incubator support',
        types: ['incubation'],
        amount: 'Set by the implementing agency and track',
        intake: 'Agency-specific calls',
        fit: 'Technology startups serving the scheme’s Tier II and Tier III focus. GENESIS covers early-stage, pilot or investment, and deep-tech tracks.',
        terms:
          'The scheme brief describes the umbrella program. The agency’s call sets founder and location rules, award terms, and eligible costs for the individual track.',
        apply:
          'Use MeitY Startup Hub to find a participating agency. Open its current call and confirm location, stage, documents and submission dates before applying.',
        prepare:
          'A pitch, prototype or pilot scope, milestone budget and evidence of the local fit.',
        url: 'https://www.meity.gov.in/static/uploads/2024/02/About-GENESIS_Scheme.pdf',
        sourceNote: 'Start with the scheme brief for the pilot, early-stage and deep-tech tracks.',
        references: [
          {
            label: 'MeitY Startup Hub',
            detail: 'Find the scheme and its implementing-agency information.',
            url: 'https://msh.meity.gov.in/schemes/genesis',
          },
        ],
      },
      {
        name: 'NIDHI Seed Support Program',
        kind: 'Incubator seed finance',
        types: ['incubation', 'debt', 'equity'],
        amount: 'Up to ₹1 crore per startup',
        intake: 'Periodic incubator calls',
        fit: 'An India-registered company ready for commercialization. The guidelines require at least three months with the incubator and at least 51% Indian promoter shareholding.',
        terms:
          'Incubators can use a soft loan, equity or equity-linked instruments. Review the incubator’s offered terms, milestone schedule and repayment or ownership obligations.',
        apply:
          'Find a listed seed-support incubator, confirm that its startup intake is accepting applications, and apply to the incubator.',
        prepare:
          'Pilot evidence, a commercialization plan, monthly cash needs and a milestone budget.',
        url: 'https://nidhi.dst.gov.in/nidhissp/',
        sourceNote: 'Check the DST overview and how the incubator process works.',
        references: [
          {
            label: 'Seed-supported incubator directory',
            detail: 'Find technology business incubators that have received NIDHI seed support.',
            url: 'https://nidhi.dst.gov.in/document/list-of-nidhi-seed-supported-tbi/',
          },
          {
            label: 'Seed-support guidelines',
            detail: 'Read the incubation, ownership and financing rules.',
            url: 'https://nidhi.dst.gov.in/document/nidhi-seed-support-program-nidhi-ssp-guidelines/',
          },
        ],
      },
      {
        name: 'AWS Activate',
        kind: 'Cloud credits',
        types: ['credits'],
        amount: 'Founders starts at US$1,000. Portfolio offers up to US$200,000.',
        intake: 'Applications through AWS',
        fit: 'Pre-Series B startups founded within the last ten years with an AWS account on the Paid Tier plan. Portfolio applicants need an organization ID from an Activate Provider.',
        terms:
          'AWS says some Founders applicants may qualify for up to US$5,000. Credits cover eligible AWS usage. Check expiration, exclusions, prior awards and costs after credits run out.',
        apply:
          'Compare the Founders and Portfolio tracks. Apply through AWS with a startup profile and, for Portfolio, the organization ID supplied by your investor or accelerator.',
        prepare: 'Your company profile, projected AWS usage and the provider ID if applicable.',
        url: 'https://aws.amazon.com/startups/credits/',
        sourceNote: 'Compare the current credit tiers and application requirements on AWS.',
        references: [
          {
            label: 'AWS Activate application',
            detail: 'Open the AWS Startups sign-in and application flow.',
            url: 'https://startups.aws.com/join?destination=/credits/apply',
          },
          {
            label: 'AWS application walkthrough',
            detail: 'See what to prepare for direct and provider-backed applications.',
            url: 'https://aws.amazon.com/aws-startups/learn/applying-for-aws-activate-credits-a-step-by-step-guide/',
          },
        ],
      },
      {
        name: 'Microsoft for Startups',
        kind: 'Cloud credits',
        types: ['credits'],
        amount: 'Up to US$150,000 in eligible Azure startup credits over time',
        intake: 'Applications through Microsoft',
        fit: 'Software startups that can use Azure credits to build and run their product. Investor Network-backed startups may qualify for higher-value benefits sooner.',
        terms:
          'Microsoft ties additional credits to eligibility, verified progress and Azure usage. Check eligible services, expiration and the cost of running workloads after credits.',
        apply:
          'Use the official Microsoft for Startups website to begin and read the program overview for current verification requirements.',
        prepare: 'A startup profile, details about your product and a projected Azure budget.',
        url: 'https://www.microsoft.com/en-us/startups',
        sourceNote: 'Read the current Azure startup credit offer on Microsoft’s program page.',
        references: [
          {
            label: 'Azure startup portal',
            detail: 'Open Microsoft’s startup sign-in or enrollment flow in Azure.',
            url: 'https://portal.azure.com/?homeview=startup#home',
          },
          {
            label: 'Microsoft program overview',
            detail: 'Check how credits are unlocked and how the Investor Network affects access.',
            url: 'https://learn.microsoft.com/en-us/startups/microsoft-for-startups/overview',
          },
          {
            label: 'How to use startup credits',
            detail: 'Find redemption steps and what Microsoft credits cover.',
            url: 'https://learn.microsoft.com/en-us/startups/build/getting-started/use-startup-credits',
          },
        ],
      },
    ],
  },
  climate: {
    firstMove:
      'Find a farm cooperative, processor, or facility operator to host a field trial. Ask the partner to cover installation or testing where the savings justify it.',
    evidence:
      'Bring a site letter, an installation budget, a baseline and a failure log. Define the unit you will measure, such as water per hectare or spoilage per shipment.',
    routes: [
      {
        name: 'NIDHI PRAYAS 2.0',
        kind: 'Prototype grant',
        types: ['grants', 'incubation'],
        amount: 'Up to ₹20 lakh at a PC or ₹40 lakh at an APC',
        intake: 'Centre-led calls',
        fit: 'Indian individual innovators aged 18 or older, or eligible early-stage startups developing a tangible, physical technology prototype. Applicants that are startups must be no more than five years old, with at least 51% Indian citizen ownership.',
        terms:
          'The guidelines allow up to 15 months from the first tranche to build and validate the prototype. A standalone software dashboard fails the physical-product requirement.',
        apply:
          'Check the March 2026 guidelines and find a PRAYAS Centre or Advanced PRAYAS Centre with an appropriate call.',
        prepare:
          'Evidence of IP ownership or a license, prototype drawings, component quotes, and a build-and-test plan.',
        url: 'https://nidhi.dst.gov.in/prayas2-0/',
        sourceNote: 'Compare the regular and advanced centre tracks on the DST program page.',
        references: [
          {
            label: 'March 2026 program guidelines',
            detail:
              'Read prototype eligibility, eligible costs and milestone rules in the official PDF.',
            url: 'https://cdnbbsr.s3waas.gov.in/s312b1e42dc0746f22cf361267de07073f/uploads/2026/05/20260520803129779.pdf',
          },
        ],
      },
      {
        name: 'AgriSURE Direct Scheme',
        kind: 'Equity investment',
        types: ['equity'],
        amount: 'Up to ₹25 crore per startup, subject to AIF rules',
        intake: 'Investment review',
        fit: 'India-incorporated, DPIIT-recognised startups addressing agriculture or rural development. Examples include farm technology, food processing, rural supply chains and waste management.',
        terms:
          'The Direct Scheme invests in startups. The separate fund-of-funds scheme invests in other funds. An investment is negotiated and subject to due diligence.',
        apply:
          'Open the Direct Scheme details and use the official NABVENTURES contact. Its site warns against agents who charge to submit funding applications.',
        prepare:
          'Field results, unit economics, cap table, proposed use of funds, and evidence you can sell at more sites.',
        url: 'https://nabventures.in/agrisure.aspx',
        sourceNote: 'Find the Direct Scheme terms and contact the fund manager through this page.',
        references: [],
      },
    ],
  },
  health: {
    firstMove:
      'For workflow or accessibility software, run a non-clinical pilot with a clinic, rehabilitation centre or disability organisation. Confirm who can approve use and who controls the budget.',
    evidence:
      'Bring a partner letter, accessibility results, a data-handling plan and pilot measures. If the product makes a clinical claim, document the validation and regulatory path first.',
    routes: [
      {
        name: 'BIRAC Biotechnology Ignition Grant',
        kind: 'Proof-of-concept grant',
        types: ['grants'],
        amount: 'Up to ₹50 lakh for up to 18 months',
        intake: 'Call-based',
        fit: 'An eligible biotechnology innovation with commercialization potential. A booking or referral app alone falls outside the biotechnology scope.',
        terms:
          'BIRAC lists a usual January and July call calendar. Use the live call for dates, eligibility and costs. BIG Partners provide mentoring and monitor the work.',
        apply:
          'Find the current call on BIRAC, read its BIG guidelines and follow the online proposal instructions for your applicant category.',
        prepare:
          'Proof-of-concept milestones, technical evidence, a commercialization plan and an itemized budget.',
        url: 'https://birac.nic.in/big.php',
        sourceNote: 'Read the grant terms, guidelines and proposal formats.',
        references: [
          {
            label: 'BIRAC calls for proposals',
            detail: 'Check BIRAC’s live list for the next BIG call and submission dates.',
            url: 'https://birac.nic.in/cfp.php',
          },
        ],
      },
      {
        name: 'Atal New India Challenge',
        kind: 'Challenge grant',
        types: ['grants'],
        amount: 'Up to ₹1 crore over 12–18 months',
        intake: 'Only for a matching published round',
        fit: 'A prototype that addresses a specific challenge in the notice. Potential themes alone give no eligibility.',
        terms:
          'The program supports selected teams from prototype toward commercialization. The individual round governs applicant rules, deadlines and award terms.',
        apply:
          'Check Atal Innovation Mission for an active problem statement and read the requirements for that round before preparing a submission.',
        prepare:
          'A working demo, a field partner and a milestone plan tied to the published problem statement.',
        url: 'https://aim.gov.in/atal-new-india-challenge-2.0.php',
        sourceNote: 'Read the program overview and find its challenge categories.',
        references: [
          {
            label: 'Challenge statements',
            detail: 'Check whether your prototype fits a published problem statement.',
            url: 'https://aim.gov.in/sectors-and-challenges-2.0.php',
          },
          {
            label: 'ANIC eligibility rules',
            detail: 'Check who can apply and the conditions attached to the round.',
            url: 'https://aim.gov.in/eligibility-2.0.php',
          },
        ],
      },
      {
        name: 'BIRAC SEED Fund',
        kind: 'Incubator-led equity',
        types: ['equity', 'incubation'],
        amount: 'Up to ₹30 lakh in equity support',
        intake: 'Through selected BioNEST incubators',
        fit: 'Biotechnology startups that already have proof of concept and need capital to reach the next stage of commercialization or investment readiness.',
        terms:
          'The support is equity through a SEED Fund partner. Ask the incubator about valuation, ownership, milestone disbursement and any IP conditions.',
        apply:
          'Find the list of SEED Fund partner incubators on BIRAC’s program page. Ask a relevant incubator about its latest startup intake.',
        prepare:
          'Proof-of-concept results, commercialization plan, capitalization table and use-of-funds budget.',
        url: 'https://birac.nic.in/seedFundNew.php',
        sourceNote: 'Find the post-proof-of-concept terms and SEED partner list on BIRAC.',
        references: [],
      },
    ],
  },
  'small-business': {
    firstMove:
      'Use paid orders to validate demand. Model how much cash stays in inventory and how long customers take to pay before borrowing.',
    evidence:
      'Bring supplier quotes, paid orders, margin per sale, a monthly cash-flow forecast, and a repayment plan for a slow month.',
    routes: [
      {
        name: 'Pradhan Mantri MUDRA Yojana',
        kind: 'Business loan',
        types: ['debt'],
        amount: 'Up to ₹10 lakh across Shishu, Kishor and Tarun',
        intake: 'Through participating lenders',
        fit: 'Eligible income-generating microenterprises in manufacturing, trade, services or activities allied to agriculture.',
        terms:
          'Shishu covers up to ₹50,000, Kishor over ₹50,000 to ₹5 lakh, and Tarun over ₹5 lakh to ₹10 lakh. Tarun Plus covers over ₹10 lakh to ₹20 lakh for applicants who successfully repaid a previous Tarun loan.',
        apply:
          'Ask a member bank, NBFC, or microfinance institution for its checklist and a written quote for interest, fees, tenor and repayments.',
        prepare:
          'A business plan, records of current sales, equipment quotes and a monthly repayment forecast.',
        url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2240159&lang=2&reg=48',
        sourceNote: 'Read the Government of India’s official breakdown of the four loan tiers.',
        references: [],
      },
      {
        name: 'Prime Minister’s Employment Generation Programme',
        kind: 'Credit-linked subsidy',
        types: ['debt'],
        amount: 'Published project caps of ₹50 lakh for manufacturing and ₹20 lakh for services',
        intake: 'Confirm current intake with the implementing agency',
        fit: 'Eligible new microenterprises with capital expenditure. Existing businesses should ask whether they qualify for the separate upgrade route.',
        terms:
          'The KVIC guidelines list these project-cost ceilings for calculating the subsidy. The bank appraises the loan. Confirm the latest ceilings, own contribution and rural or urban subsidy rate before budgeting.',
        apply:
          'Confirm intake through the official PMEGP portal or with the implementing agency. Prepare a detailed project report and follow the listed agency and bank process.',
        prepare:
          'Project-cost breakdown, equipment quotes, market evidence, a cash-flow forecast and any category certificates.',
        url: 'https://common-pmegp.msme.gov.in/Home/TermsAndConditions',
        sourceNote: 'Review the agency’s terms and confirm intake with the implementing agency.',
        references: [
          {
            label: 'KVIC PMEGP guidelines',
            detail:
              'Read the published project-cost ceilings, subsidy tables and bank process in the guideline PDF.',
            url: 'https://www.kvic.gov.in/kvicres/update/pmegp/PMEGP_Guidelines_Certified_2022.pdf',
          },
          {
            label: 'Khadi and Village Industries Commission',
            detail:
              'Find the implementing agency’s PMEGP information and contact routes if the application portal is unavailable.',
            url: 'https://www.kvic.gov.in/kvicres/index.php',
          },
        ],
      },
    ],
  },
  community: {
    firstMove:
      'Start with a school, nonprofit or agency that can host and pay for a small pilot. Agree who will own delivery and pay for the next cohort or site.',
    evidence:
      'Bring a partner letter, baseline, budget per site or participant, feedback plan and an owner for follow-up.',
    routes: [
      {
        name: 'UNICEF Venture Fund',
        kind: 'Equity-free funding',
        types: ['grants'],
        amount: 'Up to US$100,000 and one year of mentoring',
        intake: 'Rolling call listed on the fund’s page',
        fit: 'A for-profit startup in a UNICEF programme country with an existing frontier-technology prototype that can benefit children. The funded solution must be open source or become so.',
        terms:
          'The FAQ gives funded teams until month six to open-source the funded solution. Review the terms for the current call and the effect on your licensing plans.',
        apply:
          'Use UNICEF’s eligibility check, then open the rolling call from its funding page. Check the individual status before submitting.',
        prepare:
          'A live prototype, early pilot results, a clear benefit for children, and a plan to publish the solution under an appropriate license.',
        url: 'https://www.unicefventurefund.org/apply-funding',
        sourceNote: 'Run the eligibility check and confirm the current status of the rolling call.',
        references: [
          {
            label: 'Rolling call form',
            detail: 'Open the expression-of-interest form linked from UNICEF’s funding page.',
            url: 'https://form.jotform.com/263164435118354',
          },
          {
            label: 'Eligible programme countries',
            detail: 'Check the official UNICEF country list before starting the form.',
            url: 'https://www.unicefventurefund.org/sites/default/files/2023-08/unicef-programme-country%20%281%29.pdf',
          },
        ],
      },
      {
        name: 'Government e-Marketplace',
        kind: 'Public procurement',
        types: ['procurement'],
        amount: 'Revenue depends on the awarded order',
        intake: 'Buyer-specific opportunities',
        fit: 'An eligible seller that can supply a product or service a public buyer needs and meet the buyer’s terms.',
        terms:
          'Compare the delivery, acceptance and payment terms before bidding. Budget for the cash you need to fulfil the order.',
        apply:
          'Use GeM’s official Seller Journey to understand registration and selling. Review the separate technical and financial requirements for the opportunity.',
        prepare:
          'Seller documents, a service or product listing, delivery capacity and a priced offer.',
        url: 'https://elearning.gem.gov.in/course/index.php?categoryid=2',
        sourceNote: 'Follow the official Seller Journey training for registration and selling.',
        references: [],
      },
    ],
  },
}
