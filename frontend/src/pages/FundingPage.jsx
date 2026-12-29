import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'

import SiteFrame from '../components/SiteFrame.jsx'
import { Button } from '../components/ui/Button.jsx'
import { fundingCategories, fundingPath } from '../lib/fundingCategories.js'
import { fundingGuide, fundingRoutes, fundingSourcesReviewed } from '../lib/fundingGuide.js'
import '../styles/project-ideas.css'
import '../styles/funding-guide.css'

const preparation = [
  [
    'Write the milestone',
    'Name the buyer or beneficiary, the deliverable, the result you will measure, and the date you will measure it.',
  ],
  [
    'Build a cost and cash plan',
    'Use supplier quotes and separate staff, equipment, testing and travel. Mark the costs you pay before the first milestone or payment.',
  ],
  [
    'Collect the evidence',
    'Prepare the demo, project plan, partner letters and financials. Check the call for incorporation, recognition, ownership and previous funding rules.',
  ],
  [
    'Read the agreement',
    'Confirm eligible expenses, own contribution, IP terms, reporting, disbursement and repayment or equity terms before signing.',
  ],
]

export default function FundingPage() {
  const [params] = useSearchParams()
  const selected = fundingCategories.find(({ id }) => id === params.get('category'))
  const categories = selected ? [selected] : fundingCategories

  return (
    <SiteFrame className="studio">
      <main className="studio-wrap idea-detail funding-guide" id="main-content" tabIndex={-1}>
        <div className="tenor-feature funding-intro">
          <header className="idea-detail-heading">
            <p className="project-idea-category">India funding guide</p>
            <h1>Find funding for your startup</h1>
            <p>
              Compare how founders in India pay for a pilot, build a prototype, or take a product to
              market. Check who qualifies, how much each route offers, and where to apply.
            </p>
            <div className="funding-intro-actions">
              <Button asChild>
                <a href="#funding-categories">
                  Browse programs by sector <ArrowRight size={16} aria-hidden="true" />
                </a>
              </Button>
              <a className="funding-checklist-link" href="#funding-before">
                Application checklist
              </a>
            </div>
          </header>
          <section
            className="tenor-feature-panel funding-summary"
            aria-labelledby="funding-pilot-title"
          >
            <h2 id="funding-pilot-title">Fund the next milestone</h2>
            <dl>
              <div>
                <dt>Validate demand</dt>
                <dd>Price a pilot with a real buyer.</dd>
              </div>
              <div>
                <dt>Build evidence</dt>
                <dd>Match a prototype or test to a grant call.</dd>
              </div>
              <div>
                <dt>Expand what works</dt>
                <dd>Compare repayment capacity and ownership terms.</dd>
              </div>
            </dl>
            <a href="#funding-types">Compare funding types</a>
          </section>
        </div>
        <section className="funding-types" aria-labelledby="funding-types">
          <h2 id="funding-types">Choose a funding type</h2>
          <div className="funding-types-grid">
            {fundingRoutes.map(({ name, stage, detail }) => (
              <div className="funding-guide-route" key={name}>
                <h3>{name}</h3>
                <p className="funding-stage">{stage}</p>
                <p>{detail}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="funding-programs" aria-labelledby="funding-categories">
          <header className="funding-programs-heading">
            <h2 id="funding-categories">Funding programs by sector</h2>
            <p>
              Published maximums describe what a program can offer. Award sizes, application windows
              and permitted expenses depend on the official notice or agreement.
            </p>
            <small className="funding-verified">
              Research updated{' '}
              <time dateTime={fundingSourcesReviewed}>
                {new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'UTC' }).format(
                  new Date(fundingSourcesReviewed),
                )}
              </time>
            </small>
          </header>
          <nav className="idea-library-filters funding-guide-tabs" aria-label="Funding categories">
            <Link
              className="button"
              to={fundingPath()}
              aria-current={selected ? undefined : 'page'}
            >
              All categories
            </Link>
            {fundingCategories.map(({ id, label }) => (
              <Link
                key={id}
                className="button"
                to={fundingPath(id)}
                aria-current={selected?.id === id ? 'page' : undefined}
              >
                {label}
              </Link>
            ))}
          </nav>
          <div className="funding-guide-categories">
            {categories.map(({ id, label }) => {
              const guide = fundingGuide[id]
              return (
                <section
                  className="idea-detail-panel funding-guide-category"
                  key={id}
                  aria-labelledby={`funding-${id}`}
                >
                  <header>
                    <h2 id={`funding-${id}`}>{label}</h2>
                    <Link aria-describedby={`funding-${id}`} to={`/ideas?group=${id}`}>
                      Browse ideas <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  </header>
                  <div className="funding-guide-grid funding-sector-advice">
                    <div>
                      <h3>What to do first</h3>
                      <p>{guide.firstMove}</p>
                    </div>
                    <div>
                      <h3>Evidence to bring</h3>
                      <p>{guide.evidence}</p>
                    </div>
                  </div>
                  <div className="funding-guide-grid">
                    {guide.routes.map((route) => (
                      <FundingProgram key={route.name} route={route} />
                    ))}
                  </div>
                </section>
              )
            })}
          </div>
        </section>
        <section
          className="idea-detail-panel funding-guide-preparation"
          aria-labelledby="funding-before"
        >
          <h2 id="funding-before">Before you apply</h2>
          <ol className="funding-checklist">
            {preparation.map(([title, detail]) => (
              <li key={title}>
                <strong>{title}</strong>
                <p>{detail}</p>
              </li>
            ))}
          </ol>
          <div className="funding-guide-grid funding-extra">
            <article className="funding-guide-route">
              <p className="project-idea-category">Published deadline passed</p>
              <h3>Startup India Seed Fund Scheme</h3>
              <p>
                The portal lists 31 May 2026 as the extended startup application deadline. The
                published terms offered up to ₹20 lakh in grants for proof of concept, prototypes or
                trials, and up to ₹50 lakh through debt or convertible instruments for market entry
                or scaling. Check the portal for a new notice before planning around this funding.
              </p>
              <a href="https://seedfund.startupindia.gov.in/">Read the official Seed Fund notice</a>
            </article>
            <article className="funding-guide-route">
              <p className="project-idea-category">Credit guarantee</p>
              <h3>Credit Guarantee Scheme for Startups</h3>
              <p>
                DPIIT-recognised startups can ask a registered lender about eligible credit backed
                by CGSS. The scheme can cover eligible debt of up to ₹20 crore per borrower. The
                lender appraises the business and seeks the guarantee, and the startup repays the
                loan.
              </p>
              <a href="https://www.startupindia.gov.in/content/sih/en/credit-guarantee-scheme-for-startups.html">
                Read the official CGSS terms
              </a>
            </article>
          </div>
          <div className="funding-next-links">
            <a href="https://www.startupindia.gov.in/content/sih/en/startupgov/startup_recognition_page.html">
              Check DPIIT recognition
            </a>
            <a href="https://nidhi.dst.gov.in/nidhitbi/">
              Find a DST technology business incubator
            </a>
            <a href="#funding-categories">Back to programs</a>
          </div>
        </section>
      </main>
    </SiteFrame>
  )
}

function FundingProgram({ route }) {
  const { name, kind, amount, intake, fit, terms, apply, prepare, url, references } = route
  return (
    <article className="funding-guide-route funding-program">
      <header>
        <p className="project-idea-category">{kind}</p>
        <h3>{name}</h3>
      </header>
      <dl>
        <div className="funding-program-amount">
          <dt>Published support</dt>
          <dd>{amount}</dd>
        </div>
        <div>
          <dt>Application window</dt>
          <dd>{intake}</dd>
        </div>
        <div>
          <dt>Who qualifies</dt>
          <dd>{fit}</dd>
        </div>
        <div>
          <dt>Terms to check</dt>
          <dd>{terms}</dd>
        </div>
        <div>
          <dt>How to apply</dt>
          <dd>{apply}</dd>
        </div>
        <div>
          <dt>What to prepare</dt>
          <dd>{prepare}</dd>
        </div>
      </dl>
      <footer className="funding-source-links">
        <a href={url} aria-label={`Official details for ${name}`}>
          Official details <ArrowUpRight size={14} aria-hidden="true" />
        </a>
        {references.map(({ label, url: referenceUrl }) => (
          <a href={referenceUrl} key={referenceUrl}>
            {label}
          </a>
        ))}
      </footer>
    </article>
  )
}
