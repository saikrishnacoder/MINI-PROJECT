import { useState } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'

import { TenorBrand } from '../components/TenorBrand.jsx'
import { Button } from '../components/ui/Button.jsx'
import { projectStartPath } from '../lib/projectStart.js'
import { startupIdeas } from '../lib/startupIdeas.js'
import '../styles/project-ideas.css'

const pageSize = 10
const categories = [...new Set(startupIdeas.map(({ category }) => category))].sort()

export default function IdeaLibraryPage() {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [visibleCount, setVisibleCount] = useState(pageSize)
  const query = search.trim().toLowerCase()
  const results = startupIdeas.filter(
    (idea) =>
      (!category || idea.category === category) &&
      `${idea.title} ${idea.category} ${idea.problem}`.toLowerCase().includes(query),
  )
  const visibleIdeas = results.slice(0, visibleCount)

  return (
    <div className="studio">
      <header className="studio-nav studio-wrap">
        <TenorBrand />
        <Button asChild variant="outline" size="small">
          <Link to="/">
            <ArrowLeft size={15} aria-hidden="true" /> Home
          </Link>
        </Button>
      </header>
      <main className="studio-wrap idea-library" id="main-content" tabIndex={-1}>
        <header className="idea-library-heading">
          <div>
            <h1>Startup ideas</h1>
            <p>Pick a workflow you could build and turn it into an editable project brief.</p>
          </div>
          <Button asChild variant="outline">
            <Link to={projectStartPath}>
              Bring your own brief <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </Button>
        </header>
        <div className="idea-library-search">
          <label htmlFor="idea-search">Search ideas</label>
          <input
            id="idea-search"
            className="field-control"
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setVisibleCount(pageSize)
            }}
          />
        </div>
        <div className="idea-library-filters" role="group" aria-label="Filter by category">
          {['', ...categories].map((value) => (
            <button
              key={value}
              type="button"
              className="button"
              aria-pressed={category === value}
              onClick={() => {
                setCategory(value)
                setVisibleCount(pageSize)
              }}
            >
              {value || 'All categories'}
            </button>
          ))}
        </div>
        <div className="idea-library-results">
          <p role="status">
            {results.length
              ? `${visibleIdeas.length} of ${results.length} ideas`
              : 'No ideas match your search.'}
          </p>
          <div className="project-idea-grid">
            {visibleIdeas.map((idea) => (
              <article className="project-idea-card idea-library-card" key={idea.slug}>
                <h2>{idea.title}</h2>
                <p>{idea.problem}</p>
                <Button asChild variant="outline" size="small">
                  <Link to={`/ideas/${idea.slug}`} aria-label={`View idea: ${idea.title}`}>
                    View idea <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </Button>
              </article>
            ))}
          </div>
          {visibleIdeas.length < results.length && (
            <Button variant="outline" onClick={() => setVisibleCount(visibleCount + pageSize)}>
              Show more
            </Button>
          )}
        </div>
        <details className="idea-library-index">
          <summary>All idea pages</summary>
          <ul>
            {startupIdeas.map(({ slug, title }) => (
              <li key={slug}>
                <Link to={`/ideas/${slug}`}>{title}</Link>
              </li>
            ))}
          </ul>
        </details>
      </main>
    </div>
  )
}
