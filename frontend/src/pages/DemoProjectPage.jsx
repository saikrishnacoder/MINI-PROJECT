import { ArrowRight, Box, FileText, FlaskConical, GitPullRequest, LockKeyhole } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'

import StatusLabel from '../components/StatusLabel.jsx'
import ProductExperience from '../components/ProductExperience.jsx'
import { demoProject } from '../lib/demoProject.js'
import { sampleProjectPath } from '../lib/projectStart.js'
import { phoneWidthQuery, useMedia } from '../lib/useMedia.js'
import '../styles/demo-project.css'

const { title, requirements, baseline, change } = demoProject
const changedRequirement = requirements.find(({ id }) => id === change.requirementId)
const referenceSections = new Set([
  '#requirements',
  '#baseline',
  ...requirements.map(({ id }) => `#${id}`),
])

export default function DemoProjectPage() {
  const { hash } = useLocation()
  const phone = useMedia(phoneWidthQuery)

  return (
    <ProductExperience demo preferListOnPhone>
      <section
        className="demo-project studio-wrap demo-project-main"
        aria-labelledby="example-report-title"
      >
        <header className="demo-project-intro">
          <p>Sample project</p>
          <h2 id="example-report-title">{title}</h2>
          <p>See what the team approved, then trace a proposed change to a component and a test.</p>
        </header>
        <nav className="demo-project-nav" aria-label="Sample project sections">
          <a href="#requirements">
            <FileText size={16} aria-hidden="true" /> Requirements
          </a>
          <a href="#baseline">
            <LockKeyhole size={16} aria-hidden="true" /> Baseline
          </a>
          <a href="#impact">
            <GitPullRequest size={16} aria-hidden="true" /> Change impact
          </a>
        </nav>
        <div className="demo-project-grid">
          <details className="demo-project-reference" open={!phone || referenceSections.has(hash)}>
            <summary>Sample requirements and baseline</summary>
            <div className="demo-project-reference-grid">
              <section
                className="demo-project-card"
                id="requirements"
                tabIndex={-1}
                aria-labelledby="demo-requirements"
              >
                <header>
                  <h2 id="demo-requirements">Requirements</h2>
                  <StatusLabel variant="approved">Approved</StatusLabel>
                </header>
                <ul className="demo-project-records">
                  {requirements.map(({ id, version, title, statement }) => (
                    <li key={id} id={id} tabIndex={-1}>
                      <p className="demo-project-id">
                        {id} · v{version}
                      </p>
                      <h3>{title}</h3>
                      <p>{statement}</p>
                    </li>
                  ))}
                </ul>
              </section>
              <section
                className="demo-project-card"
                id="baseline"
                tabIndex={-1}
                aria-labelledby="demo-baseline"
              >
                <header>
                  <h2 id="demo-baseline">Baseline</h2>
                  <StatusLabel variant="approved">Sealed</StatusLabel>
                </header>
                <div className="demo-project-baseline">
                  <p className="demo-project-id">{baseline.id}</p>
                  <h3>{baseline.title}</h3>
                  <p>These exact requirement versions make up the approved release scope.</p>
                  <ul className="demo-project-included" aria-label="Included requirement versions">
                    {requirements.map(({ id, version, title }) => (
                      <li key={id}>
                        <a href={`#${id}`}>{title}</a>
                        <span className="demo-project-id">
                          {id} · v{version}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            </div>
          </details>
          <section
            className="demo-project-card"
            id="impact"
            tabIndex={-1}
            aria-labelledby="demo-impact"
          >
            <header>
              <h2 id="demo-impact">Change impact</h2>
              <StatusLabel variant="suspect">Needs review</StatusLabel>
            </header>
            <div className="demo-project-impact-body">
              <p className="demo-project-id">
                {change.id} · Proposed against <a href="#baseline">{baseline.id}</a>
              </p>
              <h3>{change.title}</h3>
              <dl className="demo-project-comparison">
                <div>
                  <dt>
                    Approved{' '}
                    <a href={`#${changedRequirement.id}`}>
                      {changedRequirement.id} v{changedRequirement.version}
                    </a>
                  </dt>
                  <dd>{changedRequirement.statement}</dd>
                </div>
                <div>
                  <dt>Proposed wording</dt>
                  <dd>{change.proposed}</dd>
                </div>
              </dl>
              <h3>What needs review</h3>
              <ul className="demo-project-affected">
                <li>
                  <Box size={18} aria-hidden="true" />
                  <div>
                    <p className="demo-project-id">Component</p>
                    <h4>{change.component.title}</h4>
                    <p>{change.component.review}</p>
                  </div>
                </li>
                <li>
                  <FlaskConical size={18} aria-hidden="true" />
                  <div>
                    <p className="demo-project-id">Planned test</p>
                    <h4>{change.test.title}</h4>
                    <p>{change.test.review}</p>
                  </div>
                </li>
              </ul>
            </div>
          </section>
        </div>
        <footer className="demo-project-footer">
          <Link to={sampleProjectPath}>
            Try the waitlist workflow <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </footer>
      </section>
    </ProductExperience>
  )
}
