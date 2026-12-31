import FormField from './FormField.jsx'

const optionalText = (value) => (value.trim() ? value : null)

export default function TrialScopeReview({ review, onChange = undefined }) {
  const { constraints, assumptions, open_questions: questions } = review
  const checked = constraints.filter(({ acceptance_check }) => acceptance_check).length

  function update(group, index, change) {
    onChange?.({
      ...review,
      [group]: review[group].map((item, row) => (row === index ? { ...item, ...change } : item)),
    })
  }

  return (
    <section className="trial-scope-review stack" aria-labelledby="trial-scope-review">
      <div>
        <h3 id="trial-scope-review">Scope review</h3>
        <p className="note" aria-live="polite">
          {constraints.length
            ? `${checked} of ${constraints.length} constraints have an acceptance check.`
            : 'Check the brief for any constraints you want to verify.'}
        </p>
      </div>
      {review.unverified_suggestions > 0 && (
        <p className="note">
          The brief did not support {review.unverified_suggestions} proposed references. Review the
          source before relying on the design.
        </p>
      )}
      {review.coverage_truncated && (
        <p className="note">
          This list reached its display limit. Check the remaining brief for additional questions or
          constraints.
        </p>
      )}
      {questions.length > 0 && (
        <div className="stack">
          <h4>Open questions</h4>
          <ol className="trial-scope-items">
            {questions.map((item, index) => (
              <li className="trial-scope-item stack" key={index}>
                <p>{item.question}</p>
                {item.source !== item.question && (
                  <blockquote className="note">{item.source}</blockquote>
                )}
                {onChange ? (
                  <>
                    <FormField
                      id={`trial-question-${index}`}
                      label={`Answer question ${index + 1}`}
                      optional
                    >
                      <textarea
                        className="field-control"
                        rows={2}
                        maxLength={400}
                        value={item.answer ?? ''}
                        onChange={(event) =>
                          update('open_questions', index, {
                            answer: optionalText(event.target.value),
                            deferred: false,
                          })
                        }
                      />
                    </FormField>
                    {!item.answer && (
                      <label>
                        <input
                          type="checkbox"
                          checked={item.deferred ?? false}
                          onChange={(event) =>
                            update('open_questions', index, { deferred: event.target.checked })
                          }
                        />{' '}
                        Defer question {index + 1}
                      </label>
                    )}
                  </>
                ) : (
                  <p className="note">
                    {item.answer
                      ? `Answer: ${item.answer}`
                      : item.deferred
                        ? 'Deferred'
                        : 'Awaiting an answer'}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}
      {assumptions.length > 0 && (
        <div className="stack">
          <h4>Proposed assumptions</h4>
          <ol className="trial-scope-items">
            {assumptions.map((item, index) => (
              <li className="trial-scope-item stack" key={index}>
                <p>{item.statement}</p>
                <blockquote className="note">{item.source}</blockquote>
                {onChange ? (
                  <FormField
                    id={`trial-assumption-${index}`}
                    label={`Decision for assumption ${index + 1}`}
                  >
                    <select
                      className="field-control"
                      value={item.decision ?? ''}
                      onChange={(event) =>
                        update('assumptions', index, { decision: event.target.value || null })
                      }
                    >
                      <option value="">To review</option>
                      <option value="confirmed">Confirm assumption</option>
                      <option value="deferred">Defer assumption</option>
                    </select>
                  </FormField>
                ) : (
                  <p className="note">
                    {item.decision === 'confirmed'
                      ? 'Confirmed'
                      : item.decision === 'deferred'
                        ? 'Deferred'
                        : 'Awaiting review'}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}
      {constraints.length > 0 && (
        <div className="stack">
          <h4>Constraints and acceptance checks</h4>
          <ol className="trial-scope-items">
            {constraints.map((item, index) => (
              <li className="trial-scope-item stack" key={index}>
                <blockquote>{item.source}</blockquote>
                {!item.acceptance_check && (
                  <p className="trial-scope-gap">Acceptance check needed</p>
                )}
                {onChange ? (
                  <FormField
                    id={`trial-constraint-${index}`}
                    label={`Acceptance check for constraint ${index + 1}`}
                    optional
                  >
                    <textarea
                      className="field-control"
                      rows={2}
                      maxLength={400}
                      value={item.acceptance_check ?? ''}
                      onChange={(event) =>
                        update('constraints', index, {
                          acceptance_check: optionalText(event.target.value),
                        })
                      }
                    />
                  </FormField>
                ) : (
                  item.acceptance_check && <p className="note">Verify {item.acceptance_check}</p>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  )
}
