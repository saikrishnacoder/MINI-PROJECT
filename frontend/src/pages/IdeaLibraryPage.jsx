import {
  Accessibility,
  ArrowLeft,
  ArrowRight,
  Building2,
  CircleCheck,
  ClipboardCheck,
  Code2,
  Droplets,
  GraduationCap,
  HandHeart,
  HeartPulse,
  Landmark,
  LayoutGrid,
  Leaf,
  Map,
  Package,
  PawPrint,
  Recycle,
  Sprout,
  Store,
  Truck,
  Users,
  Utensils,
  Wind,
  Zap,
} from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'

import { TenorBrand } from '../components/TenorBrand.jsx'
import { Button } from '../components/ui/Button.jsx'
import { fundingCategories, fundingCategoryFor, fundingPath } from '../lib/fundingCategories.js'
import { projectStartPath } from '../lib/projectStart.js'
import { startupIdeas } from '../lib/startupIdeas.js'
import '../styles/project-ideas.css'

const pageSize = 10
const categories = [...new Set(startupIdeas.map(({ category }) => category))].sort()
const categoryIcons = {
  Accessibility,
  Agriculture: Sprout,
  'Animal welfare': PawPrint,
  'Circular economy': Recycle,
  'Civic operations': Landmark,
  'Civic tools': Landmark,
  'Community logistics': Package,
  'Community services': HandHeart,
  'Developer tools': Code2,
  Education: GraduationCap,
  'Energy operations': Zap,
  'Environmental monitoring': Wind,
  Facilities: Building2,
  'Food operations': Utensils,
  'Health operations': HeartPulse,
  'Real estate tools': Building2,
  'Small business': Store,
  Sustainability: Leaf,
  'Team productivity': Users,
  'Transport operations': Truck,
  'Transport planning': Map,
  'Urban logistics': Truck,
  'Waste management': Recycle,
  'Water conservation': Droplets,
  'Workforce training': ClipboardCheck,
  'Workplace learning': GraduationCap,
}

const foodRescueSteps = [
  { label: 'Store posts surplus', Icon: Store },
  { label: 'Volunteer claims it', Icon: HandHeart },
  { label: 'Pickup confirmed', Icon: CircleCheck },
]

function FoodRescueFeature() {
  return (
    <section className="idea-feature" aria-labelledby="idea-feature-title">
      <div className="idea-feature-intro">
        <p className="idea-feature-label">Featured workflow</p>
        <h2 id="idea-feature-title">Food Rescue</h2>
        <p>Get surplus food from local stores to volunteers who can collect it.</p>
      </div>
      <ol className="idea-feature-steps" aria-label="Food Rescue workflow" role="list">
        {foodRescueSteps.map(({ label, Icon }, index) => (
          <li key={label}>
            <span className="idea-feature-icon">
              <Icon size={21} aria-hidden="true" />
            </span>
            <span>{label}</span>
            {index < foodRescueSteps.length - 1 && (
              <ArrowRight className="idea-feature-arrow" size={14} aria-hidden="true" />
            )}
          </li>
        ))}
      </ol>
      <Button asChild size="small" className="idea-feature-action">
        <Link to="/ideas/food-rescue" aria-label="Explore this idea: Food Rescue">
          Explore this idea <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </Button>
    </section>
  )
}

export default function IdeaLibraryPage() {
  const [params, setParams] = useSearchParams()
  const search = params.get('q') ?? ''
  const category = params.get('topic') ?? ''
  const count = Number(params.get('show'))
  const visibleCount =
    Number.isInteger(count) && count > pageSize ? Math.min(count, startupIdeas.length) : pageSize

  function filter(key, value) {
    const next = new URLSearchParams(params)
    if (key === 'group') next.delete('topic')
    if (key !== 'show') next.delete('show')
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true, preventScrollReset: true })
  }
  const group = fundingCategories.find(({ id }) => id === params.get('group'))
  const groupCategories = group
    ? categories.filter((name) => fundingCategoryFor(name)?.id === group.id)
    : categories
  const activeCategory = groupCategories.includes(category) ? category : ''
  const query = search.trim().toLowerCase()
  const results = startupIdeas.filter(
    (idea) =>
      groupCategories.includes(idea.category) &&
      (!activeCategory || idea.category === activeCategory) &&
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
          <div className="idea-library-actions">
            <Button asChild variant="outline">
              <Link to={fundingPath()}>
                Funding guide <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to={projectStartPath}>Bring your own brief</Link>
            </Button>
          </div>
        </header>
        <FoodRescueFeature />
        <div className="idea-library-controls">
          <div className="idea-library-search">
            <label htmlFor="idea-search">Search ideas</label>
            <input
              id="idea-search"
              className="field-control"
              type="search"
              value={search}
              onChange={(event) => {
                filter('q', event.target.value)
              }}
            />
          </div>
          <div className="idea-library-search">
            <label htmlFor="idea-group">Project category</label>
            <select
              id="idea-group"
              className="field-control"
              value={group?.id ?? ''}
              onChange={(event) => {
                filter('group', event.target.value)
              }}
            >
              <option value="">All projects</option>
              {fundingCategories.map(({ id, label }) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="idea-library-filters" role="group" aria-label="Filter by category">
          {['', ...groupCategories].map((value) => {
            const Icon = categoryIcons[value] ?? LayoutGrid
            return (
              <button
                key={value}
                type="button"
                className="button"
                aria-pressed={activeCategory === value}
                onClick={() => {
                  filter('topic', value)
                }}
              >
                <Icon size={16} aria-hidden="true" />
                {value || 'All categories'}
              </button>
            )
          })}
        </div>
        <div className="idea-library-results">
          {(search || group || activeCategory) && (
            <Button
              variant="outline"
              size="small"
              onClick={() => setParams({}, { replace: true, preventScrollReset: true })}
            >
              Clear filters
            </Button>
          )}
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
            <Button
              variant="outline"
              onClick={() => filter('show', String(visibleCount + pageSize))}
            >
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
