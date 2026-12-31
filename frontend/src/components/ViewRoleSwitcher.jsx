import { useEffect, useId, useRef, useState } from 'react'
import {
  Check,
  ChevronDown,
  CodeXml,
  Compass,
  LayoutGrid,
  ListChecks,
  ShieldCheck,
} from 'lucide-react'
import { viewRoles } from '../hooks/useViewRole.js'

const roleIcons = {
  overview: LayoutGrid,
  founder: Compass,
  analyst: ListChecks,
  developer: CodeXml,
  approver: ShieldCheck,
}
const roles = Object.entries(viewRoles)

export default function ViewRoleSwitcher({ role, onChange }) {
  const id = useId()
  const root = useRef(null)
  const trigger = useRef(null)
  const listbox = useRef(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const restoring = role === null

  useEffect(() => {
    if (!open) return
    listbox.current?.focus({ preventScroll: true })
    function dismiss(event) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [open])

  useEffect(() => {
    if (!open) return
    document.getElementById(`${id}-${active}`)?.scrollIntoView?.({ block: 'nearest' })
  }, [active, id, open])

  function openList() {
    setActive(
      Math.max(
        0,
        roles.findIndex(([key]) => key === role),
      ),
    )
    setOpen(true)
  }

  function closeList() {
    setOpen(false)
    trigger.current?.focus({ preventScroll: true })
  }

  function chooseRole(index) {
    onChange(roles[index][0])
    closeList()
  }

  function navigateList(event) {
    switch (event.key) {
      case 'ArrowDown':
        setActive((index) => Math.min(index + 1, roles.length - 1))
        break
      case 'ArrowUp':
        setActive((index) => Math.max(index - 1, 0))
        break
      case 'Home':
        setActive(0)
        break
      case 'End':
        setActive(roles.length - 1)
        break
      case 'Enter':
      case ' ':
        chooseRole(active)
        break
      case 'Escape':
        event.stopPropagation()
        closeList()
        break
      case 'Tab':
        if (!event.shiftKey) return
        closeList()
        break
      default: {
        if (!/^[a-z]$/i.test(event.key) || event.altKey || event.ctrlKey || event.metaKey) return
        const letter = event.key.toLowerCase()
        const matches = roles.flatMap(([, { name }], index) =>
          name.toLowerCase().startsWith(letter) ? [index] : [],
        )
        if (!matches.length) return
        setActive(matches.find((index) => index > active) ?? matches[0])
      }
    }
    event.preventDefault()
  }

  return (
    <div
      className="view-role-control"
      ref={root}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
    >
      <button
        type="button"
        className="view-role-switcher"
        ref={trigger}
        disabled={restoring}
        aria-label={restoring ? 'View as' : `View as ${viewRoles[role].name}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => (open ? closeList() : openList())}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
          event.preventDefault()
          openList()
        }}
      >
        <span className="view-role-display" aria-hidden="true">
          {restoring ? (
            'View as'
          ) : (
            <>
              <span className="view-role-prefix">{'View as '}</span>
              {viewRoles[role].name}
            </>
          )}
        </span>
        <ChevronDown className="view-role-chevron" size={14} aria-hidden="true" />
      </button>
      {open && (
        <div className="view-role-popup">
          <p className="view-role-caption" id={`${id}-label`}>
            View as
          </p>
          <ul
            className="view-role-options"
            id={id}
            ref={listbox}
            role="listbox"
            tabIndex={-1}
            aria-labelledby={`${id}-label`}
            aria-activedescendant={`${id}-${active}`}
            onKeyDown={navigateList}
          >
            {roles.map(([key, { name, description }], index) => {
              const Icon = roleIcons[key]
              const optionId = `${id}-${index}`
              const selected = key === role
              return (
                <li
                  className="view-role-option"
                  key={key}
                  id={optionId}
                  role="option"
                  aria-selected={selected}
                  aria-labelledby={`${optionId}-name ${optionId}-description`}
                  data-active={index === active || undefined}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => chooseRole(index)}
                >
                  <span className="view-role-icon" aria-hidden="true">
                    <Icon size={17} />
                  </span>
                  <span className="view-role-copy">
                    <strong id={`${optionId}-name`}>{`${name} `}</strong>
                    <span id={`${optionId}-description`}>{description}</span>
                  </span>
                  {selected && <Check className="view-role-check" size={16} aria-hidden="true" />}
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
