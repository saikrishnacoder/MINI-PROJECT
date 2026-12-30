import { ArrowRight } from 'lucide-react'
import { Link, useInRouterContext, useLocation } from 'react-router-dom'

import { projectSection } from '../lib/projectSections.js'
import { pagePresentation, sectionPresentation } from '../lib/sectionPresentation.js'

/**
 * Page title, description, actions and an associated route when the page belongs to the workspace.
 *
 * @param {object} props
 * @param {string} props.title
 * @param {string} [props.description]
 * @param {import('react').ReactNode} [props.actions]
 * @param {boolean} [props.showRelated]
 * @returns {import('react').ReactElement}
 */
export default function PageHeader(props) {
  return useInRouterContext() ? <RoutedHeader {...props} /> : <Heading {...props} />
}

function RoutedHeader(props) {
  const { pathname } = useLocation()
  return <Heading {...props} pathname={pathname} />
}

function Heading({
  title,
  description = undefined,
  actions = undefined,
  pathname = '',
  showRelated = true,
}) {
  const path = pathname.replace(/\/+$/, '')
  const section = projectSection(path)
  const presentation = section ? sectionPresentation[section.slug] : pagePresentation[path]
  const [Icon, relation, destination, group] = presentation ?? []
  const context = section?.group ?? group
  const to =
    section && destination ? path.slice(0, path.lastIndexOf('/') + 1) + destination : destination

  return (
    <header className={presentation ? 'page-header section-heading' : 'page-header'}>
      <div className="page-header-copy">
        {Icon && (
          <div className="section-heading-context">
            <Icon size={17} aria-hidden="true" />
            {context !== title && context}
          </div>
        )}
        <h1>{title}</h1>
        {description && <p className="page-header-description">{description}</p>}
        {actions && <div className="page-header-actions">{actions}</div>}
      </div>
      {showRelated && to && (
        <Link className="section-heading-link detail-dark-panel" to={to}>
          <span>{relation}</span>
          <ArrowRight size={17} aria-hidden="true" />
        </Link>
      )}
    </header>
  )
}
