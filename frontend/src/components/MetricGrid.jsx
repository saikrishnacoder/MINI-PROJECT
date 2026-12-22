export default function MetricGrid({ items, label = 'Project summary' }) {
  return (
    <div className="metric-grid-wrap" role="group" aria-label={label}>
      <dl className="metric-grid">
        {items.map(({ label: itemLabel, value, detail }) => (
          <div className="metric-card" key={itemLabel}>
            <dt>{itemLabel}</dt>
            <dd className="metric-value">{value}</dd>
            {detail && <dd className="metric-detail">{detail}</dd>}
          </div>
        ))}
      </dl>
    </div>
  )
}
