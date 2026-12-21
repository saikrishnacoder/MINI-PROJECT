import { Link } from 'react-router-dom'
import { prototypeRetestSearch } from '../lib/prototypeIssues.js'

export function AppliedChange({ request, appliedBaseline }) {
  const feedback = request.prototype_issue
  const retestSearch = feedback?.result_baseline_id ? prototypeRetestSearch(feedback) : ''
  const feedbackResolved = feedback?.latest_retest?.outcome === 'passed'
  return (
    <>
      <p>
        The approved requirements are sealed
        {appliedBaseline ? ` in B${appliedBaseline.version}` : ''}, with the architecture and
        prototype carried forward. Review the design and save any changes the fix needs before
        retesting.
      </p>
      {feedback && (
        <p role="status">
          {feedback.guest_feedback ? 'Guest feedback' : 'Prototype issue'}{' '}
          {feedbackResolved
            ? 'resolved after a passing retest.'
            : 'open until the fix passes a retest.'}
        </p>
      )}
      <div className="form-actions">
        <Link to={`../baselines#baseline-${request.result_baseline_id}`}>View sealed baseline</Link>
        <Link to={`../architecture${retestSearch || `?baseline=${request.result_baseline_id}`}`}>
          Review architecture
        </Link>
        <Link to={`../prototype?baseline=${request.result_baseline_id}`}>
          Open updated prototype
        </Link>
        {retestSearch && (
          <Link className="button button--primary" to={`../prototype${retestSearch}`}>
            {feedbackResolved ? 'View retest result' : 'Retest affected flow'}
          </Link>
        )}
      </div>
    </>
  )
}
