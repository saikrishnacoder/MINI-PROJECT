import { useId } from 'react'
import { ArrowRight, ArrowUpRight, Blocks, Cloud, Landmark } from 'lucide-react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'

import SiteFrame from '../components/SiteFrame.jsx'
import { Button } from '../components/ui/Button.jsx'
import { fundingCategories, fundingPath } from '../lib/fundingCategories.js'
import {
  fundingGuide,
  fundingResearchLinks,
  fundingRoutes,
  fundingSourcesReviewed,
  fundingTypes,
} from '../lib/fundingGuide.js'
import '../styles/project-ideas.css'
import '../styles/funding-guide.css'

const milestones = [
  {
    id: 'grants',
    Icon: Blocks,
    title: 'Build a prototype',
    link: 'Find grants',
  },
  {
    id: 'credits',
    Icon: Cloud,
    title: 'Run a software pilot',
    link: 'Compare cloud credits',
  },
  {
    id: 'debt',
    Icon: Landmark,
    title: 'Finance delivery',
    link: 'Find loans and subsidies',
  },
]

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
    'Confirm eligible expenses, your contribution, IP terms, reporting, disbursement and repayment or equity terms before signing.',
  ],
]

export default function FundingPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { hash } = useLocation()
  const sector = fundingCategories.find(({ id }) => id === params.get('category'))
  const type = fundingTypes.find(({ id }) => id === params.get('type'))
  const categories = (sector ? [sector] : fundingCategories)
    .map((category) => {
      const guide = fundingGuide[category.id]
      const routes = guide.routes.filter((route) => !type || route.types.includes(type.id))
      return { ...category, guide, routes }
    })
    .filter(({ routes }) => routes.length > 0)
  const count = categories.reduce((total, { routes }) => total + routes.length, 0)

  return (
    <SiteFrame className="studio">
      <main className="studio-wrap idea-detail funding-guide" id="main-content" tabIndex={-1}>
        <div className="tenor-feature funding-intro">
          <header className="idea-detail-heading">
            <p className="project-idea-category">India funding guide</p>
            <h1>Find funding for your startup</h1>
            <p>
              Compare funding by sector and purpose. See which programs fit your next milestone,
              what they offer, and where to apply.
            </p>
            <div className="funding-intro-actions">
              <Button asChild>
                <a href="#funding-categories">
                  Explore funding programs <ArrowRight size={16} aria-hidden="true" />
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
            <h2 id="funding-pilot-title">Fund your next milestone</h2>
            <ul className="funding-milestones">
              {milestones.map(({ id, Icon, title, link }) => (
                <li key={id}>
                  <Link to={fundingPath('', id) + '#funding-categories'}>
                    <span className="funding-milestone-icon">
                      <Icon size={20} strokeWidth={1.65} aria-hidden="true" />
                    </span>
                    <span>
                      <strong>{title}</strong>
                      <span>{link}</span>
                    </span>
                    <ArrowRight className="funding-link-arrow" size={18} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <section className="funding-programs" aria-labelledby="funding-categories">
          <header className="funding-programs-heading">
            <h2 id="funding-categories">Funding programs by sector</h2>
            <p>Check the official notice for award amounts, deadlines and eligible expenses.</p>
            <small className="funding-verified">
              Research updated{' '}
              <time dateTime={fundingSourcesReviewed}>
                {new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'UTC' }).format(
                  new Date(fundingSourcesReviewed),
                )}
              </time>
            </small>
          </header>
          <div className="funding-filters">
            <nav
              className="idea-library-filters funding-guide-tabs"
              aria-label="Funding categories"
            >
              <Link
                className="button"
                to={fundingPath('', type?.id) + hash}
                aria-current={sector ? undefined : 'page'}
                preventScrollReset
              >
                All categories
              </Link>
              {fundingCategories.map(({ id, label }) => (
                <Link
                  key={id}
                  className="button"
                  to={fundingPath(id, type?.id) + hash}
                  aria-current={sector?.id === id ? 'page' : undefined}
                  preventScrollReset
                >
                  {label}
                </Link>
              ))}
            </nav>
            <div className="funding-type-control">
              <label htmlFor="funding-support-type">Funding type</label>
              <select
                id="funding-support-type"
                className="field-control"
                value={type?.id ?? ''}
                onChange={(event) => {
                  navigate(fundingPath(sector?.id, event.target.value) + hash, {
                    preventScrollReset: true,
                  })
                }}
              >
                <option value="">All funding types</option>
                {fundingTypes.map(({ id, label }) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
              <p role="status">
                {count} {count === 1 ? 'program' : 'programs'}
              </p>
            </div>
          </div>
          {count === 0 && (
            <div className="funding-empty">
              <h3>No programs match these filters</h3>
              <Link to={fundingPath(sector?.id) + hash}>Show all funding types</Link>
            </div>
          )}
          <div className="funding-guide-categories">
            {categories.map(({ id, label, guide, routes }) => (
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
                  {routes.map((route) => (
                    <FundingProgram key={route.name} route={route} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        </section>

        <section className="funding-resource-section" aria-labelledby="funding-resources">
          <header className="funding-programs-heading">
            <h2 id="funding-resources">Official resources for your search</h2>
            <p>
              Find new calls, check recognition, or contact an incubator. External links open in a
              new tab.
            </p>
          </header>
          <div className="funding-resource-grid">
            {fundingResearchLinks.map((source) => (
              <FundingSource key={source.url} {...source} />
            ))}
          </div>
        </section>

        <section className="funding-types" aria-labelledby="funding-types">
          <h2 id="funding-types">How the money works</h2>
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
                The portal lists 31 May 2026 as the extended application deadline. The published
                terms offered up to ₹20 lakh in grants for proof of concept, prototypes or trials,
                and up to ₹50 lakh through debt or convertible instruments for market entry or
                scaling. Check for a new notice before planning around this funding.
              </p>
              <FundingSource
                label="Read the Seed Fund notice"
                detail="Check the published deadline and any new application round."
                url="https://seedfund.startupindia.gov.in/"
              />
            </article>
            <article className="funding-guide-route">
              <p className="project-idea-category">Credit guarantee</p>
              <h3>Credit Guarantee Scheme for Startups</h3>
              <p>
                DPIIT-recognised startups can ask a registered lender about eligible credit backed
                by CGSS. Eligible debt can be up to ₹20 crore per borrower. The lender appraises the
                business and seeks the guarantee, and the startup repays the loan.
              </p>
              <FundingSource
                label="Read the official CGSS terms"
                detail="Find eligibility, guarantee limits and the lender-led process."
                url="https://www.startupindia.gov.in/content/sih/en/credit-guarantee-scheme-for-startups.html"
              />
            </article>
          </div>
          <a className="funding-checklist-link" href="#funding-categories">
            Back to programs
          </a>
        </section>
      </main>
    </SiteFrame>
  )
}

function FundingProgram({ route }) {
  const { name, kind, amount, intake, fit, terms, apply, prepare, url, sourceNote, references } =
    route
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
          <dt>Application route</dt>
          <dd>{intake}</dd>
        </div>
        <div>
          <dt>Who qualifies</dt>
          <dd>{fit}</dd>
        </div>
      </dl>
      <details className="funding-application">
        <summary>Terms and application checklist</summary>
        <dl>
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
      </details>
      <footer className="funding-source-links">
        <FundingSource label="Official details" detail={sourceNote} url={url} program={name} />
        {references.map((source) => (
          <FundingSource key={source.url} {...source} />
        ))}
      </footer>
    </article>
  )
}

function FundingSource({ label, url, detail, program = '', publisher = '' }) {
  const description = useId()
  const host = new URL(url).hostname.replace(/^www\./, '')
  return (
    <div className="funding-source">
      <span className="funding-source-publisher">{publisher || host}</span>
      <a
        className="funding-source-title"
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={program ? label + ' for ' + program : undefined}
        aria-describedby={description}
      >
        {label}
        <ArrowUpRight className="funding-link-arrow" size={18} aria-hidden="true" />
      </a>
      <p className="funding-source-detail" id={description}>
        {detail} <span className="visually-hidden">Opens in a new tab.</span>
      </p>
    </div>
  )
}
