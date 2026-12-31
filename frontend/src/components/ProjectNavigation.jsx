import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Menu, X, Check } from 'lucide-react'
import { Link, NavLink, useLocation } from 'react-router-dom'

import { projectSection, visibleSections } from '../lib/projectSections.js'
import { sectionPresentation } from '../lib/sectionPresentation.js'
import NavigationDialog from './NavigationDialog.jsx'
import { TenorBrand } from './TenorBrand.jsx'

function SectionLinks({ projectId, role, onNavigate = undefined }) {
  const sections = visibleSections(role)
  const groups = [...new Set(sections.map((section) => section.group))]
  const nav = useRef(null)
  const { pathname } = useLocation()

  useEffect(() => {
    const list = nav.current
    const active = list.querySelector('[aria-current="page"]')
    if (!active || list.scrollHeight <= list.clientHeight) return
    const bounds = list.getBoundingClientRect()
    const item = active.getBoundingClientRect()
    if (item.top < bounds.top || item.bottom > bounds.bottom) {
      list.scrollTop += item.top - bounds.top - (bounds.height - item.height) / 2
    }
  }, [pathname, role])

  return (
    <nav aria-label="Project sections" ref={nav} className="section-navigation">
      {groups.map((group) => (
        <div className="nav-group" key={group} role="group" aria-label={group}>
          <p className="nav-label" aria-hidden="true">
            {group}
          </p>
          {sections
            .filter((section) => section.group === group)
            .map(({ slug, label }) => {
              const [Icon] = sectionPresentation[slug]
              return (
                <NavLink
                  key={slug}
                  className="nav-link"
                  to={`/projects/${projectId}/${slug}`}
                  onClick={onNavigate}
                >
                  {({ isActive }) => (
                    <>
                      <Icon aria-hidden="true" size={16} />
                      <span>{label}</span>
                      {isActive && <Check size={15} aria-hidden="true" />}
                    </>
                  )}
                </NavLink>
              )
            })}
        </div>
      ))}
    </nav>
  )
}

export default function ProjectNavigation({ projectId, role }) {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const current = projectSection(pathname)?.label ?? 'Sections'
  useEffect(() => {
    if (!open) return
    const desktop = window.matchMedia('(min-width: 861px)')
    function closeOnDesktop() {
      if (desktop.matches) setOpen(false)
    }
    desktop.addEventListener('change', closeOnDesktop)
    return () => desktop.removeEventListener('change', closeOnDesktop)
  }, [open])

  return (
    <aside className="sidebar" aria-label="Project navigation">
      <TenorBrand className="sidebar-brand" to="/projects" label="Tenor projects" />
      <button
        type="button"
        className="button section-trigger"
        aria-label={`Project sections, ${current}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Menu size={17} aria-hidden="true" />
        {current}
      </button>
      <Link to="/projects" className="project-list-link">
        <ArrowLeft size={15} aria-hidden="true" />
        All projects
      </Link>
      <SectionLinks projectId={projectId} role={role} />
      {open && (
        <NavigationDialog
          label="Project sections"
          className="sections-dialog"
          onClose={() => setOpen(false)}
        >
          <div className="sections-head">
            <h2>Project sections</h2>
            <button
              className="button button--quiet"
              type="button"
              aria-label="Close project sections"
              onClick={() => setOpen(false)}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <Link to="/projects" className="project-list-link" onClick={() => setOpen(false)}>
            <ArrowLeft size={15} aria-hidden="true" />
            All projects
          </Link>
          <SectionLinks projectId={projectId} role={role} onNavigate={() => setOpen(false)} />
        </NavigationDialog>
      )}
    </aside>
  )
}
