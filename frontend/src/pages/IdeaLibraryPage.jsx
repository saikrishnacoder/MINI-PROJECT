import {
  Accessibility,
  ArrowUpRight,
  Bookmark,
  ChevronDown,
  List,
  Menu,
  Search,
  SlidersHorizontal,
  X,
  ArrowRight,
  Building2,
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
import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { TenorBrand } from '../components/TenorBrand.jsx'
import { useSessionEmail } from '../hooks/useSession.js'
import { fundingCategories, fundingCategoryFor, fundingPath } from '../lib/fundingCategories.js'
import { projectStartPath } from '../lib/projectStart.js'
import { startupIdeas } from '../lib/startupIdeas.js'
import '../styles/idea-library.css'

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

const savedKey = 'tenor.savedIdeas.v1'
const featuredTopics = [
  'Agriculture',
  'Education',
  'Small business',
  'Health operations',
  'Accessibility',
]

function loadSaved() {
  try {
    const stored = JSON.parse(localStorage.getItem(savedKey) ?? '[]')
    if (!Array.isArray(stored)) return []
    return startupIdeas.filter(({ slug }) => stored.includes(slug)).map(({ slug }) => slug)
  } catch {
    return []
  }
}

function LibraryNavigation() {
  const email = useSessionEmail()
  const [open, setOpen] = useState(false)
  const menu = useRef(null)
  return (
    <header className="ideas-nav">
      <TenorBrand />
      <nav
        aria-label="Main navigation"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && open) {
            setOpen(false)
            menu.current?.focus()
          }
        }}
      >
        <button
          type="button"
          className="ideas-menu"
          ref={menu}
          aria-label="Menu"
          aria-expanded={open}
          aria-controls="ideas-links"
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
        <div id="ideas-links" data-open={open}>
          <Link to="/product">Product</Link>
          <Link to="/ideas" aria-current="page" onClick={() => setOpen(false)}>
            Startup ideas
          </Link>
          <Link to={fundingPath()}>Funding guide</Link>
          <Link to={email ? '/projects' : '/login'}>{email ? 'My projects' : 'Sign in'}</Link>
        </div>
        <Link className="ideas-start" to={projectStartPath}>
          Start a project <ArrowUpRight size={17} aria-hidden="true" />
        </Link>
      </nav>
    </header>
  )
}

function LibraryHero({ search, onSearch, input }) {
  useEffect(() => {
    function focusSearch(event) {
      if (
        event.key !== '/' ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.defaultPrevented ||
        event.target.closest?.('input, textarea, select, [contenteditable]')
      )
        return
      event.preventDefault()
      input.current?.focus()
    }
    window.addEventListener('keydown', focusSearch)
    return () => window.removeEventListener('keydown', focusSearch)
  }, [input])

  return (
    <header className="ideas-hero">
      <img src="/ideas-city.webp" width="1983" height="793" alt="" />
      <h1>
        Startup <em>ideas</em>
      </h1>
      <p>
        Explore {startupIdeas.length} real-world problems, open an existing idea template, or start
        with your own requirements.
      </p>
      <div className="ideas-search">
        <Search size={21} aria-hidden="true" />
        <input
          ref={input}
          type="search"
          aria-label="Search ideas"
          aria-keyshortcuts="/"
          placeholder="Search ideas, topics, or problems"
          value={search}
          onChange={(event) => onSearch(event.target.value)}
        />
        {search ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              onSearch('')
              input.current?.focus()
            }}
          >
            <X size={18} />
          </button>
        ) : (
          <kbd aria-hidden="true">/</kbd>
        )}
      </div>
    </header>
  )
}

function TopicFilters({ topics, active, onChange }) {
  const [expanded, setExpanded] = useState(false)
  const group = useRef(null)
  const previousTopics = useRef(new Set())
  useEffect(() => {
    if (!expanded) return
    const buttons = Array.from(group.current.querySelectorAll('button[aria-pressed]'))
    buttons.find((button) => !previousTopics.current.has(button))?.focus()
  }, [expanded])

  function toggleTopics() {
    if (!expanded) {
      // Some suggested topics are tucked into the disclosure on tablets.
      const buttons = group.current.querySelectorAll('button[aria-pressed]')
      previousTopics.current = new Set(Array.from(buttons).filter((button) => button.offsetWidth))
    }
    setExpanded(!expanded)
  }
  const shortList = topics === categories ? featuredTopics : topics
  const ordered = [...shortList, ...topics.filter((topic) => !shortList.includes(topic))]
  const collapsed =
    active && !shortList.includes(active) ? [active, ...shortList.slice(0, -1)] : shortList
  return (
    <div
      className="ideas-topics"
      ref={group}
      role="group"
      aria-label="Filter by category"
      data-collapsed={!expanded && topics === categories}
    >
      {['', ...(expanded ? ordered : collapsed)].map((topic) => {
        const Icon = categoryIcons[topic]
        return (
          <button
            key={topic}
            type="button"
            aria-pressed={topic === active}
            onClick={() => onChange(topic)}
          >
            {Icon && <Icon size={16} aria-hidden="true" />}
            {topic || 'All topics'}
          </button>
        )
      })}
      {topics.length > shortList.length && (
        <button type="button" aria-expanded={expanded} onClick={toggleTopics}>
          {expanded ? 'Fewer topics' : 'More topics'} <ChevronDown size={15} aria-hidden="true" />
        </button>
      )}
    </div>
  )
}

function IdeaCard({ idea, saved, toggleSaved, compare, focusLink }) {
  const Icon = categoryIcons[idea.category] ?? LayoutGrid
  return (
    <article
      className="ideas-card"
      data-group={fundingCategoryFor(idea.category)?.id}
      data-topic={idea.category}
    >
      <div className="ideas-category">
        <span>
          <Icon size={21} strokeWidth={1.8} aria-hidden="true" />
        </span>
        {idea.category}
      </div>
      <button
        className="ideas-bookmark"
        type="button"
        aria-label={`${saved ? 'Remove saved idea' : 'Save idea'}: ${idea.title}`}
        title={saved ? 'Remove from saved ideas' : 'Save idea on this device'}
        aria-pressed={saved}
        onClick={toggleSaved}
      >
        <Bookmark size={20} strokeWidth={1.75} fill={saved ? 'currentColor' : 'none'} />
      </button>
      <h2>{idea.title}</h2>
      <p>{idea.problem}</p>
      {compare && (
        <dl>
          <dt>Who it serves</dt>
          <dd>{idea.audience}</dd>
          <dt>First pilot</dt>
          <dd>{idea.pilot}</dd>
        </dl>
      )}
      <Link to={`/ideas/${idea.slug}`} aria-label={`View idea: ${idea.title}`} ref={focusLink}>
        View idea <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </article>
  )
}

export default function IdeaLibraryPage() {
  const [params, setParams] = useSearchParams()
  const [saved, setSaved] = useState(loadSaved)
  const [sessionOnly, setSessionOnly] = useState(false)
  const searchInput = useRef(null)
  const savedButton = useRef(null)
  useEffect(() => {
    function syncSaved(event) {
      if (!sessionOnly && (event.key === savedKey || event.key === null)) setSaved(loadSaved())
    }
    window.addEventListener('storage', syncSaved)
    return () => window.removeEventListener('storage', syncSaved)
  }, [sessionOnly])
  const showSaved = params.get('collection') === 'saved'
  const list = params.get('view') === 'list'
  const search = params.get('q') ?? ''
  const category = params.get('topic') ?? ''
  const count = Number(params.get('show'))
  const visibleCount =
    Number.isInteger(count) && count > pageSize ? Math.min(count, startupIdeas.length) : pageSize
  const focusIndex = useRef(-1)
  useEffect(() => {
    focusIndex.current = -1
  }, [visibleCount])

  function toggleSaved(slug, button) {
    if (showSaved) {
      const card = button.closest('article')
      const neighbor = card.nextElementSibling ?? card.previousElementSibling
      const target = neighbor?.querySelector('.ideas-bookmark') ?? savedButton.current
      target?.focus()
    }
    const current = sessionOnly ? saved : loadSaved()
    const next = saved.includes(slug)
      ? current.filter((item) => item !== slug)
      : [...new Set([...current, slug])]
    setSaved(next)
    try {
      localStorage.setItem(savedKey, JSON.stringify(next))
      setSessionOnly(false)
    } catch {
      setSessionOnly(true)
    }
  }

  function filter(key, value) {
    const next = new URLSearchParams(params)
    if (key === 'group') next.delete('topic')
    if (key !== 'show' && key !== 'view') next.delete('show')
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true, preventScrollReset: true })
  }
  function clearFilters() {
    const next = new URLSearchParams(params)
    for (const key of ['show', 'group', 'topic', 'q']) next.delete(key)
    setParams(next, { replace: true, preventScrollReset: true })
    searchInput.current?.focus()
  }

  const group = fundingCategories.find(({ id }) => id === params.get('group'))
  const groupCategories = group
    ? categories.filter((name) => fundingCategoryFor(name)?.id === group.id)
    : categories
  const activeCategory = groupCategories.includes(category) ? category : ''
  const query = search.trim().toLowerCase()
  const filtered = Boolean(search || group || activeCategory)
  const results = startupIdeas.filter(
    (idea) =>
      (!showSaved || saved.includes(idea.slug)) &&
      groupCategories.includes(idea.category) &&
      (!activeCategory || idea.category === activeCategory) &&
      `${idea.title} ${idea.category} ${idea.problem} ${idea.audience}`
        .toLowerCase()
        .includes(query),
  )
  const visibleIdeas = results.slice(0, visibleCount)
  const emptyCollection = showSaved && !saved.length

  return (
    <div className="ideas-page">
      <LibraryNavigation />
      <main id="main-content" tabIndex={-1}>
        <LibraryHero input={searchInput} search={search} onSearch={(value) => filter('q', value)} />
        <div className="ideas-toolbar">
          <div className="ideas-collections" role="group" aria-label="Collections">
            <button
              type="button"
              aria-pressed={!showSaved}
              onClick={() => filter('collection', '')}
            >
              All ideas <span>{startupIdeas.length}</span>
            </button>
            <button
              type="button"
              ref={savedButton}
              aria-pressed={showSaved}
              onClick={() => filter('collection', 'saved')}
            >
              <Bookmark size={16} aria-hidden="true" /> Saved <span>{saved.length}</span>
            </button>
          </div>
          <label className="ideas-group">
            <SlidersHorizontal size={16} aria-hidden="true" />
            <select
              aria-label="Project category"
              value={group?.id ?? ''}
              onChange={(event) => filter('group', event.target.value)}
            >
              <option value="">All categories</option>
              {fundingCategories.map(({ id, label }) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
            <ChevronDown size={15} aria-hidden="true" />
          </label>
          <div className="ideas-views" role="group" aria-label="Display">
            <button
              type="button"
              aria-pressed={!list}
              aria-label="Grid view"
              title="Grid view"
              onClick={() => filter('view', '')}
            >
              <LayoutGrid size={18} />
            </button>
            <button
              type="button"
              aria-pressed={list}
              aria-label="List view"
              title="List view"
              onClick={() => filter('view', 'list')}
            >
              <List size={19} />
            </button>
          </div>
        </div>
        <TopicFilters
          key={group?.id ?? ''}
          topics={groupCategories}
          active={activeCategory}
          onChange={(topic) => filter('topic', topic)}
        />
        {sessionOnly && (
          <p role="alert">Storage is unavailable. Saved ideas will only stay on this page.</p>
        )}
        <div className={filtered || showSaved ? 'ideas-status' : 'visually-hidden'}>
          <p role="status">
            {results.length
              ? `${visibleIdeas.length} of ${results.length} ideas`
              : emptyCollection
                ? 'No saved ideas yet'
                : 'No ideas match your search.'}
          </p>
          {filtered && (
            <button type="button" onClick={clearFilters}>
              Clear filters <X size={15} aria-hidden="true" />
            </button>
          )}
        </div>
        {emptyCollection && (
          <div className="ideas-empty">
            <Bookmark size={28} aria-hidden="true" />
            <p>Use the bookmark on an idea to save it on this device and compare pilots here.</p>
            <button type="button" onClick={() => filter('collection', '')}>
              Browse ideas <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        )}
        <div className="ideas-cards" data-view={list ? 'list' : 'grid'}>
          {visibleIdeas.map((idea, index) => (
            <IdeaCard
              key={idea.slug}
              idea={idea}
              saved={saved.includes(idea.slug)}
              toggleSaved={(event) => toggleSaved(idea.slug, event.currentTarget)}
              compare={showSaved}
              focusLink={index === focusIndex.current ? (node) => node?.focus() : null}
            />
          ))}
        </div>
        {visibleIdeas.length < results.length && (
          <button
            type="button"
            className="ideas-more"
            onClick={() => {
              focusIndex.current = visibleCount
              filter('show', String(visibleCount + pageSize))
            }}
          >
            Show more <ChevronDown size={17} aria-hidden="true" />
          </button>
        )}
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
