export function prototypeIssueLink(issue, screenId = issue.screen_id) {
  const query = new URLSearchParams({
    baseline: issue.baseline_id,
    revision: issue.architecture_revision_id,
    issue: issue.id,
    screen: screenId,
  })
  return `../prototype?${query}`
}

export function prototypeRetestSearch(issue) {
  return `?${new URLSearchParams({ baseline: issue.result_baseline_id, retest: issue.id })}`
}
