export const statuses = /** @type {const} */ ([
  { value: 'todo', label: 'To do', variant: 'draft' },
  { value: 'in_progress', label: 'In progress', variant: 'suggested' },
  { value: 'submitted', label: 'Awaiting review', variant: 'suggested' },
  { value: 'changes_requested', label: 'Changes requested', variant: 'suspect' },
  { value: 'approved', label: 'Approved', variant: 'approved' },
])

export function sourceLabel(source) {
  const prototype = source.prototype_revision
    ? `Prototype revision ${source.prototype_revision}`
    : 'Starter prototype'
  return `B${source.baseline_version} · Architecture revision ${source.architecture_number} · ${prototype}`
}

export function memberName(member) {
  return member?.full_name || member?.email || 'Unassigned'
}
