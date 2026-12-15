import { NODE_KINDS } from '../lib/architecture.js'

export default function ArchitectureMapList({ model }) {
  const names = new Map(
    model.nodes.map(({ id, name }) => [id, name.trim() || 'Untitled component']),
  )

  return (
    <div className="architecture-map-list">
      <div>
        <h3>Components</h3>
        <ul aria-label="Components">
          {model.nodes.map(({ id, kind }) => (
            <li key={id}>
              {names.get(id)}
              {NODE_KINDS[kind] && (
                <span className="architecture-map-kind">{NODE_KINDS[kind]}</span>
              )}
            </li>
          ))}
        </ul>
      </div>
      <div>
        <h3>Links</h3>
        {model.connections.length ? (
          <ul aria-label="Links">
            {model.connections.map(({ source_id, target_id, label }, index) => (
              <li key={`${source_id}:${target_id}:${index}`}>
                {names.get(source_id)} <span aria-hidden="true">→</span>
                <span className="visually-hidden"> to </span> {names.get(target_id)}
                {label && <span className="architecture-map-kind">{label}</span>}
              </li>
            ))}
          </ul>
        ) : (
          <p>No links yet.</p>
        )}
      </div>
    </div>
  )
}
