import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'

import { TenorBrand } from '../components/TenorBrand.jsx'
import { Button } from '../components/ui/Button.jsx'
import { projectStartPath } from '../lib/projectStart.js'
import { startupIdeas } from '../lib/startupIdeas.js'
import NotFoundPage from './NotFoundPage.jsx'
import '../styles/project-ideas.css'

export default function IdeaDetailPage() {
  const { slug } = useParams()
  const idea = startupIdeas.find((item) => item.slug === slug)
  if (!idea) return <NotFoundPage />

  return (
    <div className="studio">
      <header className="studio-nav studio-wrap">
        <TenorBrand />
        <Button asChild variant="outline" size="small">
          <Link to="/ideas">
            <ArrowLeft size={15} aria-hidden="true" /> All ideas
          </Link>
        </Button>
      </header>
      <main className="studio-wrap idea-detail" id="main-content" tabIndex={-1}>
        <header className="idea-detail-heading">
          <p className="project-idea-category">{idea.category}</p>
          <h1>{idea.title}</h1>
          <p>{idea.problem}</p>
          <Button asChild>
            <Link to={`${projectStartPath}?idea=${idea.slug}`}>
              Open this template <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </Button>
        </header>
        <div className="idea-detail-grid">
          <section className="idea-detail-panel" aria-labelledby="idea-workflow">
            <h2 id="idea-workflow">First workflow</h2>
            <ol>
              {idea.workflow.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </section>
          <div className="idea-detail-panel">
            <section aria-labelledby="idea-audience">
              <h2 id="idea-audience">Who it serves</h2>
              <p>{idea.audience}</p>
            </section>
            <section aria-labelledby="idea-pilot">
              <h2 id="idea-pilot">First pilot</h2>
              <p>{idea.pilot}</p>
            </section>
            <section aria-labelledby="idea-measure">
              <h2 id="idea-measure">What to measure</h2>
              <p>{idea.measure}</p>
            </section>
          </div>
        </div>
      </main>
    </div>
  )
}
