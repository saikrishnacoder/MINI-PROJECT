import { useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Lightbulb } from 'lucide-react'
import { Link } from 'react-router-dom'

import { buildRecommendations } from '../lib/recommendations.js'

export default function RecommendationsPanel({ project }) {
  const queryClient = useQueryClient()
  /** @type {any[] | undefined} */
  const requirements = queryClient.getQueryData(['requirements', project.id])
  /** @type {any[] | undefined} */
  const clarifications = queryClient.getQueryData(['clarifications', project.id, null])
  const items = buildRecommendations(project, { requirements, clarifications })

  if (items.length === 0) return null

  return (
    <section className="panel stack recommendations" aria-labelledby="recommendations-title">
      <div className="recommendations-head">
        <h2 id="recommendations-title">
          <Lightbulb size={18} aria-hidden="true" />
          Recommendations
        </h2>
        <p className="note">Based on this project&apos;s workflow stage and saved data.</p>
      </div>
      <ul className="recommendation-list">
        {items.map((item) => (
          <li key={item.id} className="recommendation-item">
            <div className="recommendation-copy">
              <h3>{item.title}</h3>
              <p>{item.detail}</p>
            </div>
            <Link className="button button--quiet recommendation-action" to={item.to}>
              {item.action}
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
