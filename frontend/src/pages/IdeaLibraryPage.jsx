import { useState } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'

import ProjectIdeaCard from '../components/ProjectIdeaCard.jsx'
import { TenorBrand } from '../components/TenorBrand.jsx'
import { Button } from '../components/ui/Button.jsx'
import { projectStartPath } from '../lib/projectStart.js'
import { sampleWorkflows } from '../lib/sampleWorkflows.js'
import { startupIdeas } from '../lib/startupIdeas.js'
import '../styles/project-ideas.css'

export default function IdeaLibraryPage() {
  const [search, setSearch] = useState('')
  const query = search.trim().toLowerCase()
  const results = startupIdeas.filter(({ title, category, problem }) =>
    `${title} ${category} ${problem}`.toLowerCase().includes(query),
  )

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
            onChange={(event) => setSearch(event.target.value)}
          />
          <p role="status">
            {results.length
              ? `${results.length} of ${startupIdeas.length} ideas`
              : 'No ideas match your search.'}
          </p>
        </div>
        <div className="project-idea-grid">
          {results.map((idea) => (
            <ProjectIdeaCard
              idea={idea}
              key={idea.slug}
              template={sampleWorkflows.find(({ slug }) => slug === idea.slug)}
            />
          ))}
        </div>
      </main>
    </div>
  )
}
