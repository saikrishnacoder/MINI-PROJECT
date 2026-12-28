import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'

import SiteFrame from '../components/SiteFrame.jsx'
import { Button } from '../components/ui/Button.jsx'
import { fundingCategories, fundingPath } from '../lib/fundingCategories.js'
import { fundingGuide } from '../lib/fundingGuide.js'
import '../styles/project-ideas.css'

const preparation = [
  [
    'Set a milestone',
    'Name the result the money will buy. Include the budget, timeline, and evidence you will collect.',
  ],
  [
    'Match the money to the work',
    'A paid pilot buys a deliverable. A grant funds approved work. A loan must be repaid. Equity investment gives the investor an ownership stake.',
  ],
  [
    'Prepare the application',
    'Gather your pilot results, partner letters, and itemized costs. Check the official call for documents, eligibility, deadlines, and how funds are released.',
  ],
]

export default function FundingPage() {
  const [params] = useSearchParams()
  const selected = fundingCategories.find(({ id }) => id === params.get('category'))
  const categories = selected ? [selected] : fundingCategories

  return (
    <SiteFrame className="studio">
      <main
        className="studio-wrap idea-detail funding-guide"
        data-chooser={!selected}
        id="main-content"
        tabIndex={-1}
      >
        <div className="tenor-feature">
          <header className="idea-detail-heading">
            <p className="project-idea-category">India funding guide</p>
            <h1>Find funding for your startup</h1>
            <p>
              Pick a project category to see who might pay for the first pilot, what evidence to
              bring, and where to check eligibility.
            </p>
            <Button asChild>
              <a href="#funding-categories">
                Explore funding routes <ArrowRight size={16} aria-hidden="true" />
              </a>
            </Button>
          </header>
          <section className="tenor-feature-panel" aria-labelledby="funding-pilot-title">
            <h2 id="funding-pilot-title">Prepare your first pilot</h2>
            <ol>
              {preparation.map(([title]) => (
                <li key={title}>{title}</li>
              ))}
            </ol>
            <a href="#funding-before">Read the application checklist</a>
          </section>
        </div>
        <nav
          className="idea-library-filters funding-guide-tabs"
          id="funding-categories"
          aria-label="Funding categories"
        >
          <Link
            className="button funding-all-categories"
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
                <div className="funding-guide-grid">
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
                  {guide.routes.map(({ name, kind, fit, apply, url, verified }) => (
                    <article className="funding-guide-route" key={name}>
                      <p className="project-idea-category">{kind}</p>
                      <h3>{name}</h3>
                      <dl>
                        <div>
                          <dt>Who it fits</dt>
                          <dd>{fit}</dd>
                        </div>
                        <div>
                          <dt>How to start</dt>
                          <dd>{apply}</dd>
                        </div>
                      </dl>
                      <a href={url} aria-label={`Official details for ${name}`}>
                        Official details <ArrowUpRight size={14} aria-hidden="true" />
                      </a>
                      <VerifiedDate date={verified} />
                    </article>
                  ))}
                </div>
              </section>
            )
          })}
        </div>
        <section
          className="idea-detail-panel funding-guide-preparation"
          aria-labelledby="funding-before"
        >
          <a href="#funding-categories">Back to categories</a>
          <h2 id="funding-before">Before you apply</h2>
          <ol>
            {preparation.map(([title, detail]) => (
              <li key={title}>
                <strong>{title}</strong>
                <p>{detail}</p>
              </li>
            ))}
          </ol>
          <p>
            The Startup India Seed Fund Scheme portal lists 31 May 2026 as the last date for startup
            applications. Check the portal for any new round.
          </p>
          <ul>
            <li>
              <a href="https://seedfund.startupindia.gov.in/">
                Startup India Seed Fund Scheme portal
              </a>
              <VerifiedDate date="2026-12-16" />
            </li>
            <li>
              <a href="https://nidhi.dst.gov.in/nidhitbi/">
                Directory of DST technology business incubators
              </a>
              <VerifiedDate date="2026-12-16" />
            </li>
          </ul>
        </section>
      </main>
    </SiteFrame>
  )
}

function VerifiedDate({ date }) {
  return (
    <small className="funding-verified">
      Last verified{' '}
      <time dateTime={date}>
        {new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'UTC' }).format(
          new Date(date),
        )}
      </time>
    </small>
  )
}
