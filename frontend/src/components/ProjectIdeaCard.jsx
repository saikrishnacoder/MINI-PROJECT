import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'

import { projectStartPath } from '../lib/projectStart.js'
import { ideaDraft } from '../lib/startupIdeas.js'

export default function ProjectIdeaCard({ idea }) {
  return (
    <article className="project-idea-card">
      {idea.category && <p className="project-idea-category">{idea.category}</p>}
      <h2>{idea.title}</h2>
      <p>{idea.problem}</p>
      {idea.basis && <p className="project-idea-basis">{idea.basis}</p>}
      <details>
        <summary>View workflow and first pilot</summary>
        <ol>
          {idea.workflow.map((step, index) => (
            <li key={index}>{step}</li>
          ))}
        </ol>
        <p>
          <strong>First pilot</strong> {idea.pilot}
        </p>
      </details>
      <div className="project-idea-actions">
        <Link
          className="button button--primary"
          aria-label={`Use idea: ${idea.title}`}
          to={
            idea.id ? `${projectStartPath}?idea=${encodeURIComponent(idea.id)}` : projectStartPath
          }
          state={idea.id ? undefined : { idea: ideaDraft(idea) }}
        >
          Use idea <ArrowRight size={15} aria-hidden="true" />
        </Link>
        {idea.source && (
          <a href={idea.source.url} target="_blank" rel="noreferrer">
            {idea.source.name} <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        )}
      </div>
    </article>
  )
}
