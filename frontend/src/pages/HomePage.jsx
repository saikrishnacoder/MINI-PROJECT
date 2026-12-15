import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'

import { getSessionEmail } from '../api/client.js'
import ChangeImpactDemo from '../components/ChangeImpactDemo.jsx'
import LandingArchitectureMap from '../components/LandingArchitectureMap.jsx'
import { TenorBrand } from '../components/TenorBrand.jsx'
import { Button } from '../components/ui/Button.jsx'
import { demoProjectPath } from '../lib/demoProject.js'
import { projectStartPath } from '../lib/projectStart.js'
import '../styles/welcome.css'
import '../styles/landing.css'

export default function HomePage() {
  const signedIn = Boolean(getSessionEmail())

  return (
    <div className="studio landing">
      <header className="studio-nav studio-wrap">
        <TenorBrand />
        <nav aria-label="Main navigation">
          <Link to={projectStartPath}>Write a brief</Link>
          <Link to={signedIn ? '/projects' : '/login'}>{signedIn ? 'My projects' : 'Sign in'}</Link>
        </nav>
      </header>
      <main className="studio-wrap" id="main-content" tabIndex={-1}>
        <div className="landing-hero">
          <div className="studio-copy">
            <p className="studio-kicker">
              <span aria-hidden="true" /> Requirements &amp; change impact
            </p>
            <h1>
              Know what <em>changes.</em>
            </h1>
            <p className="studio-lede">
              Trace proposed changes from approved requirements to the components and tests your
              team needs to review.
            </p>
            <div className="studio-actions">
              <Button asChild>
                <Link to={demoProjectPath}>
                  Try a sample project <ArrowUpRight size={18} aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>
          <LandingArchitectureMap />
        </div>
        <div className="landing-trace">
          <ChangeImpactDemo />
        </div>
      </main>
      <footer className="landing-footer studio-wrap">
        <Link to="/product">How Tenor works</Link>
        <Link to="/ideas">Startup ideas</Link>
        <Link to="/privacy">Privacy</Link>
      </footer>
    </div>
  )
}
