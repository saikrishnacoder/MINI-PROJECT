import PageHeader from '../components/PageHeader.jsx'

/**
 * Placeholder page for a project section that is not built yet.
 *
 * @param {object} props
 * @param {{title: string, description: string}} props.section
 * @returns {import('react').ReactElement}
 */
export default function ProjectSectionPage({ section }) {
  return (
    <div className="section-stack">
      <PageHeader title={section.title} description={section.description} />
      <div className="panel">
        <p className="note">Nothing recorded in this section yet.</p>
      </div>
    </div>
  )
}
