import DataTable from './DataTable.jsx'

export function CoverageMatrix({ model, scope }) {
  const screensByVersion = new Map()
  for (const screen of model.screens) {
    for (const versionId of screen.requirement_version_ids) {
      const names = screensByVersion.get(versionId) ?? []
      names.push(screen.title.trim() || 'Untitled screen')
      screensByVersion.set(versionId, names)
    }
  }
  const rows = scope.map((requirement) => ({
    ...requirement,
    id: requirement.version_id,
    screens: screensByVersion.get(requirement.version_id) ?? [],
  }))
  const linked = rows.filter((item) => item.screens.length > 0).length
  const columns = [
    {
      key: 'key',
      header: 'Requirement',
      render: (item) => (
        <code>
          {item.key} v{item.version_number}
        </code>
      ),
    },
    { key: 'text', header: 'Approved wording' },
    {
      key: 'screens',
      header: 'Linked screens',
      render: (item) => item.screens.join(', ') || 'Unlinked',
    },
  ]
  return (
    <section className="panel stack" aria-labelledby="prototype-coverage-heading">
      <h2 id="prototype-coverage-heading">Prototype coverage</h2>
      <p>
        {linked} of {scope.length} approved requirements linked to a screen.
      </p>
      <DataTable
        caption="Approved requirements and prototype screens"
        rows={rows}
        columns={columns}
      />
    </section>
  )
}
