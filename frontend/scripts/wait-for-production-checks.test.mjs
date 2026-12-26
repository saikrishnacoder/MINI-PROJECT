// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { pendingChecks, productionRevision } from './wait-for-production-checks.mjs'

const revision = 'a'.repeat(40)

function workflow(file, id) {
  return {
    id,
    path: `.github/workflows/${file}`,
    head_sha: revision,
    head_branch: 'main',
    head_repository: { full_name: 'saikrishnacoder/MINI-PROJECT' },
    event: 'push',
    status: 'completed',
    conclusion: 'success',
  }
}

function job(name, id, overrides = {}) {
  return {
    name,
    run_id: id,
    head_sha: revision,
    status: 'completed',
    conclusion: 'success',
    ...overrides,
  }
}

function github(overrides = {}) {
  const results = {
    '/actions/workflows/ci.yml/runs': { workflow_runs: [workflow('ci.yml', 1)] },
    '/actions/workflows/deployed-smoke.yml/runs': {
      workflow_runs: [workflow('deployed-smoke.yml', 2)],
    },
    '/actions/runs/1/jobs': { jobs: [job('backend', 1), job('frontend', 1)] },
    '/actions/runs/2/jobs': { jobs: [job('isolated-staging', 2)] },
    ...overrides,
  }
  return vi.fn(async (path) => results[path.split('?')[0]])
}

describe('production build environment', () => {
  it('allows preview builds without querying GitHub', () => {
    expect(productionRevision({ VERCEL: '1', VERCEL_ENV: 'preview' })).toBe(null)
  })

  it('requires trusted production commit metadata', () => {
    expect(() => productionRevision({})).toThrow('deployment environment')
    expect(() => productionRevision({ VERCEL_ENV: 'production' })).toThrow('commit SHA from main')
    expect(
      productionRevision({
        VERCEL_ENV: 'production',
        VERCEL_GIT_COMMIT_REF: 'main',
        VERCEL_GIT_COMMIT_SHA: revision,
      }),
    ).toBe(revision)
  })
})

describe('required GitHub Actions checks', () => {
  it('only releases a successful push on main for the requested commit', async () => {
    const request = github()
    expect(await pendingChecks(revision, request)).toEqual([])
    expect(request).toHaveBeenCalledWith(
      `/actions/workflows/ci.yml/runs?event=push&branch=main&head_sha=${revision}&per_page=1`,
    )
    expect(request).toHaveBeenCalledWith('/actions/runs/2/jobs?filter=latest&per_page=100')
  })

  it('waits while jobs are unpublished, running or unavailable', async () => {
    const request = github({
      '/actions/workflows/ci.yml/runs': { workflow_runs: [] },
      '/actions/workflows/deployed-smoke.yml/runs': null,
    })
    expect(await pendingChecks(revision, request)).toEqual(['ci.yml', 'deployed-smoke.yml'])
    expect(request).toHaveBeenCalledTimes(2)
    expect(
      await pendingChecks(
        revision,
        github({
          '/actions/workflows/ci.yml/runs': {
            workflow_runs: [{ ...workflow('ci.yml', 1), status: 'in_progress' }],
          },
        }),
      ),
    ).toEqual(['ci.yml'])
  })

  it('rejects a failed workflow immediately', async () => {
    const request = github({
      '/actions/workflows/ci.yml/runs': {
        workflow_runs: [{ ...workflow('ci.yml', 1), conclusion: 'failure' }],
      },
    })
    await expect(pendingChecks(revision, request)).rejects.toThrow('ci.yml did not succeed')
  })

  it.each([
    { state: 'absent', jobs: [] },
    { state: 'skipped', jobs: [job('isolated-staging', 2, { conclusion: 'skipped' })] },
  ])('rejects $state isolated staging jobs', async ({ jobs }) => {
    const request = github({ '/actions/runs/2/jobs': { jobs } })
    await expect(pendingChecks(revision, request)).rejects.toThrow('isolated-staging did not pass')
  })

  it('rejects a workflow result for a different commit or event', async () => {
    for (const changed of [{ head_sha: 'b'.repeat(40) }, { event: 'deployment_status' }]) {
      const request = github({
        '/actions/workflows/deployed-smoke.yml/runs': {
          workflow_runs: [{ ...workflow('deployed-smoke.yml', 2), ...changed }],
        },
      })
      await expect(pendingChecks(revision, request)).rejects.toThrow('unexpected run')
    }
  })
})
