import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ArrowUp, ArrowUpRight, Menu } from 'lucide-react'
import { Link } from 'react-router-dom'

import { getSessionEmail } from '../api/client.js'
import { demoProjectPath } from '../lib/demoProject.js'
import { projectStartPath } from '../lib/projectStart.js'
import { waitlistRehearsal } from '../lib/sampleWorkflows.js'
import SampleMapExplorer from './SampleMapExplorer.jsx'
import { TenorBrand } from './TenorBrand.jsx'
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
  homeHero = undefined,
  roleSwitcher = undefined,
  demoFocus = undefined,
  children = undefined,
}) {
  const [signedIn, setSignedIn] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuButton = useRef(null)
  const tryChangeTarget = demo ? '#waitlist-rehearsal' : null
  useEffect(() => {
    setSignedIn(Boolean(getSessionEmail()))
  }, [])

  return (
    <div className="product-experience" data-home={Boolean(homeHero)}>
      <header
        className={
          roleSwitcher ? 'product-experience-nav view-role-header' : 'product-experience-nav'
        }
        id="top"
        tabIndex={-1}
      >
        <TenorBrand />
        <nav
          aria-label="Main navigation"
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setMenuOpen(false)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && menuOpen) {
              setMenuOpen(false)
              menuButton.current?.focus()
            }
          }}
        >
          <button
            type="button"
            className="experience-action experience-menu-toggle"
            ref={menuButton}
            aria-expanded={menuOpen}
            aria-controls="experience-menu"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <Menu size={17} aria-hidden="true" /> Menu
          </button>
          <div className="experience-nav-links" id="experience-menu" data-open={menuOpen}>
            {homeHero && (
              <Link className="home-product-link" to="/product" onClick={() => setMenuOpen(false)}>
                Product
              </Link>
            )}
            <Link to="#workflow" onClick={() => setMenuOpen(false)}>
              How it works
            </Link>
            <Link to="/ideas" onClick={() => setMenuOpen(false)}>
              Startup ideas
            </Link>
            <Link
              to={signedIn || accountSignedIn ? '/projects' : '/login'}
              onClick={() => setMenuOpen(false)}
            >
              {signedIn || accountSignedIn ? 'My projects' : 'Sign in'}
            </Link>
          </div>
          <Link className="experience-action" to={projectStartPath}>
            Start a project {homeHero && <ArrowUpRight size={16} aria-hidden="true" />}
          </Link>
          {roleSwitcher}
        </nav>
      </header>
      <main id="main-content" tabIndex={-1}>
        {homeHero ?? (
          <section className="experience-hero" aria-labelledby="experience-title">
            <div className="experience-intro">
              <h1 id="experience-title">{demo ? 'Try a change.' : heading}</h1>
              <p>
                {demo
                  ? (demoFocus?.description ??
                    `Shorten the waitlist hold from ${waitlistRehearsal.approvedMinutes} to ${waitlistRehearsal.proposedMinutes} minutes. Follow the ripple, then review and decide on the sample change.`)
                  : description}
              </p>
              {tryChangeTarget ? (
                <div className="experience-demo-actions">
                  <a className="experience-action" href={demoFocus?.target ?? tryChangeTarget}>
                    {demoFocus?.action ?? 'Try a change'}{' '}
                    <ArrowRight size={17} aria-hidden="true" />
                  </a>
                  {demoFocus && (
                    <a className="experience-map-link" href={tryChangeTarget}>
                      Try a change on the map
                    </a>
                  )}
                </div>
              ) : (
                <Link className="experience-action" to={demoProjectPath}>
                  Try a sample project <ArrowRight size={17} aria-hidden="true" />
                </Link>
              )}
            </div>
            <SampleMapExplorer rehearsal={rehearsal} preferListOnPhone={preferListOnPhone} />
          </section>
        )}
        {demo && children}
        {homeHero && (
          <section className="home-explorer" aria-label="Interactive impact map">
            <div className="trace-kicker">
              <span />
              Impact explorer
            </div>
            <h2>Follow the connections.</h2>
            <div className="experience-hero experience-preview-map">
              <SampleMapExplorer preferListOnPhone={preferListOnPhone} />
            </div>
          </section>
        )}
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
      <footer className="experience-footer">
        <div className="experience-footer-content">
          <div className="experience-footer-brand">
            <TenorBrand />
            <h2>From brief to baseline.</h2>
            <p>Trace requirement changes to the software components and tests they affect.</p>
          </div>
          <nav className="experience-footer-links" aria-label="Footer">
            <div>
              <p id="footer-explore">Explore</p>
              <ul aria-labelledby="footer-explore">
                <li>
                  <Link to="/product">Product overview</Link>
                </li>
                <li>
                  <Link to={demoProjectPath}>Interactive demo</Link>
                </li>
                <li>
                  <Link to="/ideas">Startup ideas</Link>
                </li>
                <li>
                  <Link to="/funding">Startup funding</Link>
                </li>
              </ul>
            </div>
            <div>
              <p id="footer-resources">Resources</p>
              <ul aria-labelledby="footer-resources">
                <li>
                  <Link to={projectStartPath}>Start a project</Link>
                </li>
                <li>
                  <Link to="/privacy">Privacy</Link>
                </li>
                <li>
                  <a href="https://github.com/saikrishnacoder/MINI-PROJECT">
                    GitHub <ArrowUpRight size={14} aria-hidden="true" />
                  </a>
                </li>
              </ul>
            </div>
          </nav>
        </div>
        <div className="experience-footer-bottom">
          <a href="#top">
            Back to top <ArrowUp size={16} aria-hidden="true" />
          </a>
        </div>
      </footer>
    </div>
  )
}
