import { useState } from 'react'
import {
  ArrowRight,
  Box,
  FileText,
  FlaskConical,
  GitPullRequest,
  LockKeyhole,
  Network,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import HomepageMap from '../components/HomepageMap.jsx'
import SampleMapExplorer from '../components/SampleMapExplorer.jsx'
import SiteFrame from '../components/SiteFrame.jsx'
import { Button } from '../components/ui/Button.jsx'
import { demoProject, demoProjectPath, proposedDemoPath } from '../lib/demoProject.js'
import { projectStartPath } from '../lib/projectStart.js'
import '../styles/product-experience.css'
import '../styles/product-overview.css'
import '../styles/welcome.css'

const { requirements, baseline, change, changedRequirement, components, tests } = demoProject

const workflow = [
  {
    id: 'requirements',
    label: 'Requirements',
    title: 'Define reviewable requirements',
    detail:
      'Start with a brief. Draft requirements with Gemini or write them yourself. Add acceptance criteria so the team can agree on what success means.',
    Icon: FileText,
  },
  {
    id: 'baseline',
    label: 'Baseline',
    title: 'Record the approved scope',
    detail:
      'Seal the exact requirement versions your team approved. Use that baseline to see how a later proposal changes the original agreement.',
    Icon: LockKeyhole,
  },
  {
    id: 'review',
    label: 'Change review',
    title: 'See what needs review',
    detail:
      'Follow the changed requirement to the components and tests it affects. Review the proposal and record a decision before starting the next baseline.',
    Icon: GitPullRequest,
  },
]

function ProductPreview() {
  const [selected, setSelected] = useState('requirements')
  return (
    <section className="product-preview" aria-labelledby="product-preview-title">
      <div className="product-preview-heading">
        <p>Waitlist example</p>
        <h2 id="product-preview-title">Inside a Tenor project</h2>
      </div>
      <div className="product-preview-choices" role="group" aria-label="Preview an artifact">
        {workflow.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={selected === id}
            onClick={() => setSelected(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="product-preview-content" aria-live="polite" aria-atomic="true">
        {selected === 'requirements' && (
          <>
            <h3>Approved requirements</h3>
            <ul className="product-preview-records" role="list">
              {requirements.map(({ key, title, version }) => (
                <li key={key}>
                  <span>{title}</span>
                  <small>
                    {key} · v{version}
                  </small>
                </li>
              ))}
            </ul>
          </>
        )}
        {selected === 'baseline' && (
          <>
            <h3>
              {baseline.id} · {baseline.title}
            </h3>
            <p>Each requirement below keeps its approved version when a new change is proposed.</p>
            <ul className="product-preview-versions" role="list">
              {requirements.map(({ key, version }) => (
                <li key={key}>
                  {key} · v{version}
                </li>
              ))}
            </ul>
          </>
        )}
        {selected === 'review' && (
          <>
            <h3>
              {change.id} · {change.title}
            </h3>
            <p>
              {changedRequirement.key} v{changedRequirement.version} is the approved requirement
              under review.
            </p>
            <div className="product-preview-review">
              <span>
                <Box size={16} aria-hidden="true" /> {components.length} components to review
              </span>
              <span>
                <FlaskConical size={16} aria-hidden="true" /> {tests.length} tests to rerun
              </span>
            </div>
          </>
        )}
      </div>
      <Link to={selected === 'review' ? proposedDemoPath + '#impact' : demoProjectPath}>
        Open the interactive demo <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </section>
  )
}

export default function ProductPage() {
  const [signedIn, setSignedIn] = useState(false)
  const [explorerOpened, setExplorerOpened] = useState(false)
  return (
    <SiteFrame className="product-experience product-overview" accountSignedIn={signedIn}>
      <main className="product-main" id="main-content" tabIndex={-1}>
        <section className="product-hero" aria-labelledby="product-title">
          <header className="product-intro">
            <h1 id="product-title">Keep scope clear as work changes.</h1>
            <p>
              Capture requirements, record approved scope, and see which components and tests need
              review when a requirement changes.
            </p>
            <div className="product-actions">
              <Button asChild>
                <Link to={projectStartPath}>
                  Write a project brief <ArrowRight size={17} aria-hidden="true" />
                </Link>
              </Button>
              <a className="product-text-link" href="#workflow">
                See how it works
              </a>
            </div>
          </header>
          <ProductPreview />
        </section>

        <section
          className="product-workflow"
          id="workflow"
          aria-labelledby="product-workflow-title"
        >
          <header className="product-section-heading">
            <h2 id="product-workflow-title">From brief to reviewed change</h2>
          </header>
          <ol role="list">
            {workflow.map(({ id, title, detail, Icon }) => (
              <li key={id}>
                <span>
                  <Icon size={23} aria-hidden="true" />
                </span>
                <h3>{title}</h3>
                <p>{detail}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="product-architecture" aria-labelledby="product-architecture-title">
          <header className="product-section-heading">
            <h2 id="product-architecture-title">Connect the work to the system</h2>
            <p>
              Trace a sample requirement through its dependencies, or edit the architecture map
              saved to your account.
            </p>
          </header>
          <details
            className="product-explorer"
            onToggle={(event) => {
              if (event.currentTarget.open) setExplorerOpened(true)
            }}
          >
            <summary>
              <Network size={20} aria-hidden="true" />
              Explore a sample dependency map
            </summary>
            {explorerOpened && (
              <div className="experience-map-layout">
                <SampleMapExplorer headingLevel={3} preferListOnPhone />
              </div>
            )}
          </details>
          <div className="experience-account">
            <HomepageMap onAccountStatus={setSignedIn} />
          </div>
        </section>
      </main>
    </SiteFrame>
  )
}
