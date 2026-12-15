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
        <div className="project-idea-grid">
          {startupIdeas.map((idea) => (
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
