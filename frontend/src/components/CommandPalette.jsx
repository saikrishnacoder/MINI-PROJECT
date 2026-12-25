import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  FolderKanban,
  Home,
  Layers,
  Lightbulb,
  Monitor,
  Moon,
  Search,
  Sparkles,
  Sun,
  X,
} from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'

import { api } from '../api/client.js'
import NavigationDialog from './NavigationDialog.jsx'
import { visibleSections } from '../lib/projectSections.js'
import { useTheme } from '../lib/useTheme.js'

const THEME_COMMANDS = [
  { id: 'dark', label: 'Use dark theme', keywords: 'appearance dark night', Icon: Moon },
  { id: 'light', label: 'Use light theme', keywords: 'appearance light day', Icon: Sun },
  { id: 'system', label: 'Match system theme', keywords: 'appearance system auto', Icon: Monitor },
]

export default function CommandPalette({ onOpenCopilot, projectRole }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const navigate = useNavigate()
  const { projectId } = useParams()
  const { preference, setPreference } = useTheme()
  const keyboardMove = useRef(false)

  const projectsQuery = useQuery({
    queryKey: ['projects', 'palette'],
    queryFn: ({ signal }) => api.get('/projects/page', { signal }),
    enabled: open,
  })

  useEffect(() => {
    function onKeyDown(event) {
      if (
        event.defaultPrevented ||
        event.repeat ||
        (!open && document.querySelector('dialog[open]'))
      )
        return
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen((value) => !value)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  useEffect(() => {
    if (!open) {
      setQuery('')
      setActiveIndex(0)
    }
  }, [open])

  const { groups, flat } = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    const matches = (item) =>
      !normalizedQuery ||
      `${item.label} ${item.detail ?? ''} ${item.keywords ?? ''}`
        .toLowerCase()
        .includes(normalizedQuery)

    const sections = projectId
      ? visibleSections(projectRole).map((section) => ({
          id: `section-${section.slug}`,
          label: `Go to ${section.label}`,
          detail: section.description,
          keywords: `${section.slug} ${section.title}`,
          Icon: Layers,
          run: () => navigate(`/projects/${projectId}/${section.slug}`),
        }))
      : []

    const navigation = [
      {
        id: 'nav-home',
        label: 'Go to home',
        detail: 'Public homepage',
        keywords: 'home landing start',
        Icon: Home,
        run: () => navigate('/'),
      },
      {
        id: 'nav-projects',
        label: 'Go to all projects',
        detail: 'Your workspace projects',
        keywords: 'projects workspace dashboard',
        Icon: FolderKanban,
        run: () => navigate('/projects'),
      },
      {
        id: 'nav-account',
        label: 'Account and privacy',
        detail: 'Manage sign-in, security and data',
        keywords: 'password sessions settings',
        Icon: Layers,
        run: () => navigate('/account'),
      },
      {
        id: 'nav-ideas',
        label: 'Browse project ideas',
        detail: 'Idea library and saved briefs',
        keywords: 'ideas library templates',
        Icon: Lightbulb,
        run: () => navigate('/ideas'),
      },
    ]

    /** @type {Array<{ id: string, label: string, detail: string, keywords: string, Icon: import('lucide-react').LucideIcon, hint?: string, run: () => void }>} */
    const actions = THEME_COMMANDS.map((command) => ({
      id: `theme-${command.id}`,
      label: command.label,
      detail: preference === command.id ? 'Current' : 'Appearance',
      keywords: command.keywords,
      Icon: command.Icon,
      hint: preference === command.id ? 'Active' : undefined,
      run: () => setPreference(command.id),
    }))
    if (onOpenCopilot) {
      actions.unshift({
        id: 'open-copilot',
        label: 'Open Copilot',
        detail: 'Ask about this project',
        keywords: 'ai assistant chat ask',
        Icon: Sparkles,
        run: onOpenCopilot,
      })
    }

    const projects = (projectsQuery.data?.items ?? [])
      .filter(
        (project) =>
          !normalizedQuery ||
          String(project.title ?? '')
            .toLowerCase()
            .includes(normalizedQuery),
      )
      .slice(0, 5)
      .map((project) => ({
        id: `project-${project.id}`,
        label: project.title ?? 'Untitled project',
        detail: project.id === projectId ? 'Current project' : 'Open project overview',
        Icon: ArrowRight,
        run: () => navigate(`/projects/${project.id}/overview`),
      }))

    const rawGroups = [
      { id: 'sections', label: 'Project sections', items: sections },
      { id: 'navigation', label: 'Navigation', items: navigation },
      { id: 'projects', label: 'Projects', items: projects },
      { id: 'actions', label: 'Actions', items: actions },
    ]
      .map((group) => ({ ...group, items: group.items.filter(matches) }))
      .filter((group) => group.items.length > 0)

    let index = 0
    const indexed = rawGroups.map((group) => ({
      ...group,
      items: group.items.map((item) => ({ ...item, index: index++ })),
    }))
    return { groups: indexed, flat: indexed.flatMap((group) => group.items) }
  }, [
    navigate,
    onOpenCopilot,
    preference,
    projectId,
    projectRole,
    projectsQuery.data,
    query,
    setPreference,
  ])

  const safeIndex = flat.length > 0 ? Math.min(activeIndex, flat.length - 1) : -1
  const activeItem = flat[safeIndex]

  useEffect(() => {
    if (!open || !keyboardMove.current || safeIndex < 0) return
    document.getElementById(`palette-option-${safeIndex}`)?.scrollIntoView?.({ block: 'nearest' })
    keyboardMove.current = false
  }, [open, safeIndex])

  function runCommand(item) {
    setOpen(false)
    item.run()
  }

  function onInputKeyDown(event) {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') keyboardMove.current = true
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex(flat.length > 0 ? (safeIndex + 1) % flat.length : 0)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex(flat.length > 0 ? (safeIndex - 1 + flat.length) % flat.length : 0)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      if (activeItem) runCommand(activeItem)
    }
  }

  return (
    <>
      <button
        type="button"
        className="button button--quiet palette-trigger"
        aria-keyshortcuts="Control+k Meta+k"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Search size={15} aria-hidden="true" />
        <span className="palette-trigger-label">Commands</span>{' '}
        <kbd className="palette-kbd">Ctrl K</kbd>
      </button>
      {open && (
        <NavigationDialog
          className="palette-dialog"
          label="Command palette"
          onClose={() => setOpen(false)}
        >
          <div className="palette-search">
            <Search size={18} aria-hidden="true" className="palette-search-icon" />
            <input
              data-initial-focus
              className="palette-input"
              type="text"
              role="combobox"
              aria-label="Search commands"
              aria-expanded={flat.length > 0}
              aria-autocomplete="list"
              aria-controls={flat.length > 0 ? 'palette-list' : undefined}
              aria-activedescendant={activeItem ? `palette-option-${activeItem.index}` : undefined}
              autoComplete="off"
              spellCheck="false"
              placeholder="Search commands and projects…"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setActiveIndex(0)
              }}
              onKeyDown={onInputKeyDown}
            />
            <button
              type="button"
              className="button button--quiet palette-close"
              aria-label="Close command palette"
              onClick={() => setOpen(false)}
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
          <div className="palette-body" role="region" aria-label="Command results" tabIndex={0}>
            {projectsQuery.isLoading && (
              <p className="palette-status" role="status">
                Loading projects…
              </p>
            )}
            {projectsQuery.isError && (
              <p className="palette-error" role="alert">
                Projects could not be loaded: {projectsQuery.error.message}
              </p>
            )}
            {flat.length > 0 ? (
              <div className="palette-list" id="palette-list" role="listbox" aria-label="Commands">
                {groups.map((group) => (
                  <div
                    key={group.id}
                    role="group"
                    aria-label={group.label}
                    className="palette-group"
                  >
                    <p className="palette-group-label" aria-hidden="true">
                      {group.label}
                    </p>
                    {group.items.map((item) => (
                      <div
                        key={item.id}
                        id={`palette-option-${item.index}`}
                        role="option"
                        aria-selected={item.index === safeIndex}
                        className={`palette-option${item.index === safeIndex ? ' is-active' : ''}`}
                        onMouseMove={() => setActiveIndex(item.index)}
                        onClick={() => runCommand(item)}
                      >
                        <item.Icon size={15} aria-hidden="true" className="palette-option-icon" />
                        <span className="palette-option-copy">
                          <span className="palette-option-label">{item.label}</span>
                          {item.detail && (
                            <span className="palette-option-detail">{item.detail}</span>
                          )}
                        </span>
                        {item.hint && <span className="palette-option-hint">{item.hint}</span>}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ) : (
              <p className="palette-empty" role="status">
                No commands match “{query.trim()}”.
              </p>
            )}
          </div>
          <div className="palette-footer">
            <span>
              <kbd>↑</kbd> <kbd>↓</kbd> to navigate
            </span>
            <span>
              <kbd>Enter</kbd> to run
            </span>
            <span>
              <kbd>Esc</kbd> to close
            </span>
          </div>
        </NavigationDialog>
      )}
    </>
  )
}
