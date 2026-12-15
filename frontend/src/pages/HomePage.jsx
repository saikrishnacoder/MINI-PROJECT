import { ArrowRight, ArrowUpRight, ClipboardList, Layers, LockKeyhole } from 'lucide-react'
import { Link } from 'react-router-dom'

import { getSessionEmail } from '../api/client.js'
import ChangeImpactDemo from '../components/ChangeImpactDemo.jsx'
import LandingArchitectureMap from '../components/LandingArchitectureMap.jsx'
import { TenorBrand } from '../components/TenorBrand.jsx'
import { Button } from '../components/ui/Button.jsx'
import { demoProject, demoProjectPath } from '../lib/demoProject.js'
import { projectStartPath } from '../lib/projectStart.js'
import '../styles/welcome.css'
import '../styles/landing.css'

const workflow = [
  {
    step: 'Write',
    title: 'Start with a brief.',
    description:
      'Describe who will use the project, what they need to do, and how you’ll know it works.',
    icon: ClipboardList,
    preview: 'Project brief',
    examples: ['Users · Customers on the waitlist', 'Goal · Fill canceled appointments'],
  },
  {
    step: 'Draft',
    title: 'Turn the idea into a workflow.',
    description: 'Draft a design with Gemini or write your requirements manually.',
    icon: Layers,
    preview: 'Draft workflow',
    examples: demoProject.requirements.map(({ title }) => title),
  },
  {
    step: 'Save',
    title: 'Keep track of approved scope.',
    description:
      'Save the project, then seal approved requirements into a baseline you can trace changes against.',
    icon: LockKeyhole,
    preview: demoProject.baseline.title,
    examples: [
      `${demoProject.baseline.id} · Sealed baseline`,
      `${demoProject.requirements.length} approved requirement versions`,
    ],
  },
]

export default function HomePage() {
  const signedIn = Boolean(getSessionEmail())

  return (
    <div className="studio landing">
      <header className="studio-nav studio-wrap">
        <TenorBrand />
        <nav aria-label="Main navigation">
          <Link to={signedIn ? '/projects' : '/login'}>{signedIn ? 'My projects' : 'Sign in'}</Link>
        </nav>
      </header>
      <main className="studio-wrap" id="main-content" tabIndex={-1}>
        <div className="landing-hero">
          <div className="studio-copy landing-copy">
            <h1>
              Know what <em>changes.</em>
            </h1>
            <p className="studio-lede">
              Trace changes from approved requirements to the components and tests they affect.
            </p>
            <div className="studio-actions">
              <Button asChild>
                <Link to={demoProjectPath}>
                  Try a sample project <ArrowUpRight size={18} aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link to={projectStartPath}>Write a brief</Link>
              </Button>
            </div>
          </div>
          <LandingArchitectureMap />
        </div>
        <div className="landing-workflow">
          {workflow.map(({ step, title, description, icon: Icon, preview, examples }) => (
            <section
              key={step}
              className="landing-workflow-step"
              aria-labelledby={`landing-step-${step}`}
            >
              <div>
                <p className="studio-kicker">{step}</p>
                <h2 id={`landing-step-${step}`}>{title}</h2>
                <p>{description}</p>
              </div>
              <div className="landing-workflow-preview">
                <h3>
                  <Icon size={19} aria-hidden="true" /> {preview}
                </h3>
                <ul>
                  {examples.map((example) => (
                    <li key={example}>{example}</li>
                  ))}
                </ul>
              </div>
            </section>
          ))}
        </div>
        <div className="landing-trace">
          <ChangeImpactDemo />
        </div>
        <div className="landing-final">
          <Link to={projectStartPath}>
            Start with your brief <ArrowRight size={16} aria-hidden="true" />
          </Link>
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
