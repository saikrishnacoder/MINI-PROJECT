import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'

import { projectStartPath } from '../lib/projectStart.js'
import { ideaDraft } from '../lib/startupIdeas.js'

export default function ProjectIdeaCard({ idea, template }) {
  const action = idea.slug ? 'Open this template' : 'Use idea'

  return (
    <article className="project-idea-card">
      {template ? (
        <ul className="project-template-tags" aria-label="Template tags">
          {idea.category && <li>{idea.category}</li>}
          <li>{template.nodes.filter(({ kind }) => kind === 'requirement').length} requirements</li>
        </ul>
      ) : (
        idea.category && <p className="project-idea-category">{idea.category}</p>
      )}
      <h2>{idea.title}</h2>
      <p>{idea.problem}</p>
      {template && (
        <div className="project-template-preview" aria-label="Sample trace">
          {['requirement', 'component', 'test'].map((kind) => (
            <span key={kind} data-kind={kind}>
              {template.nodes.find((node) => node.kind === kind)?.title}
            </span>
          ))}
        </div>
      )}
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
        {idea.source && (
          <a
            className="project-idea-reference"
            href={idea.source.url}
            target="_blank"
            rel="noreferrer"
          >
            {idea.source.name} <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        )}
      </details>
      <div className="project-idea-actions">
        <Link
          className="button button--primary"
          aria-label={`${action}: ${idea.title}`}
          to={idea.slug ? `/start?idea=${encodeURIComponent(idea.slug)}` : projectStartPath}
          state={idea.slug ? undefined : { idea: ideaDraft(idea) }}
        >
          {action} <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>
    </article>
  )
}
