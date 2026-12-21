import StatusLabel from './StatusLabel.jsx'
import { REVIEW_LABELS, REVIEW_STYLES } from '../lib/requirementLabels.js'

export function ReviewStatus({ version }) {
  return (
    <StatusLabel variant={REVIEW_STYLES[version.validation_status]}>
      {REVIEW_LABELS[version.validation_status]}
    </StatusLabel>
  )
}

export function Provenance({ value }) {
  return <StatusLabel variant="suggested">{value.replaceAll('_', ' ')}</StatusLabel>
}
