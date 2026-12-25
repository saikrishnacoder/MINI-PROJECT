import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import config from '../../../vercel.json'
import { invitationAfterAuth, workspaceAfterAuth } from './invitation.js'
import {
  PROJECT_SECTIONS,
  projectRoutePattern,
  projectSection,
  visibleSections,
} from './projectSections.js'

describe('Workspace routes', () => {
  it('keeps the deployed deep-link rule in sync with preview and client routes', () => {
    const route = config.services.web.routes.find((item) => item.dest === '/app.html')
    const host = new RegExp(route.src)
    expect(host.source).toBe(projectRoutePattern.source)
    const staging = readFileSync('../.github/staging/nginx.conf', 'utf8')
    expect(staging).toContain(`location ~ ${route.src} {`)
    const paths = PROJECT_SECTIONS.map((s) => s.slug)
    expect(new Set(paths).size).toBe(paths.length)
    for (const section of PROJECT_SECTIONS) {
      const path = '/projects/room-1/' + section.slug
      expect(host.test(path)).toBe(true)
      expect(host.test(path + '/')).toBe(true)
      expect(projectSection(path)).toBe(section)
    }
    expect(host.test('/projects/room-1')).toBe(true)
    expect(host.test('/projects/room-1/ai-suggestions')).toBe(true)
    for (const path of [
      '/projects/id/typo',
      '/projects/id/tests/missing',
      '/projects/../login',
      '/projects//team',
      '/projects/%2F',
    ]) {
      expect(host.test(path)).toBe(false)
    }
  })

  it('only shows administration links to owners', () => {
    expect(visibleSections('owner')).toEqual(PROJECT_SECTIONS)
    for (const role of [undefined, 'viewer', 'editor', 'developer', 'approver']) {
      expect(visibleSections(role).some((s) => s.slug === 'settings')).toBe(false)
    }
  })

  it.each([
    '/projects',
    '/account',
    '/projects/id',
    '/projects/id/requirements',
    '/projects/id/ai-suggestions/',
  ])('returns to %s with its selection intact', (pathname) => {
    const from = { pathname, search: '?revision=ref', hash: '#details' }
    expect(workspaceAfterAuth({ from })).toEqual(from)
  })

  it('only accepts local known destinations and handles invitations separately', () => {
    for (const pathname of [
      '//other.example',
      'https://other.example',
      '/login',
      '/projects/id/missing',
      '/account/reset',
      '/projects/a%2Fb',
      null,
    ]) {
      expect(workspaceAfterAuth({ from: { pathname } })).toBeNull()
    }
    const from = { pathname: '/join', hash: '#' + 'a'.repeat(43) }
    expect(workspaceAfterAuth({ from })).toBeNull()
    expect(invitationAfterAuth({ from })).toEqual(from)
    expect(invitationAfterAuth({ from: { ...from, pathname: '/join/' } })).toEqual(from)
  })
})
