import { useId, useState } from 'react'
import { changeCode } from '../lib/changes.js'
import { trackPilotStep } from '../lib/pilotAnalytics.js'

const range = ({ low, expected, high }) => `${low} / ${expected} / ${high}`

function summaryText(run, number, projectTitle, appliedVersion) {
  const { snapshot, decision } = run
  const components = snapshot.impacts.filter(({ artifact_type }) => artifact_type === 'component')
  const plannedTests = snapshot.impacts.filter(({ artifact_type }) => artifact_type === 'test')
  const estimate = snapshot.estimate
  const inputs = snapshot.proposal.estimate
  const changes = snapshot.differences.map(
    ({ operation, key, before, after, criterion_before, criterion_after }) =>
      [
        `${operation[0].toUpperCase()}${operation.slice(1)} ${key ?? 'requirement'}`,
        before && `  Approved wording: ${before}`,
        after && `  Proposed wording: ${after}`,
        criterion_before && `  Approved check: ${criterion_before}`,
        criterion_after && `  Proposed check: ${criterion_after}`,
      ]
        .filter(Boolean)
        .join('\n'),
  )
  return [
    `${projectTitle} · ${changeCode(number)} · ${snapshot.proposal.title}`,
    `Decision: ${decision.decision === 'approved' ? 'Approved' : 'Rejected'} · ${new Date(decision.created_at).toLocaleString()}`,
    `Reviewed: proposal revision ${snapshot.proposal_revision}, baseline B${snapshot.baseline_version}, architecture revision ${snapshot.architecture_number}`,
    appliedVersion && `Applied in baseline B${appliedVersion}`,
    decision.note && `Decision note: ${decision.note}`,
    '',
    `Reason for change: ${snapshot.proposal.rationale}`,
    '',
    'Reviewed changes',
    ...changes,
    '',
    `Components to review: ${components.map(({ name }) => name).join(', ') || 'No linked components in this report.'}`,
    `Planned tests to rerun: ${plannedTests.map(({ name }) => name).join(', ') || 'No linked planned tests in this report.'}`,
    ...(snapshot.coverage_gaps.length
      ? ['', 'Coverage gaps', ...snapshot.coverage_gaps.map((gap) => `- ${gap}`)]
      : ['Coverage gaps: None recorded in this report.']),
    ...(estimate && inputs
      ? [
          '',
          'Estimate (low / expected / high)',
          `Effort: ${range(estimate.hours)} hours`,
          `One-time cost: ${estimate.currency} ${range(estimate.one_time_cost)}. Monthly recurring cost: ${estimate.currency} ${estimate.recurring_monthly_cost}.`,
          `Assumptions: ${estimate.currency} ${inputs.hourly_rate}/hour, ${estimate.currency} ${inputs.one_time_cost} external one-time cost, ${inputs.weekly_capacity_hours ? `${inputs.weekly_capacity_hours} hours/week` : 'weekly capacity not supplied'}.`,
        ]
      : ['', 'Estimate: No estimate supplied for this report.']),
    '',
    `Impact report: ${run.hash}`,
  ]
    .filter((line) => line !== false && line != null)
    .join('\n')
}

export default function ChangeDecisionSummary({
  run,
  number,
  projectId,
  projectTitle,
  appliedVersion,
}) {
  const [lastAttempt, setLastAttempt] = useState(null)
  const title = useId()
  const text = summaryText(run, number, projectTitle, appliedVersion)
  const copyState = lastAttempt?.text === text ? lastAttempt.state : ''

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      trackPilotStep('pilot_change_summary_copied', projectId)
      setLastAttempt({ text, state: 'copied' })
    } catch {
      setLastAttempt({ text, state: 'manual' })
    }
  }

  return (
    <section className="panel stack" aria-labelledby={title}>
      <h3 id={title}>Share the change decision</h3>
      <p>
        Copy the recorded decision, the affected components, and the planned tests from this report.
      </p>
      <div className="form-actions">
        <button type="button" className="button button--primary" onClick={copy}>
          Copy change summary
        </button>
      </div>
      {copyState === 'copied' && <p role="status">Change summary copied.</p>}
      <details open={copyState === 'manual' ? true : undefined}>
        <summary>Read the change summary</summary>
        <label>
          {copyState === 'manual' ? 'Copy this text to share it' : 'Change summary'}
          <textarea
            className="field-control"
            rows={8}
            value={text}
            readOnly
            onFocus={(event) => event.currentTarget.select()}
          />
        </label>
      </details>
    </section>
  )
}
