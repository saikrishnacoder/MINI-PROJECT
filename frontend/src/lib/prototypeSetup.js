export function inPrototypeSetup(search) {
  return new URLSearchParams(search).get('setup') === 'prototype'
}

export function prototypeSetupSearch(selection = {}) {
  return `?${new URLSearchParams({ setup: 'prototype', ...selection })}`
}
