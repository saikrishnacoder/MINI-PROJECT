export const fundingGuide = {
  software: {
    firstMove:
      'Ask a team with a named budget owner to pay for a time-boxed pilot. Agree what success looks like before building integrations or training a custom model.',
    evidence:
      'Bring a working demo, a signed pilot scope, a baseline for time or error rate, and the cost of serving each customer. For AI, include human review and failure cases.',
    routes: [
      {
        name: 'MeitY GENESIS',
        kind: 'Incubator-led support',
        fit: 'Technology founders who fit a participating agency’s Tier II or III city requirements.',
        apply:
          'Find an implementing agency on MeitY Startup Hub and check its current cohort, support track, and eligibility before applying.',
        url: 'https://www.meity.gov.in/static/uploads/2024/02/About-GENESIS_Scheme.pdf',
        verified: '2026-12-16',
      },
      {
        name: 'NIDHI Seed Support Program',
        kind: 'Seed support through incubators',
        fit: 'An innovative technology startup eligible for a participating incubator’s seed-support call.',
        apply:
          'Find a listed technology business incubator and confirm its intake, eligibility and funding terms. Bring pilot results and a plan for bringing the product to market.',
        url: 'https://nidhi.dst.gov.in/nidhissp/',
        verified: '2026-12-16',
      },
    ],
  },
  climate: {
    firstMove:
      'Find a farm cooperative, facility operator, or processor willing to host a field pilot. Ask the partner to cover part of installation or testing if the savings are valuable to them.',
    evidence:
      'Bring a site letter, a baseline, installation and service costs, and a log of failures. Measure an outcome such as water saved, produce loss avoided, or energy use per unit.',
    routes: [
      {
        name: 'NIDHI PRAYAS 2.0',
        kind: 'Prototype support',
        fit: 'An eligible technology innovation that needs prototype funding. Check the program rules before treating a standalone dashboard as a match.',
        apply:
          'Read the current guidelines and identify a participating centre with a matching call. Define what you will build, how you will test it, and the cost of each milestone.',
        url: 'https://nidhi.dst.gov.in/prayas2-0/',
        verified: '2026-12-16',
      },
      {
        name: 'AgriSURE Direct Scheme',
        kind: 'Investment',
        fit: 'An early-stage business addressing an agriculture or rural development opportunity in India.',
        apply:
          'Review the Direct Scheme and contact NABVENTURES through its official page. Present field results, unit economics, and the route from one site to repeatable sales.',
        url: 'https://nabventures.in/agrisure.aspx',
        verified: '2026-12-16',
      },
    ],
  },
  health: {
    firstMove:
      'Run a small, non-clinical pilot with a clinic, rehabilitation centre, or disability organisation. Identify who can buy the tool and who can approve its use.',
    evidence:
      'Bring a partner letter, feedback from participants, accessibility checks, and a plan for handling sensitive data. For a regulated product, establish what approvals and validation are needed before making claims.',
    routes: [
      {
        name: 'BIRAC Biotechnology Ignition Grant',
        kind: 'Proof-of-concept grant',
        fit: 'An eligible commercial biotechnology innovation. A scheduling or accessibility app by itself needs a different funding route.',
        apply:
          'Read the current BIG guidelines and check the active call and partner list on BIRAC. Prepare a proof-of-concept plan, technical milestones, and a budget.',
        url: 'https://birac.nic.in/big.php',
        verified: '2026-12-16',
      },
      {
        name: 'Atal New India Challenge',
        kind: 'Challenge-based support',
        fit: 'A working prototype that addresses a specific published challenge and meets that round’s applicant rules.',
        apply:
          'Look for a matching challenge on the official page. Submit only when a relevant round is open, with a prototype, field partner, and measurable pilot plan.',
        url: 'https://aim.gov.in/atal-new-india-challenge-2.0.php',
        verified: '2026-12-16',
      },
    ],
  },
  'small-business': {
    firstMove:
      'Ask customers for paid orders or deposits against a clear delivery plan. Model costs and cash collection before borrowing for equipment, stock, or working capital.',
    evidence:
      'Bring supplier quotes, actual orders or repeat sales, margin per sale, a monthly cash-flow forecast, and a plan for repayment in a slow month.',
    routes: [
      {
        name: 'Pradhan Mantri MUDRA Yojana',
        kind: 'Business loan',
        fit: 'An eligible microenterprise seeking institutional credit for business equipment or working capital.',
        apply:
          'Contact a member lending institution. Confirm the loan category, required documents, interest, and repayment schedule with the lender.',
        url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2240159&lang=2&reg=48',
        verified: '2026-12-16',
      },
      {
        name: 'Prime Minister’s Employment Generation Programme',
        kind: 'Credit-linked subsidy',
        fit: 'A qualifying new microenterprise with capital expenditure. The portal lists a separate route for eligible upgrades.',
        apply:
          'Check the activity and applicant rules on the official portal, prepare a detailed project report, and submit through the listed implementing agency and bank process.',
        url: 'https://common-pmegp.msme.gov.in/Home/TermsAndConditions',
        verified: '2026-12-16',
      },
    ],
  },
  community: {
    firstMove:
      'Find a school, nonprofit, or local agency to host the pilot. Agree who pays for delivery and who will cover ongoing costs if the first cohort or site succeeds.',
    evidence:
      'Bring a letter from the delivery partner, a budget per site or participant, a baseline, a process for collecting feedback safely, and an owner for follow-up.',
    routes: [
      {
        name: 'UNICEF Venture Fund',
        kind: 'Equity-free call',
        fit: 'A for-profit frontier-technology startup in an eligible programme country with a working prototype, a child-focused outcome, and an open-source commitment.',
        apply:
          'Check the current calls and requirements. Show how the prototype helps children and how you will meet the open-source conditions.',
        url: 'https://www.unicefventurefund.org/apply-funding',
        verified: '2026-12-16',
      },
      {
        name: 'Government e-Marketplace',
        kind: 'Public procurement',
        fit: 'An eligible seller with a deliverable product or service for a government buyer. Revenue comes from winning and delivering an order.',
        apply:
          'Review the GeM seller registration guide, verify registration and listing requirements, and check the buyer’s technical and delivery terms before bidding.',
        url: 'https://mkp.gem.gov.in/registration/signup#!',
        verified: '2026-12-16',
      },
    ],
  },
}
