import { useState } from 'react'
import { ArrowRight, ArrowUpRight, Brackets, ListChecks, Workflow } from 'lucide-react'
import { useReducedMotion } from 'motion/react'
import * as m from 'motion/react-m'
import { Link } from 'react-router-dom'

import { getSessionEmail } from '../api/client.js'
import { TenorBrand } from '../components/TenorBrand.jsx'
import HomepageMap from '../components/HomepageMap.jsx'
import { Button } from '../components/ui/Button.jsx'
import { openMapSignIn } from '../lib/accountMap.js'
import '../styles/welcome.css'

const workflow = [
  {
    icon: Brackets,
    title: 'Capture the requirement',
    text: 'Turn a brief into clear requirements with acceptance criteria your team can verify.',
  },
  {
    icon: ListChecks,
    title: 'Review and seal scope',
    text: 'Find gaps, resolve questions, and record the exact requirements that were approved.',
  },
  {
    icon: Workflow,
    title: 'Follow the change',
    text: 'Trace a proposed change to the architecture and tests that need to be reviewed.',
  },
]

export default function HomePage() {
  const [signedIn, setSignedIn] = useState(() => Boolean(getSessionEmail()))
  const reduceMotion = useReducedMotion()

  return (
    <div className="welcome studio">
      <header className="studio-nav studio-wrap">
        <TenorBrand />
        <nav aria-label="Main navigation">
          <a href="#workflow">How it works</a>
          <Button asChild variant="outline" size="small">
            <Link to={signedIn ? '/projects' : openMapSignIn}>
              {signedIn ? 'My projects' : 'Sign in'}
            </Link>
          </Button>
        </nav>
      </header>
      <main id="main-content" tabIndex={-1}>
        <section className="studio-hero studio-wrap" aria-labelledby="welcome-heading">
          <div className="studio-copy">
            <p className="studio-kicker">
              <span aria-hidden="true" /> Software requirements & change impact
            </p>
            <m.h1
              id="welcome-heading"
              initial={reduceMotion ? false : { y: 16 }}
              animate={{ y: 0 }}
              transition={{ duration: 0.55, ease: 'easeOut' }}
            >
              Know what <em>changes.</em>
            </m.h1>
            <p className="studio-lede">
              Write and review requirements, seal an agreed baseline, and see which components and
              tests a change affects.
            </p>
            <div className="studio-actions">
              <Button asChild>
                <Link to="/trial">
                  Try the workspace <ArrowUpRight size={18} aria-hidden="true" />
                </Link>
              </Button>
              <span>No account needed</span>
            </div>
          </div>
          <HomepageMap onAccountStatus={setSignedIn} />
        </section>
        <section
          className="studio-workflow studio-wrap"
          id="workflow"
          aria-labelledby="workflow-heading"
        >
          <div>
            <h2 id="workflow-heading">From brief to baseline.</h2>
            <p>Follow an actual change through the library lending sample project.</p>
            <Button asChild variant="outline">
              <Link to="/trial">
                Open the sample <ArrowRight size={17} aria-hidden="true" />
              </Link>
            </Button>
          </div>
          <div className="studio-workflow-list">
            {workflow.map(({ icon: Icon, title, text }) => (
              <article key={title}>
                <Icon size={22} aria-hidden="true" />
                <div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>
      <footer className="studio-footer studio-wrap">
        <TenorBrand />
        <Link to="/trial">
          Guest workspace <ArrowUpRight size={14} aria-hidden="true" />
        </Link>
      </footer>
    </div>
  )
}
