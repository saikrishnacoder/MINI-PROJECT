import { performance } from 'node:perf_hooks'
import process from 'node:process'
import { setTimeout as delay } from 'node:timers/promises'
import { URLSearchParams, pathToFileURL } from 'node:url'

const REPOSITORY = 'saikrishnacoder/MINI-PROJECT'
const API = `https://api.github.com/repos/${REPOSITORY}`
const SHA = /^[0-9a-f]{40}$/
const WORKFLOWS = [
  { file: 'ci.yml', jobs: ['backend', 'frontend'] },
  { file: 'deployed-smoke.yml', jobs: ['isolated-staging'] },
]

export function productionRevision(environment) {
  const targets = [environment.VERCEL_ENV, environment.VERCEL_TARGET_ENV]
  if (!targets.some(Boolean)) {
    throw new Error('Vercel did not report a deployment environment.')
  }
  if (!targets.includes('production')) return null
  if (
    environment.VERCEL_GIT_COMMIT_REF !== 'main' ||
    !SHA.test(environment.VERCEL_GIT_COMMIT_SHA ?? '')
  ) {
    throw new Error('A production build requires a Git commit SHA from main.')
  }
  return environment.VERCEL_GIT_COMMIT_SHA
}

async function github(path) {
  let response
  try {
    response = await globalThis.fetch(`${API}${path}`, {
      headers: { Accept: 'application/vnd.github+json' },
      redirect: 'error',
      signal: globalThis.AbortSignal.timeout(8000),
    })
  } catch {
    return null
  }
  if (
    response.status >= 500 ||
    response.status === 429 ||
    (response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0')
  ) {
    return null
  }
  if (!response.ok) throw new Error(`GitHub Actions API returned HTTP ${response.status}.`)
  try {
    return await response.json()
  } catch {
    throw new Error('GitHub Actions returned invalid JSON.')
  }
}

// An empty list means all required jobs passed. Pending workflows may be polled again.
export async function pendingChecks(revision, request = github) {
  if (!SHA.test(revision)) throw new Error('Expected a full Git commit SHA.')
  const query = new URLSearchParams({
    event: 'push',
    branch: 'main',
    head_sha: revision,
    per_page: '1',
  })
  const latest = await Promise.all(
    WORKFLOWS.map(({ file }) => request(`/actions/workflows/${file}/runs?${query}`)),
  )
  const pending = []
  const runs = []
  for (const [index, { file }] of WORKFLOWS.entries()) {
    const result = latest[index]
    if (result && !Array.isArray(result.workflow_runs)) {
      throw new Error(`Invalid GitHub Actions workflow results for ${file}.`)
    }
    const run = result?.workflow_runs[0]
    if (!run) {
      pending.push(file)
      continue
    }
    if (
      run.head_sha !== revision ||
      run.head_branch !== 'main' ||
      run.event !== 'push' ||
      run.head_repository?.full_name !== REPOSITORY ||
      run.path !== `.github/workflows/${file}` ||
      !Number.isSafeInteger(run.id) ||
      run.id <= 0
    ) {
      throw new Error(`GitHub returned an unexpected run for ${file}.`)
    }
    if (run.status !== 'completed') {
      pending.push(file)
      continue
    }
    if (run.conclusion !== 'success') {
      throw new Error(
        `The required workflow ${file} did not succeed. GitHub Actions run ${run.id}.`,
      )
    }
    runs[index] = run
  }
  if (pending.length) return pending

  const jobLists = await Promise.all(
    runs.map(({ id }) => request(`/actions/runs/${id}/jobs?filter=latest&per_page=100`)),
  )
  for (const [index, { file, jobs }] of WORKFLOWS.entries()) {
    const result = jobLists[index]
    if (!result) {
      pending.push(file)
      continue
    }
    if (!Array.isArray(result.jobs))
      throw new Error(`Invalid GitHub Actions job results for ${file}.`)
    for (const name of jobs) {
      const matches = result.jobs.filter((job) => job.name === name)
      const job = matches[0]
      if (
        matches.length !== 1 ||
        job.run_id !== runs[index].id ||
        job.head_sha !== revision ||
        job.status !== 'completed' ||
        job.conclusion !== 'success'
      ) {
        throw new Error(
          `Required job ${name} did not pass for this commit. GitHub Actions run ${runs[index].id}.`,
        )
      }
    }
  }
  return pending
}

async function waitForProductionChecks() {
  const revision = productionRevision(process.env)
  if (!revision) return

  const deadline = performance.now() + 10 * 60_000
  process.stdout.write(`Waiting for production checks for ${revision}.\n`)
  while (performance.now() < deadline) {
    const pending = await pendingChecks(revision)
    if (!pending.length) {
      process.stdout.write(`Production checks passed for ${revision}.\n`)
      return
    }
    process.stdout.write(`Waiting for GitHub Actions results: ${pending.join(', ')}.\n`)
    const remaining = deadline - performance.now()
    if (remaining > 0) await delay(Math.min(30_000, remaining))
  }
  throw new Error('Timed out waiting for the required GitHub Actions checks.')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await waitForProductionChecks()
  } catch (error) {
    process.stderr.write(`Production build blocked. ${error.message}\n`)
    process.exitCode = 1
  }
}
