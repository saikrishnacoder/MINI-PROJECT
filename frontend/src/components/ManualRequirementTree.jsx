import { Plus, Trash2 } from 'lucide-react'

import { Button } from './ui/Button.jsx'
import { requirementTreeLimits } from '../lib/requirementTree.js'

const requirementTypes = [
  { value: 'functional', label: 'Functional' },
  { value: 'non_functional', label: 'Non-functional' },
  { value: 'constraint', label: 'Constraint' },
]

function newRequirement() {
  return {
    id: globalThis.crypto?.randomUUID?.() ?? `leaf-${Math.random().toString(36).slice(2)}`,
    text: '',
    type: 'functional',
    acceptanceCriterion: '',
  }
}

function newGroup(number) {
  return {
    id: globalThis.crypto?.randomUUID?.() ?? `group-${Math.random().toString(36).slice(2)}`,
    title: `Group ${number}`,
    requirements: [newRequirement()],
  }
}

export default function ManualRequirementTree({
  groups,
  projectTitle,
  onChange,
  disabled = false,
}) {
  const requirementCount = groups.reduce((total, group) => total + group.requirements.length, 0)

  function updateGroup(index, update) {
    onChange(groups.map((group, groupIndex) => (groupIndex === index ? update(group) : group)))
  }

  function addGroup() {
    if (groups.length >= requirementTreeLimits.groups) return
    onChange([...groups, newGroup(groups.length + 1)])
  }

  function addRequirement(groupIndex) {
    if (requirementCount >= requirementTreeLimits.requirements) return
    updateGroup(groupIndex, (group) => ({
      ...group,
      requirements: [...group.requirements, newRequirement()],
    }))
  }

  return (
    <section className="manual-requirement-tree" aria-labelledby="requirement-tree-heading">
      <header className="manual-requirement-tree-heading">
        <div>
          <h2 id="requirement-tree-heading">Build your requirement tree</h2>
          <p>
            Use groups as branches and individual requirements as leaves. AI help can come later.
          </p>
        </div>
        <span className="manual-requirement-count" aria-live="polite">
          {requirementCount} {requirementCount === 1 ? 'requirement' : 'requirements'}
        </span>
      </header>

      <div className="manual-tree-root">
        <span className="manual-tree-marker" aria-hidden="true" />
        <strong>{projectTitle || 'Project'}</strong>
        <span>Project</span>
      </div>

      {groups.length > 0 && (
        <ol className="manual-tree-groups">
          {groups.map((group, groupIndex) => (
            <li className="manual-tree-group" key={group.id}>
              <div className="manual-tree-group-heading">
                <span className="manual-tree-marker" aria-hidden="true" />
                <label className="manual-tree-group-label" htmlFor={`tree-group-${group.id}`}>
                  Branch
                  <input
                    id={`tree-group-${group.id}`}
                    className="field-control"
                    maxLength={requirementTreeLimits.groupName}
                    value={group.title}
                    disabled={disabled}
                    onChange={(event) =>
                      updateGroup(groupIndex, (current) => ({
                        ...current,
                        title: event.target.value,
                      }))
                    }
                  />
                </label>
                <Button
                  type="button"
                  variant="ghost"
                  size="small"
                  aria-label={`Remove group ${groupIndex + 1}`}
                  disabled={disabled}
                  onClick={() => onChange(groups.filter((_, index) => index !== groupIndex))}
                >
                  <Trash2 size={15} aria-hidden="true" />
                </Button>
              </div>

              {group.requirements.length > 0 && (
                <ol className="manual-tree-leaves">
                  {group.requirements.map((requirement, requirementIndex) => {
                    const requirementLabel = `Requirement ${requirementIndex + 1} in group ${groupIndex + 1}`
                    return (
                      <li className="manual-tree-leaf" key={requirement.id}>
                        <span className="manual-tree-marker" aria-hidden="true" />
                        <div className="manual-tree-leaf-content">
                          <label
                            className="manual-tree-requirement-label"
                            htmlFor={`tree-requirement-${requirement.id}`}
                          >
                            {requirementLabel}
                          </label>
                          <textarea
                            id={`tree-requirement-${requirement.id}`}
                            className="field-control"
                            rows={2}
                            maxLength={requirementTreeLimits.text}
                            value={requirement.text}
                            disabled={disabled}
                            onChange={(event) =>
                              updateGroup(groupIndex, (current) => ({
                                ...current,
                                requirements: current.requirements.map((item, index) =>
                                  index === requirementIndex
                                    ? { ...item, text: event.target.value }
                                    : item,
                                ),
                              }))
                            }
                          />
                          <div className="manual-tree-leaf-options">
                            <label>
                              Type
                              <select
                                className="field-control"
                                value={requirement.type}
                                disabled={disabled}
                                aria-label={`Type for ${requirementLabel}`}
                                onChange={(event) =>
                                  updateGroup(groupIndex, (current) => ({
                                    ...current,
                                    requirements: current.requirements.map((item, index) =>
                                      index === requirementIndex
                                        ? { ...item, type: event.target.value }
                                        : item,
                                    ),
                                  }))
                                }
                              >
                                {requirementTypes.map(({ value, label }) => (
                                  <option key={value} value={value}>
                                    {label}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <details>
                              <summary>Acceptance check (optional)</summary>
                              <label className="manual-tree-acceptance-label">
                                How will you know this requirement is met?
                                <textarea
                                  className="field-control"
                                  rows={2}
                                  maxLength={requirementTreeLimits.acceptanceCriterion}
                                  value={requirement.acceptanceCriterion}
                                  disabled={disabled}
                                  aria-label={`Acceptance check for ${requirementLabel}`}
                                  onChange={(event) =>
                                    updateGroup(groupIndex, (current) => ({
                                      ...current,
                                      requirements: current.requirements.map((item, index) =>
                                        index === requirementIndex
                                          ? { ...item, acceptanceCriterion: event.target.value }
                                          : item,
                                      ),
                                    }))
                                  }
                                />
                              </label>
                            </details>
                            <Button
                              type="button"
                              variant="ghost"
                              size="small"
                              aria-label={`Remove ${requirementLabel}`}
                              disabled={disabled}
                              onClick={() =>
                                updateGroup(groupIndex, (current) => ({
                                  ...current,
                                  requirements: current.requirements.filter(
                                    (_, index) => index !== requirementIndex,
                                  ),
                                }))
                              }
                            >
                              <Trash2 size={15} aria-hidden="true" />
                              Remove
                            </Button>
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ol>
              )}
              <Button
                type="button"
                variant="outline"
                size="small"
                disabled={disabled || requirementCount >= requirementTreeLimits.requirements}
                onClick={() => addRequirement(groupIndex)}
              >
                <Plus size={15} aria-hidden="true" />
                Add requirement
              </Button>
            </li>
          ))}
        </ol>
      )}

      <Button
        type="button"
        variant="outline"
        size="small"
        disabled={disabled || groups.length >= requirementTreeLimits.groups}
        onClick={addGroup}
      >
        <Plus size={15} aria-hidden="true" />
        Add group
      </Button>
    </section>
  )
}
