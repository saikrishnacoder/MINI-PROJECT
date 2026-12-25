import { useRef, useState } from 'react'
import { Menu, X } from 'lucide-react'
import { Link } from 'react-router-dom'

import { useSessionEmail } from '../hooks/useSession.js'
import { projectStartPath } from '../lib/projectStart.js'
import MagneticLink from './MagneticLink.jsx'
import { TenorBrand } from './TenorBrand.jsx'
import ThemeSwitcher from './ThemeSwitcher.jsx'

const links = [
  { href: '#walkthrough', label: 'Product' },
  { href: '#use-cases', label: 'Solutions' },
  { href: '/ideas', label: 'Ideas' },
  { href: '/funding', label: 'Funding' },
  { href: '#resources', label: 'Resources' },
]

export default function HomeHeader() {
  const [open, setOpen] = useState(false)
  const email = useSessionEmail()
  const toggle = useRef(null)
  return (
    <header
      className="home-header"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          setOpen(false)
          toggle.current?.focus()
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
    >
      <div className="home-header-inner">
        <TenorBrand className="home-brand" />
        <nav className="home-nav" aria-label="Primary">
          {links.map((link) => (
            <Link key={link.href} to={link.href}>
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="home-header-actions">
          <ThemeSwitcher className="home-theme" />
          <Link className="home-login" to={email ? '/projects' : '/login'}>
            {email ? 'Projects' : 'Login'}
          </Link>
          <MagneticLink to={projectStartPath} className="experience-action home-header-cta">
            Start Free
          </MagneticLink>
          <button
            className="home-menu-toggle"
            ref={toggle}
            type="button"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls={open ? 'home-mobile-menu' : undefined}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
      {open ? (
        <nav className="home-mobile-menu" id="home-mobile-menu" aria-label="Mobile">
          {links.map((link) => (
            <Link key={link.href} to={link.href} onClick={() => setOpen(false)}>
              {link.label}
            </Link>
          ))}
          <Link to={email ? '/projects' : '/login'} onClick={() => setOpen(false)}>
            {email ? 'Projects' : 'Login'}
          </Link>
          <Link to={projectStartPath} onClick={() => setOpen(false)}>
            Start Free
          </Link>
        </nav>
      ) : null}
    </header>
  )
}
