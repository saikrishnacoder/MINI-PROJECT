import { Link } from 'react-router-dom'

import FormField from './FormField.jsx'
import { prototypeSetupSearch } from '../lib/prototypeSetup.js'

export default function ArchitectureRevisionPicker({ workspace }) {
  const { baselines, baseline, revisions, selected, selectBaseline, selectRevision } = workspace
  if (baselines.isPending) return <p role="status">Loading baselines…</p>
  if (baselines.isError) return <p role="alert">{baselines.error.message}</p>
  if (!baselines.data.length)
    return (
      <p>
        <Link to={`../baselines${workspace.setup ? prototypeSetupSearch() : ''}`}>
          Seal a baseline
        </Link>{' '}
        to begin.
      </p>
    )

  return (
    <section className="panel stack" aria-label="Architecture revision selection">
      <div className="form-grid">
        <FormField id="architecture-baseline" label="Sealed baseline">
          <select
            className="field-control"
            value={baseline?.id ?? ''}
            onChange={(event) => selectBaseline(event.target.value)}
          >
            {!baseline && (
              <option value="" disabled>
                Choose a baseline
              </option>
            )}
            {baselines.data.map((item) => (
              <option key={item.id} value={item.id}>
                B{item.version}
              </option>
            ))}
          </select>
        </FormField>
        {revisions.data?.length > 0 && (
          <FormField id="architecture-revision" label="Architecture revision">
            <select
              className="field-control"
              value={selected?.id ?? ''}
              onChange={(event) => selectRevision(event.target.value)}
            >
              {!selected && (
                <option value="" disabled>
                  Choose a revision
                </option>
              )}
              {revisions.data.map((item) => (
                <option key={item.id} value={item.id}>
                  Revision {item.number}
                </option>
              ))}
            </select>
          </FormField>
        )}
      </div>
      {baseline && revisions.isPending && <p role="status">Loading revisions…</p>}
      {revisions.isError && <p role="alert">{revisions.error.message}</p>}
      {revisions.data?.length === 0 && (
        <p className="note">No architecture revision for this baseline yet.</p>
      )}
    </section>
  )
}
