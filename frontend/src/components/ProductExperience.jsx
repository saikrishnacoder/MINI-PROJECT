import { useEffect, useState } from 'react'
import { ArrowRight, ArrowUp, ArrowUpRight, Moon, Sun } from 'lucide-react'
import { Link } from 'react-router-dom'

import { getSessionEmail } from '../api/client.js'
import { demoProjectPath } from '../lib/demoProject.js'
import { projectStartPath } from '../lib/projectStart.js'
import SampleMapExplorer from './SampleMapExplorer.jsx'
import { TenorBrand } from './TenorBrand.jsx'
import '../styles/product-experience.css'

const themeKey = 'tenor.product-theme'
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
  accountSignedIn = false,
  heading = 'Know what changes.',
  description = 'Select a requirement and watch the impact reach the components and tests that depend on it.',
  guide = { heading: 'How it works', steps: defaultSteps },
  children,
}) {
  const [light, setLight] = useState(false)
  const [signedIn, setSignedIn] = useState(false)
  useEffect(() => {
    setSignedIn(Boolean(getSessionEmail()))
    try {
      setLight(localStorage.getItem(themeKey) === 'light')
    } catch {
      /* Use the initial theme. */
    }
  }, [])

  function toggleTheme() {
    setLight(!light)
    try {
      localStorage.setItem(themeKey, light ? 'dark' : 'light')
    } catch {
      /* Apply for this visit. */
    }
  }

  return (
    <div className="product-experience" data-theme={light ? 'light' : 'dark'}>
      <header className="product-experience-nav" id="top" tabIndex={-1}>
        <TenorBrand />
        <nav aria-label="Main navigation">
          <a href="#workflow">How it works</a>
          <Link to="/ideas">Startup ideas</Link>
          <Link to={signedIn || accountSignedIn ? '/projects' : '/login'}>
            {signedIn || accountSignedIn ? 'My projects' : 'Sign in'}
          </Link>
          <button
            className="experience-theme"
            type="button"
            aria-label="Light theme"
            aria-pressed={light}
            onClick={toggleTheme}
          >
            {light ? <Moon size={18} aria-hidden="true" /> : <Sun size={18} aria-hidden="true" />}
          </button>
          <Link className="experience-action" to={projectStartPath}>
            Start a project
          </Link>
        </nav>
      </header>
      <main id="main-content" tabIndex={-1}>
        <section className="experience-hero" aria-labelledby="experience-title">
          <div className="experience-intro">
            <h1 id="experience-title">{demo ? 'Try a change.' : heading}</h1>
            <p>
              {demo
                ? 'Shorten the waitlist hold from 30 to 15 minutes. Follow the ripple, then open a test to see what needs review.'
                : description}
            </p>
            <Link className="experience-action" to={demo ? projectStartPath : demoProjectPath}>
              {demo ? 'Start a project' : 'Try a sample project'}{' '}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
          <SampleMapExplorer light={light} rehearsal={demo} />
        </section>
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
            Start a project <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </section>
        {children}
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
          <button
            className="experience-footer-theme"
            type="button"
            aria-label="Light theme"
            aria-pressed={light}
            onClick={toggleTheme}
          >
            {light ? <Moon size={17} aria-hidden="true" /> : <Sun size={17} aria-hidden="true" />}
            Theme
          </button>
          <a href="#top">
            Back to top <ArrowUp size={16} aria-hidden="true" />
          </a>
        </div>
      </footer>
    </div>
  )
}
