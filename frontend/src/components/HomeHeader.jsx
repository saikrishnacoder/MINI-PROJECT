import { useState } from 'react'
import { Menu, X } from 'lucide-react'
import { Link } from 'react-router-dom'

import { getSessionEmail } from '../api/client.js'
import { projectStartPath } from '../lib/projectStart.js'
import MagneticLink from './MagneticLink.jsx'
import { TenorBrand } from './TenorBrand.jsx'
import ThemeSwitcher from './ThemeSwitcher.jsx'

const links = [
  { href: '#walkthrough', label: 'Product' },
  { href: '#use-cases', label: 'Solutions' },
  { href: '#resources', label: 'Resources' },
]

export default function HomeHeader() {
  const [open, setOpen] = useState(false)
  const email = getSessionEmail()
  return (
    <header className="home-header">
      <div className="home-header-inner">
        <TenorBrand className="home-brand" />
        <nav className="home-nav" aria-label="Primary">
          {links.map((link) => (
            <a key={link.href} href={link.href}>
              {link.label}
            </a>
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
            type="button"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls="home-mobile-menu"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
      {open ? (
        <nav className="home-mobile-menu" id="home-mobile-menu" aria-label="Mobile">
          {links.map((link) => (
            <a key={link.href} href={link.href} onClick={() => setOpen(false)}>
              {link.label}
            </a>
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
