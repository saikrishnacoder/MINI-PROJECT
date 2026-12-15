import { useEffect, useState } from 'react'
import { ArrowRight, Moon, Sun } from 'lucide-react'
import { Link } from 'react-router-dom'

import { getSessionEmail } from '../api/client.js'
import { demoProjectPath } from '../lib/demoProject.js'
import { projectStartPath } from '../lib/projectStart.js'
import SampleMapExplorer from './SampleMapExplorer.jsx'
import { TenorBrand } from './TenorBrand.jsx'
import '../styles/product-experience.css'

const themeKey = 'tenor.product-theme'
const steps = [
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

export default function ProductExperience({ demo = false, accountSignedIn = false, children }) {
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
      <header className="product-experience-nav">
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
            <h1 id="experience-title">{demo ? 'Try a change.' : 'Know what changes.'}</h1>
            <p>
              Select a requirement and watch the impact reach the components and tests that depend
              on it.
            </p>
            <Link className="experience-action" to={demo ? projectStartPath : demoProjectPath}>
              {demo ? 'Start a project' : 'Try a sample project'}{' '}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
          <SampleMapExplorer light={light} />
        </section>
        <section className="experience-how" id="workflow" aria-labelledby="experience-how-title">
          <h2 id="experience-how-title">How it works</h2>
          <div>
            {steps.map(([title, copy]) => (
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
        <p>Tenor · Know what changes.</p>
        <nav aria-label="Footer">
          <Link to="/privacy">Privacy</Link>
          <Link to="/ideas">Startup ideas</Link>
          <a href="https://github.com/saikrishnacoder/MINI-PROJECT">GitHub</a>
          <button
            className="experience-theme"
            type="button"
            aria-label="Light theme"
            aria-pressed={light}
            onClick={toggleTheme}
          >
            {light ? <Moon size={17} aria-hidden="true" /> : <Sun size={17} aria-hidden="true" />}
          </button>
        </nav>
      </footer>
    </div>
  )
}
