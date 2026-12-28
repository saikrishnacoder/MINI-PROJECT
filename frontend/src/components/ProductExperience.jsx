import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'

import { demoProjectPath } from '../lib/demoProject.js'
import { projectStartPath } from '../lib/projectStart.js'
import { waitlistRehearsal } from '../lib/sampleWorkflows.js'
import SampleMapExplorer from './SampleMapExplorer.jsx'
import SiteFrame from './SiteFrame.jsx'
import '../styles/product-experience.css'

const defaultSteps = [
  [
    'Write the brief',
    'Describe who will use the project, what they need to do, and how you’ll know it works.',
  ],
  [
    'Review the requirements',
    'Draft a design with Gemini or write requirements yourself. Review them with your team.',
  ],
  [
    'Seal the baseline',
    'Record the approved requirements. When something changes, see which components and tests need attention.',
  ],
]

export default function ProductExperience({
  demo = false,
  rehearsal = undefined,
  accountSignedIn = false,
  preferListOnPhone = false,
  heading = 'Know what changes.',
  description = 'Select a requirement and watch the impact reach the components and tests that depend on it.',
  guide = { heading: 'How it works', steps: defaultSteps },
  children = undefined,
}) {
  const tryChangeTarget = demo ? '#waitlist-rehearsal' : null

  return (
    <SiteFrame className="product-experience" accountSignedIn={accountSignedIn}>
      <main id="main-content" tabIndex={-1}>
        <section className="experience-hero" aria-labelledby="experience-title">
          <div className="experience-intro">
            <h1 id="experience-title">{demo ? 'Try a change.' : heading}</h1>
            <p>
              {demo
                ? `Shorten the waitlist hold from ${waitlistRehearsal.approvedMinutes} to ${waitlistRehearsal.proposedMinutes} minutes. Follow the ripple, then review and decide on the sample change.`
                : description}
            </p>
            {tryChangeTarget ? (
              <a className="experience-action" href={tryChangeTarget}>
                Try a change <ArrowRight size={17} aria-hidden="true" />
              </a>
            ) : (
              <Link className="experience-action" to={demoProjectPath}>
                Try a sample project <ArrowRight size={17} aria-hidden="true" />
              </Link>
            )}
          </div>
          <SampleMapExplorer rehearsal={rehearsal} preferListOnPhone={preferListOnPhone} />
        </section>
        {demo && children}
        <section className="experience-how" id="workflow" aria-labelledby="experience-how-title">
          <h2 id="experience-how-title">{guide.heading}</h2>
          <div>
            {guide.steps.map(([title, copy]) => (
              <article key={title}>
                <h3>{title}</h3>
                <p>{copy}</p>
              </article>
            ))}
          </div>
          <Link className="experience-action" to={projectStartPath}>
            Write your own brief <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </section>
        {!demo && children}
      </main>
    </SiteFrame>
  )
}
