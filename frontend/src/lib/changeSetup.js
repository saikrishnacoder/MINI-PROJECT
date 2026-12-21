export function inChangeSetup(search) {
  return new URLSearchParams(search).get('setup') === 'change'
}

export function changeSetupSearch(selection = {}) {
  return `?${new URLSearchParams({ setup: 'change', ...selection })}`
}
