import { useContext, useRef, useState } from 'react'
import { Menu, X } from 'lucide-react'
import { Link, NavLink, useLocation } from 'react-router-dom'

import { useSessionEmail } from '../hooks/useSession.js'
import { projectStartPath } from '../lib/projectStart.js'
import { ThemeContext } from '../lib/themeContext.js'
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
const siteLinks = [
  { href: '/product', label: 'Product' },
  { href: '/demo', label: 'Demo' },
  { href: '/ideas', label: 'Ideas' },
  { href: '/funding', label: 'Funding' },
]

export default function HomeHeader({
  interior = false,
  accountSignedIn = false,
  headerControl = undefined,
}) {
  const [open, setOpen] = useState(false)
  const email = useSessionEmail()
  const { pathname } = useLocation()
  const theme = useContext(ThemeContext)
  const toggle = useRef(null)
  const navigation = interior ? siteLinks : links
  const NavigationLink = interior ? NavLink : Link
  const account = email || accountSignedIn
  const accountPath = account ? '/projects' : '/login'
  const accountLabel = account ? (interior ? 'My projects' : 'Projects') : 'Login'
  const startLabel = interior ? 'Start a project' : 'Start Free'
  return (
    <header
      className={headerControl ? 'home-header view-role-header' : 'home-header'}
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
          {navigation.map((link) => (
            <NavigationLink key={link.href} to={link.href}>
              {link.label}
            </NavigationLink>
          ))}
        </nav>
        <div className="home-header-actions">
          {headerControl}
          {theme && <ThemeSwitcher className="home-theme" />}
          <Link className="home-login" to={accountPath}>
            {accountLabel}
          </Link>
          {pathname !== projectStartPath && (
            <MagneticLink to={projectStartPath} className="experience-action home-header-cta">
              {startLabel}
            </MagneticLink>
          )}
          <button
            className="home-menu-toggle"
            ref={toggle}
            type="button"
            aria-label={open ? 'Close menu' : interior ? 'Menu' : 'Open menu'}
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
          {navigation.map((link) => (
            <NavigationLink key={link.href} to={link.href} onClick={() => setOpen(false)}>
              {link.label}
            </NavigationLink>
          ))}
          <Link to={accountPath} onClick={() => setOpen(false)}>
            {accountLabel}
          </Link>
          {pathname !== projectStartPath && (
            <Link to={projectStartPath} onClick={() => setOpen(false)}>
              {startLabel}
            </Link>
          )}
          {headerControl && theme && <ThemeSwitcher className="view-role-menu-theme" />}
        </nav>
      ) : null}
    </header>
  )
}
