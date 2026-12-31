import { ArrowRight, FolderOpen, Fingerprint, MailCheck, ShieldCheck, Users } from 'lucide-react'
import { Link } from 'react-router-dom'

import SiteFrame from './SiteFrame.jsx'

const previews = {
  login: {
    title: 'Pick up where you left off.',
    steps: [
      [FolderOpen, 'Reopen saved projects and their review history'],
      [ShieldCheck, 'Review active sign-ins in your account settings'],
    ],
    path: '/demo',
    link: 'Explore the demo',
  },
  register: {
    title: 'Get your first project ready.',
    steps: [
      [MailCheck, 'Verify your email to open the workspace'],
      [FolderOpen, 'Create a project from a brief or an idea template'],
      [Users, 'Invite teammates when the scope is ready to review'],
    ],
    path: '/ideas',
    link: 'Browse the idea library',
  },
  join: {
    title: 'Join with the invited account.',
    steps: [
      [Fingerprint, 'Match the email on the invitation'],
      [Users, 'Ask the project owner for a new link if yours has expired'],
    ],
    path: '/privacy#accounts',
    link: 'How access works',
  },
}

export default function AuthLayout({ children, variant = 'login' }) {
  const { title, steps, path, link } = previews[variant]

  return (
    <SiteFrame className="auth-experience">
      <main className="auth-shell" id="main-content" tabIndex={-1}>
        <div className="auth-inner">{children}</div>
        <aside className="auth-preview" aria-labelledby="auth-preview-title" data-variant={variant}>
          {variant !== 'join' && (
            <img src="/trace-poster.webp" alt="" width="800" height="640" loading="lazy" />
          )}
          <div className="auth-preview-copy">
            <h2 id="auth-preview-title">{title}</h2>
            <ul className="auth-preview-steps" role="list">
              {steps.map(([Icon, detail]) => (
                <li key={detail}>
                  <Icon size={17} aria-hidden="true" />
                  {detail}
                </li>
              ))}
            </ul>
            <Link to={path}>
              {link} <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </aside>
      </main>
    </SiteFrame>
  )
}
