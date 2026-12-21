import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { hasEditorLevel } from '../lib/projectRoles.js'
import useProject from '../hooks/useProject.js'

import { api } from '../api/client.js'
import FormField from '../components/FormField.jsx'
import PageHeader from '../components/PageHeader.jsx'
import { useUnsavedChanges } from '../hooks/useUnsavedChanges.js'

const EMPTY = {
  low_hours: '',
  expected_hours: '',
  high_hours: '',
  hourly_rate: '',
  currency: '',
  one_time_cost: '0',
  recurring_monthly_cost: '0',
  weekly_capacity_hours: null,
  contingency_percent: '0',
  planned_start: null,
  budget_in_estimate_currency: false,
  confidence: 'low',
  assumptions: '',
}

/** @type {[string, string, number?][]} */
const estimateNumbers = [
  ['low_hours', 'Low effort (hours)'],
  ['expected_hours', 'Expected effort (hours)'],
  ['high_hours', 'High effort (hours)'],
  ['hourly_rate', 'Labor rate per hour'],
  ['one_time_cost', 'One-time external costs'],
  ['contingency_percent', 'Contingency (%)', 100],
  ['recurring_monthly_cost', 'Recurring monthly costs'],
  ['weekly_capacity_hours', 'Team capacity (hours per week)', 10000],
]

const format = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 })
const phases = ['low', 'expected', 'high']

function EstimateTotals({ estimate }) {
  const { totals, inputs } = estimate
  const rows = [
    ['Effort (hours)', totals.hours],
    [`One-time cost (${totals.currency})`, totals.one_time_cost],
    ...(totals.elapsed_weeks ? [['Elapsed time (weeks)', totals.elapsed_weeks]] : []),
  ]

  return (
    <section className="panel stack" aria-label="Saved estimate">
      <h2>Saved estimate</h2>
      <p>
        Revision {estimate.revision} · {inputs.confidence} confidence
      </p>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Measure</th>
              <th scope="col">Low</th>
              <th scope="col">Expected</th>
              <th scope="col">High</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, values]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                {phases.map((phase) => (
                  <td key={phase}>{format.format(values[phase])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        One-time cost includes labor, external costs and {format.format(inputs.contingency_percent)}
        % contingency. Recurring costs are {totals.currency}{' '}
        {format.format(totals.recurring_monthly_cost)} per month.
      </p>
      <p className="workspace-text">
        <strong>Assumptions</strong> {inputs.assumptions}
      </p>
    </section>
  )
}

const budgetLabels = {
  not_checked: 'Set a project budget and confirm it uses the estimate currency to compare.',
  within_budget: 'The high one-time cost fits within the budget.',
  high_over_budget: 'The high one-time cost exceeds the budget.',
  expected_over_budget: 'The expected one-time cost exceeds the budget.',
}
const scheduleLabels = {
  not_checked: 'Set a project deadline, planned start, and weekly capacity to compare.',
  within_deadline: 'The high effort fits within the available capacity.',
  high_over_deadline: 'The high effort exceeds the capacity before the deadline.',
  expected_over_deadline: 'The expected effort exceeds the capacity before the deadline.',
}

function Feasibility({ report }) {
  const evidence = report.feasibility
  const query = `?baseline=${report.baseline_id}`
  return (
    <section className="panel stack" aria-labelledby="estimate-feasibility">
      <h2 id="estimate-feasibility">Feasibility evidence</h2>
      <dl className="facts">
        <dt>Design and planned tests</dt>
        <dd>
          {evidence.architecture_revision === null
            ? 'This baseline has no reviewed architecture.'
            : `Reviewed architecture revision ${evidence.architecture_revision}.`}{' '}
          {evidence.requirement_count} approved requirements.
        </dd>
        {evidence.missing_component_keys.length > 0 && (
          <dd className="workspace-text">
            Missing component links for {evidence.missing_component_keys.join(', ')}.
          </dd>
        )}
        {evidence.missing_test_keys.length > 0 && (
          <dd className="workspace-text">
            Missing planned test links for {evidence.missing_test_keys.join(', ')}.
          </dd>
        )}
        <dt>Open project questions</dt>
        <dd>
          {evidence.open_question_count} open, including {evidence.open_blocking_question_count}{' '}
          marked as blocking.
        </dd>
        <dt>
          Budget {evidence.budget_limit !== null && `· ${format.format(evidence.budget_limit)}`}
        </dt>
        <dd>{budgetLabels[evidence.budget_status]}</dd>
        <dt>Deadline {evidence.deadline && `· ${evidence.deadline}`}</dt>
        <dd>{scheduleLabels[evidence.schedule_status]}</dd>
      </dl>
      <div className="form-actions">
        <Link to={`../architecture${query}`}>Review architecture</Link>
        <Link to="../clarifications">Review clarifications</Link>
      </div>
    </section>
  )
}

function EstimateEditor({ report, path, queryKey, reload }) {
  const queryClient = useQueryClient()
  const [inputs, setInputs] = useState(() => report.estimate?.inputs ?? EMPTY)
  useUnsavedChanges(JSON.stringify(inputs) !== JSON.stringify(report.estimate?.inputs ?? EMPTY))
  const [revision, setRevision] = useState(() => report.estimate?.revision ?? 0)
  const save = useMutation({
    mutationFn: () => api.put(path, { expected_revision: revision, inputs }),
    onSuccess: (result) => {
      setRevision(result.estimate.revision)
      setInputs(result.estimate.inputs)
      queryClient.setQueryData(queryKey, result)
    },
  })
  const update = (field, value) => setInputs((current) => ({ ...current, [field]: value }))

  function setCurrency(value) {
    setInputs((current) => ({
      ...current,
      currency: value.toUpperCase(),
      budget_in_estimate_currency: false,
    }))
  }

  async function loadSaved() {
    const result = await reload()
    if (result.isSuccess) {
      setInputs(result.data.estimate?.inputs ?? EMPTY)
      setRevision(result.data.estimate?.revision ?? 0)
      save.reset()
    }
  }

  return (
    <form
      className="panel form"
      onSubmit={(event) => {
        event.preventDefault()
        if (!save.isPending) save.mutate()
      }}
    >
      <h2>Estimate assumptions</h2>
      <fieldset className="form estimate-fields" disabled={save.isPending}>
        <div className="form-grid">
          {estimateNumbers.map(([key, label, max]) => (
            <FormField
              key={key}
              id={`estimate-${key}`}
              label={label}
              optional={key === 'weekly_capacity_hours'}
            >
              <input
                className="field-control"
                type="number"
                min={key === 'weekly_capacity_hours' ? '0.01' : '0'}
                max={max}
                step="0.01"
                required={key !== 'weekly_capacity_hours'}
                value={inputs[key] ?? ''}
                onChange={(event) =>
                  update(key, event.target.value || (key === 'weekly_capacity_hours' ? null : ''))
                }
              />
            </FormField>
          ))}
          <FormField
            id="estimate-currency"
            label="Currency"
            hint="Three letters, such as INR or USD."
          >
            <input
              className="field-control"
              maxLength={3}
              pattern="[A-Z]{3}"
              required
              value={inputs.currency}
              onChange={(event) => setCurrency(event.target.value)}
            />
          </FormField>
          <FormField id="estimate-start" label="Planned start" optional>
            <input
              className="field-control"
              type="date"
              value={inputs.planned_start ?? ''}
              onChange={(event) => update('planned_start', event.target.value || null)}
            />
          </FormField>
          <FormField id="estimate-confidence" label="Confidence">
            <select
              className="field-control"
              value={inputs.confidence}
              onChange={(event) => update('confidence', event.target.value)}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </FormField>
        </div>
        <FormField
          id="estimate-assumptions"
          label="Assumptions"
          hint="Record the team, dependencies, and what could change the range."
        >
          <textarea
            className="field-control"
            required
            maxLength={4000}
            rows={3}
            value={inputs.assumptions}
            onChange={(event) => update('assumptions', event.target.value)}
          />
        </FormField>
        {report.feasibility.budget_limit !== null && (
          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={inputs.budget_in_estimate_currency}
              onChange={(event) => update('budget_in_estimate_currency', event.target.checked)}
            />
            The project budget uses this currency
          </label>
        )}
        <div className="form-actions">
          <button className="button button--primary" type="submit">
            {save.isPending ? 'Saving…' : 'Save estimate'}
          </button>
        </div>
      </fieldset>
      {save.isSuccess && <p role="status">Estimate saved.</p>}
      {save.isError && <p role="alert">{save.error.message}</p>}
      {save.error?.status === 409 && (
        <div className="form-actions">
          <button className="button" type="button" onClick={loadSaved}>
            Reload saved estimate
          </button>
        </div>
      )}
    </form>
  )
}

function BaselinePlanning({ baselineId, projectId, canEdit }) {
  const path = `/projects/${projectId}/estimates/${baselineId}`
  const queryKey = ['baseline-estimate', projectId, baselineId]
  const query = useQuery({ queryKey, queryFn: ({ signal }) => api.get(path, { signal }) })
  if (query.isPending) return <p role="status">Loading baseline estimate…</p>
  if (query.isError && !query.data)
    return (
      <p role="alert">
        {query.error.message}{' '}
        <button className="button" type="button" onClick={() => query.refetch()}>
          Retry
        </button>
      </p>
    )
  const report = query.data
  return (
    <>
      {report.estimate ? (
        <EstimateTotals estimate={report.estimate} />
      ) : (
        <p className="note">No saved estimate for this baseline.</p>
      )}
      <Feasibility report={report} />
      {canEdit && (
        <EstimateEditor report={report} path={path} queryKey={queryKey} reload={query.refetch} />
      )}
    </>
  )
}

export default function EstimatesPage() {
  const { projectId } = useParams()
  const project = useProject()
  const [params, setParams] = useSearchParams()
  const baselines = useQuery({
    queryKey: ['baselines', projectId],
    queryFn: ({ signal }) => api.get(`/projects/${projectId}/baselines`, { signal }),
    select: (data) => data.filter((baseline) => baseline.manifest && baseline.sealed_by_id),
  })
  const requested = params.get('baseline')
  const baseline = requested
    ? baselines.data?.find(({ id }) => id === requested)
    : baselines.data?.at(-1)

  return (
    <div className="section-stack">
      <PageHeader
        title="Estimates"
        description="Plan approved scope using effort ranges, editable assumptions, and project evidence."
      />
      {baselines.isPending && <p role="status">Loading sealed baselines…</p>}
      {baselines.isError && (
        <p role="alert">
          {baselines.error.message}{' '}
          <button className="button" type="button" onClick={() => baselines.refetch()}>
            Retry
          </button>
        </p>
      )}
      {baselines.isSuccess && baselines.data.length === 0 && (
        <p>
          Seal a baseline to estimate approved scope. <Link to="../baselines">Open baselines</Link>
        </p>
      )}
      {Boolean(baselines.data?.length) && (
        <div className="panel stack">
          <FormField id="estimate-baseline" label="Sealed baseline">
            <select
              className="field-control"
              value={baseline?.id ?? ''}
              onChange={(event) => setParams({ baseline: event.target.value })}
            >
              {!baseline && (
                <option value="" disabled>
                  Select a baseline
                </option>
              )}
              {baselines.data.map(({ id, version }) => (
                <option key={id} value={id}>
                  B{version}
                </option>
              ))}
            </select>
          </FormField>
          {baseline && (
            <p className="note workspace-text">
              Scope hash <code>{baseline.hash}</code>
            </p>
          )}
        </div>
      )}
      {baseline && (
        <BaselinePlanning
          key={baseline.id}
          baselineId={baseline.id}
          projectId={projectId}
          canEdit={hasEditorLevel(project.role)}
        />
      )}
    </div>
  )
}
