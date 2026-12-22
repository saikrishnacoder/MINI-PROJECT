import { describe, expect, it } from 'vitest'

import {
  integrationLinks,
  normalizeGitHubRepo,
  normalizeJiraProject,
  normalizeJiraSite,
  readIntegrations,
  saveIntegrations,
  validateIntegrations,
} from './integrations.js'

describe('integration validation', () => {
  it('accepts owner/repo and GitHub URLs, rejecting other hosts', () => {
    expect(normalizeGitHubRepo('acme/tenor')).toBe('acme/tenor')
    expect(normalizeGitHubRepo('https://github.com/acme/tenor.git')).toBe('acme/tenor')
    expect(normalizeGitHubRepo('https://gitlab.com/acme/tenor')).toBeNull()
    expect(normalizeGitHubRepo('acme')).toBeNull()
  })

  it('normalizes Jira sites and project keys', () => {
    expect(normalizeJiraSite('team.atlassian.net')).toBe('https://team.atlassian.net')
    expect(normalizeJiraSite('https://team.atlassian.net/')).toBe('https://team.atlassian.net')
    expect(normalizeJiraSite('http://team.atlassian.net')).toBeNull()
    expect(normalizeJiraSite('https://team.atlassian.net/jira')).toBeNull()
    expect(normalizeJiraProject('tenor')).toBe('TENOR')
    expect(normalizeJiraProject('1BAD')).toBeNull()
  })

  it('validates a complete draft and reports field errors', () => {
    const ok = validateIntegrations({
      githubRepo: 'https://github.com/acme/tenor',
      jiraSite: 'team.atlassian.net',
      jiraProject: 'TENOR',
    })
    expect(ok.ok).toBe(true)
    expect(ok.settings).toEqual({
      githubRepo: 'acme/tenor',
      jiraSite: 'https://team.atlassian.net',
      jiraProject: 'TENOR',
    })

    const bad = validateIntegrations({
      githubRepo: 'nope',
      jiraSite: 'https://team.atlassian.net/jira',
      jiraProject: '',
    })
    expect(bad.ok).toBe(false)
    expect(bad.errors.githubRepo).toMatch(/owner\/repo/)
    expect(bad.errors.jiraSite).toBeTruthy()

    const partial = validateIntegrations({ jiraSite: 'team.atlassian.net' })
    expect(partial.ok).toBe(false)
    expect(partial.errors.jiraSite).toBe('Add both the Jira site and project key.')
  })

  it('saves, reads and clears settings per project', () => {
    expect(readIntegrations('project-a')).toEqual({ githubRepo: '', jiraSite: '', jiraProject: '' })
    saveIntegrations('project-a', {
      githubRepo: 'acme/tenor',
      jiraSite: 'team.atlassian.net',
      jiraProject: 'tenor',
    })
    expect(readIntegrations('project-a')).toEqual({
      githubRepo: 'acme/tenor',
      jiraSite: 'https://team.atlassian.net',
      jiraProject: 'TENOR',
    })
    expect(readIntegrations('project-b').githubRepo).toBe('')
    saveIntegrations('project-a', {})
    expect(readIntegrations('project-a').githubRepo).toBe('')
  })
})

describe('integrationLinks', () => {
  it('builds deep links that carry the requirement key', () => {
    const links = integrationLinks(
      { githubRepo: 'acme/tenor', jiraSite: 'team.atlassian.net', jiraProject: 'TENOR' },
      'REQ-12',
    )
    expect(links.map((link) => link.id)).toEqual(['github', 'github-new', 'jira'])
    expect(links[0].href).toBe('https://github.com/acme/tenor/issues?q=%22REQ-12%22')
    expect(links[1].href).toBe('https://github.com/acme/tenor/issues/new?title=REQ-12')
    expect(links[2].href).toContain('https://team.atlassian.net/issues/?jql=')
    expect(decodeURIComponent(links[2].href)).toContain('project = TENOR AND text ~ "REQ-12"')
  })

  it('returns no links when nothing is configured', () => {
    expect(integrationLinks({}, 'REQ-1')).toEqual([])
  })
})
