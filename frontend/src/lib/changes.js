export const changeCode = (number) => `CR-${String(number).padStart(3, '0')}`

export const changeStatus = {
  draft: ['Draft', 'draft'],
  analyzed: ['Analyzed', 'suggested'],
  approved: ['Approved', 'approved'],
  applied: ['Applied', 'approved'],
  rejected: ['Rejected', 'danger'],
}

/** @param {ApiModels['ImpactSnapshot']['impacts']} impacts */
export function changeImpactSummary(impacts) {
  const components = impacts.filter(({ artifact_type }) => artifact_type === 'component').length
  const tests = impacts.filter(({ artifact_type }) => artifact_type === 'test').length
  return `${components} ${components === 1 ? 'component' : 'components'} and ${tests} ${tests === 1 ? 'test' : 'tests'} to review.`
}
