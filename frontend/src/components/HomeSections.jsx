import { useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  Check,
  Compass,
  GitBranch,
  Layers,
  LockKeyhole,
  ShieldCheck,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import { projectStartPath } from '../lib/projectStart.js'
import AnimatedHeadline from './AnimatedHeadline.jsx'
import MagneticLink from './MagneticLink.jsx'
import Reveal from './Reveal.jsx'
import { TenorBrand } from './TenorBrand.jsx'

const comparison = [
  {
    label: 'Requirement changes',
    before: 'A rule is edited in a document and buried in a thread.',
    after: 'The old and new wording sit side by side in one place.',
  },
  {
    label: 'Finding the impact',
    before: 'Engineers search repositories and ask around for hidden links.',
    after: 'A dependency trace highlights the components and tests that move.',
  },
  {
    label: 'Deciding what to rerun',
    before: 'Test coverage is guessed after the work has already started.',
    after: 'Affected tests are named before anyone picks up the task.',
  },
]

const useCases = [
  {
    id: 'product',
    label: 'Product teams',
    Icon: Compass,
    title: 'Ship rule changes without surprise regressions.',
    text: 'When a policy, onboarding step, or business rule changes, Tenor shows which parts of the product carry that rule and which tests prove it still holds.',
    flow: ['Capture the requirement', 'Trace affected components', 'Review linked tests'],
  },
  {
    id: 'agencies',
    label: 'Agencies',
    Icon: Briefcase,
    title: 'Make every client handoff easier to defend.',
    text: 'Keep a clear record of what changed between approved baselines and walk clients through the impact without translating a codebase into slides.',
    flow: ['Agree the baseline', 'Compare proposed changes', 'Share the impact story'],
  },
  {
    id: 'platform',
    label: 'Platform teams',
    Icon: Layers,
    title: 'See how one shared service ripples outward.',
    text: 'Shared components create the longest blast radius. Map each requirement to the services and checks that depend on it before a routine change becomes an incident.',
    flow: ['Map the architecture', 'Follow directed links', 'Check every dependent test'],
  },
]

const integrations = [
  {
    name: 'GitHub',
    detail: 'Open repository issues or start a new issue on GitHub.',
    status: 'Available now',
  },
  {
    name: 'Jira',
    detail: 'Open the issue list for your Jira project.',
    status: 'Available now',
  },
  {
    name: 'Sample projects',
    detail: 'Explore a complete workflow graph before creating an account.',
    status: 'Available now',
  },
]

const faqs = [
  {
    question: 'What does Tenor do?',
    answer:
      'Tenor connects requirements to the components and tests they affect, so teams can understand the impact of a change before they build it.',
  },
  {
    question: 'Do I need to connect a repository to try it?',
    answer:
      'No. The walkthrough runs on Tenor’s sample projects, including the appointment waitlist workflow used across this page. You can explore the graph without connecting code or creating an account.',
  },
  {
    question: 'Is the live demo real or mocked?',
    answer:
      'It is a working slice of the product sample. The hold-time change, the three affected components, the two tests, and the dependency graph all come from the same sample project data used by the full demo.',
  },
  {
    question: 'Does Tenor write or deploy code?',
    answer:
      'No. Tenor focuses on requirements, architecture mapping, and test traceability. It helps your team decide what a change touches before implementation begins.',
  },
  {
    question: 'Are GitHub and Jira integrations available today?',
    answer:
      'Save your GitHub repository and Jira project in project settings. The links stay in this browser. You can open issues in each service, and changes stay in the service where you make them. Tenor does not sync issues automatically.',
  },
  {
    question: 'How is my data handled?',
    answer:
      'You can start in the sample project before creating an account. When you do sign up, your workspace data is handled under the privacy policy linked in the footer.',
  },
]

export function HomeComparison() {
  const [mode, setMode] = useState('after')
  return (
    <section className="home-compare home-section" id="compare" aria-labelledby="compare-title">
      <div className="home-section-head">
        <div className="home-kicker">
          <span />
          Before and after
        </div>
        <AnimatedHeadline
          as="h2"
          id="compare-title"
          text="From cross-team chase to one clear path."
          className="home-section-title"
        />
        <p className="home-section-lede">
          The difference is not more process. It is seeing the whole change before the work scatters
          across tabs, tickets, and meetings.
        </p>
      </div>
      <div className="compare-switch" role="group" aria-label="Compare the workflow">
        <button type="button" aria-pressed={mode === 'before'} onClick={() => setMode('before')}>
          Without Tenor
        </button>
        <button type="button" aria-pressed={mode === 'after'} onClick={() => setMode('after')}>
          With Tenor
        </button>
      </div>
      <Reveal className="compare-stage" data-mode={mode}>
        <article className="compare-side" data-side="before" data-active={mode === 'before'}>
          <div className="compare-head">
            <span className="compare-tag">Before</span>
            <h3>Without Tenor</h3>
            <p>Change starts as a sentence, then turns into a search party.</p>
          </div>
          <ul>
            {comparison.map((row) => (
              <li key={row.label}>
                <span>{row.label}</span>
                <p>{row.before}</p>
              </li>
            ))}
          </ul>
        </article>
        <div className="compare-divider" aria-hidden="true">
          <ArrowRight size={18} />
        </div>
        <article className="compare-side" data-side="after" data-active={mode === 'after'}>
          <div className="compare-head">
            <span className="compare-tag">After</span>
            <h3>With Tenor</h3>
            <p>One trace connects the change to what proves it is safe.</p>
          </div>
          <ul>
            {comparison.map((row) => (
              <li key={row.label}>
                <span>{row.label}</span>
                <p>{row.after}</p>
              </li>
            ))}
          </ul>
        </article>
      </Reveal>
    </section>
  )
}

export function HomeUseCases() {
  const [active, setActive] = useState(0)
  const tabs = useRef([])
  const current = useCases[active]
  const move = (event, index) => {
    let next = index
    if (event.key === 'ArrowRight') next = (index + 1) % useCases.length
    else if (event.key === 'ArrowLeft') next = (index + useCases.length - 1) % useCases.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = useCases.length - 1
    else return
    event.preventDefault()
    setActive(next)
    tabs.current[next]?.focus()
  }
  return (
    <section className="home-cases home-section" id="use-cases" aria-labelledby="cases-title">
      <div className="home-section-head">
        <div className="home-kicker">
          <span />
          Industry use cases
        </div>
        <AnimatedHeadline
          as="h2"
          id="cases-title"
          text="Built for teams who cannot afford blind spots."
          className="home-section-title"
        />
      </div>
      <div className="case-tabs" role="tablist" aria-label="Team use cases">
        {useCases.map(({ id, label, Icon }, index) => (
          <button
            key={id}
            ref={(button) => {
              tabs.current[index] = button
            }}
            id={`case-tab-${id}`}
            type="button"
            role="tab"
            aria-selected={active === index}
            aria-controls={`case-panel-${id}`}
            tabIndex={active === index ? 0 : -1}
            onClick={() => setActive(index)}
            onKeyDown={(event) => move(event, index)}
          >
            <Icon size={17} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
      <Reveal
        className="case-panel"
        key={current.id}
        id={`case-panel-${current.id}`}
        role="tabpanel"
        aria-labelledby={`case-tab-${current.id}`}
      >
        <div className="case-panel-copy">
          <h3>{current.title}</h3>
          <p>{current.text}</p>
          <Link className="case-panel-link" to="/demo">
            Open the sample project <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
        <ol className="case-flow">
          {current.flow.map((step, index) => (
            <li key={step}>
              <span>{String(index + 1).padStart(2, '0')}</span>
              {step}
            </li>
          ))}
        </ol>
      </Reveal>
    </section>
  )
}

export function HomeTrust() {
  return (
    <section className="home-trust home-section" id="resources" aria-labelledby="trust-title">
      <div className="home-section-head">
        <div className="home-kicker">
          <span />
          Integrations and security
        </div>
        <AnimatedHeadline
          as="h2"
          id="trust-title"
          text="Connected where it counts. Honest about what is next."
          className="home-section-title"
        />
      </div>
      <div className="trust-grid">
        <Reveal className="trust-card trust-integrations">
          <div className="trust-card-head">
            <span className="trust-icon">
              <GitBranch size={19} aria-hidden="true" />
            </span>
            <h3>Meet your team where work happens.</h3>
          </div>
          <p>
            Save issue links in this browser or explore a sample project without connecting any
            accounts.
          </p>
          <ul className="integration-list">
            {integrations.map((item) => (
              <li key={item.name}>
                <div>
                  <strong>{item.name}</strong>
                  <span>{item.detail}</span>
                </div>
                <small data-available={item.status === 'Available now'}>{item.status}</small>
              </li>
            ))}
          </ul>
        </Reveal>
        <Reveal className="trust-card trust-security" delay={0.06}>
          <div className="trust-card-head">
            <span className="trust-icon">
              <ShieldCheck size={19} aria-hidden="true" />
            </span>
            <h3>A low-risk way to start.</h3>
          </div>
          <p>
            You do not have to hand over a repository to see how Tenor thinks. Start with the
            sample, then decide what to connect.
          </p>
          <ul className="security-list">
            <li>
              <Check size={16} aria-hidden="true" />
              Explore complete sample projects before creating an account.
            </li>
            <li>
              <Check size={16} aria-hidden="true" />
              Review the sample change without touching production work.
            </li>
            <li>
              <LockKeyhole size={16} aria-hidden="true" />
              Read how information is handled in the <Link to="/privacy">privacy policy</Link>.
            </li>
          </ul>
        </Reveal>
      </div>
    </section>
  )
}

export function HomeFaq() {
  return (
    <section className="home-faq home-section" id="faq" aria-labelledby="faq-title">
      <div className="home-section-head">
        <div className="home-kicker">
          <span />
          Questions, answered
        </div>
        <AnimatedHeadline
          as="h2"
          id="faq-title"
          text="What you might want to know first."
          className="home-section-title"
        />
      </div>
      <div className="faq-list">
        {faqs.map((item) => (
          <details key={item.question}>
            <summary>
              <span>{item.question}</span>
              <span className="faq-plus" aria-hidden="true" />
            </summary>
            <p>{item.answer}</p>
          </details>
        ))}
      </div>
    </section>
  )
}

export function HomeFinalCta() {
  return (
    <section className="home-final-cta home-section" aria-labelledby="final-cta-title">
      <div className="final-cta-glow" aria-hidden="true" />
      <div className="home-kicker">
        <span />
        Start with the next change
      </div>
      <AnimatedHeadline
        as="h2"
        id="final-cta-title"
        text="Know what changes. Before you build."
        className="final-cta-title"
      />
      <p>
        Open the live sample, trace one requirement, and see the components and tests it touches.
      </p>
      <div className="final-cta-actions">
        <MagneticLink to={projectStartPath} className="experience-action trace-action-primary">
          Start Free <ArrowRight size={18} aria-hidden="true" />
        </MagneticLink>
        <MagneticLink to="/demo" className="experience-action trace-action-secondary">
          Explore Live Demo
        </MagneticLink>
      </div>
    </section>
  )
}

export function HomeFooter() {
  return (
    <footer className="home-footer">
      <div className="home-footer-inner">
        <div className="home-footer-brand">
          <TenorBrand />
          <p>Requirements, components, and tests in one trace.</p>
        </div>
        <nav className="home-footer-links" aria-label="Footer">
          <Link to="#walkthrough">Product</Link>
          <Link to="#use-cases">Solutions</Link>
          <Link to="#resources">Resources</Link>
          <Link to="/login">Login</Link>
          <Link to="/privacy">Privacy</Link>
          <a href="https://github.com/saikrishnacoder/MINI-PROJECT">
            GitHub <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        </nav>
      </div>
      <div className="home-footer-base">
        <span>© {new Date().getFullYear()} Tenor</span>
        <span>Know what changes. Before you build.</span>
      </div>
    </footer>
  )
}

export default function HomeLowerSections() {
  return (
    <>
      <HomeComparison />
      <HomeUseCases />
      <HomeTrust />
      <HomeFaq />
      <HomeFinalCta />
    </>
  )
}
