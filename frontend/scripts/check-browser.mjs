/** Run only against a disposable, loopback-only HTTPS deployment. */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { env, stdout } from 'node:process'
import { URL } from 'node:url'
import { chromium } from 'playwright-core'
import { PROJECT_SECTIONS } from '../src/lib/projectSections.js'

const baseURL = env.SMOKE_STAGING_URL
assert.match(baseURL ?? '', /^https:\/\/127\.0\.0\.1:\d+$/, 'Use the disposable HTTPS test stack.')
const origin = new URL(baseURL).origin
const inbox = env.SMOKE_MAILPIT_URL
assert.match(inbox ?? '', /^http:\/\/127\.0\.0\.1:\d+$/, 'Use a local Mailpit inbox.')
function accountCode(email, subject) {
  return execFileSync(
    'python3',
    [
      '-c',
      `import sys
sys.path.insert(0, '../scripts')
from smoke import InvitationInbox
print(InvitationInbox(sys.argv[1]).account_code(sys.argv[2], sys.argv[3]))`,
      inbox,
      email,
      subject,
    ],
    { encoding: 'utf8' },
  ).trim()
}
const policy = JSON.parse(await readFile(new URL('../../vercel.json', import.meta.url), 'utf8'))
const headers = policy.headers.find((item) => item.source === '/(.*)').headers
const browser = await chromium.launch({ executablePath: env.CHROME_BIN, headless: true })
try {
  const context = await browser.newContext({
    baseURL,
    ignoreHTTPSErrors: true,
    reducedMotion: 'reduce',
    viewport: { width: 390, height: 844 },
  })
  context.setDefaultTimeout(15_000)
  // The test creates an account. Never allow it to reach a hosted API or external provider.
  await context.route('**/*', (route) =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort(),
  )
  const errors = []
  context.on('page', (p) => p.on('pageerror', (error) => errors.push(error.name)))
  await context.addInitScript({
    path: createRequire(import.meta.url).resolve('axe-core/axe.min.js'),
  })
  const page = await context.newPage()
  const button = (name) => page.getByRole('button', { name, exact: true })
  const checkHeadings = async (target, name = undefined) => {
    const heading = target.locator('main').getByRole('heading', { level: 1, name, exact: true })
    // Resolve the accessible heading and read its outline in the same browser operation.
    const outline = await heading.evaluate((title) =>
      Array.from(title.closest('main').querySelectorAll('h1, h2, h3, h4, h5, h6'))
        .filter(
          (el) =>
            el.checkVisibility({ visibilityProperty: true }) && !el.closest('[aria-hidden="true"]'),
        )
        .map((el) => ({
          tag: el.tagName,
          text: el.getAttribute('aria-label') ?? el.textContent.trim(),
        })),
    )
    assert.equal(outline.filter(({ tag }) => tag === 'H1').length, 1, target.url())
    assert.equal(outline[0]?.tag, 'H1', target.url())
    for (const [index, heading] of outline.entries()) {
      assert.ok(heading.text, `Empty heading on ${target.url()}`)
      if (index > 0) {
        assert.ok(
          Number(heading.tag[1]) <= Number(outline[index - 1].tag[1]) + 1,
          `Heading levels skip before "${heading.text}" on ${target.url()}`,
        )
      }
    }
  }
  const checkPage = async (name, bestPractice = false) => {
    const findings = await page.evaluate(async (includeBestPractice) => {
      const { document, innerWidth, axe } = globalThis
      await document.fonts.ready
      await Promise.all(
        [...document.querySelectorAll('.page-transition-enter')]
          .flatMap((transition) => transition.getAnimations())
          .map((animation) => animation.finished.catch(() => {})),
      )
      const dialog = document.querySelector('dialog[open]')
      if (dialog && globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        if (globalThis.getComputedStyle(dialog).animationName !== 'none') {
          throw new Error('Dialog animation should respect reduced motion')
        }
      }
      const values = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
      if (includeBestPractice) values.push('best-practice')
      const { violations } = await axe.run({ runOnly: { type: 'tag', values } })
      return {
        overflow: Math.max(0, document.documentElement.scrollWidth - innerWidth),
        violations: violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
      }
    }, bestPractice)
    assert.deepEqual(findings, { overflow: 0, violations: [] }, name)
  }

  // The mobile graph must be interactive without downloading the optional 3D scene.
  const sceneRequests = []
  const trackScene = (request) => {
    if (/\/(?:three-(?:renderer|core)|traceScene)-/.test(request.url()))
      sceneRequests.push(request.url())
  }
  page.on('request', trackScene)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const home = await page.goto('/')
  assert.equal(home.status(), 200)
  for (const { key, value } of headers) assert.equal(await home.headerValue(key), value, key)
  await checkHeadings(page, 'Choose your role.')
  await checkPage('Mobile role picker', true)
  for (const [name, heading] of [
    [/^Founder /, 'Project summary'],
    [/^Requirements Analyst /, 'Requirements review'],
    [/^IT \/ Developer /, 'Engineering workspace'],
    [/^Client \/ Approver /, 'Change approval'],
  ]) {
    await page.getByRole('link', { name }).click()
    await checkHeadings(page, heading)
    await checkPage(heading, true)
    await page.getByRole('link', { name: 'Tenor home', exact: true }).click()
    await checkHeadings(page, 'Choose your role.')
  }
  await page.getByRole('link', { name: 'Skip and explore the full demo' }).click()
  await checkHeadings(page, 'Change a rule. Follow the impact.')
  await page.getByRole('link', { name: 'Tenor home', exact: true }).click()
  await page.getByRole('link', { name: 'Product overview' }).click()
  const sculpture = page.locator('.trace-art')
  await sculpture.click()
  await button('Activate live network').waitFor()
  await button('Activate live network').click()
  await button('Reset to sculpture').waitFor()
  await button('Reset to sculpture').press('Enter')
  await button('Activate live network').waitFor()
  page.off('request', trackScene)
  assert.deepEqual(sceneRequests, [], 'Only explicit playback should fetch Three.js on mobile')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await button('Requirement').focus()
  await page.keyboard.press('Enter')
  await page.getByRole('status').filter({ hasText: '30 minutes' }).waitFor()
  await page.keyboard.press('Escape')
  assert.equal(await button('Requirement').getAttribute('aria-expanded'), 'false')
  await checkHeadings(page)
  await checkPage('Mobile homepage', true)
  const hero = page.locator('.trace-hero')
  assert.equal(await page.locator('main h1').count(), 1)
  assert.equal(
    (await hero.locator('.trace-actions a').first().textContent()).trim(),
    'Try the live demo',
  )
  assert.equal(
    await hero.getByRole('link', { name: 'Try the live demo' }).getAttribute('href'),
    '/demo',
  )
  assert.deepEqual(
    await page
      .locator('main h2')
      .evaluateAll((headings) => headings.slice(0, 6).map((heading) => heading.id)),
    [
      'problem-title',
      'solution-title',
      'story-title',
      'walkthrough-title',
      'trust-title',
      'faq-title',
    ],
  )
  assert.equal(
    await page.locator('#waitlist-preview-title').evaluate((heading) => heading.tagName),
    'H3',
  )

  const touchContext = await browser.newContext({
    baseURL,
    ignoreHTTPSErrors: true,
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  })
  await touchContext.route('**/*', (route) =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort(),
  )
  try {
    const touchPage = await touchContext.newPage()
    await touchPage.goto('/welcome')
    const map = touchPage.getByRole('region', { name: 'Sample architecture map' })
    const viewport = map.getByRole('region', { name: 'Dependency map viewport' })
    const zoomIn = map.getByRole('button', { name: 'Zoom in' })
    await viewport.scrollIntoViewIfNeeded()
    const originalWidth = await viewport.evaluate((element) => element.scrollWidth)
    await zoomIn.tap()
    assert.ok(
      await viewport.evaluate((element, width) => element.scrollWidth > width, originalWidth),
    )
    const zoomOut = map.getByRole('button', { name: 'Zoom out' })
    await zoomOut.tap()
    assert.equal(await viewport.evaluate((element) => element.scrollWidth), originalWidth)

    const nodes = await viewport.getByRole('button').all()
    const boxes = await Promise.all(nodes.map((node) => node.boundingBox()))
    for (const [index, box] of boxes.entries()) {
      assert.ok(box.width >= 48 && box.height >= 48, 'Map node target must be at least 48 × 48')
      for (const other of boxes.slice(index + 1)) {
        const gapX = Math.max(other.x - box.x - box.width, box.x - other.x - other.width)
        const gapY = Math.max(other.y - box.y - box.height, box.y - other.y - other.height)
        assert.ok(Math.max(gapX, gapY) >= 8, 'Map node targets must have at least 8px separation')
      }
    }

    const component = map.getByRole('button', { name: 'Inspect Booking portal' })
    const selected = map.locator('.sample-map-node[aria-pressed="true"]')
    const previousSelection = await selected.getAttribute('aria-label')
    const panel = await viewport.boundingBox()
    const input = await touchContext.newCDPSession(touchPage)
    const start = await component.boundingBox()
    const x = Math.min(start.x + start.width / 2, panel.x + panel.width - 8)
    const y = start.y + start.height / 2
    await viewport.evaluate((element) => {
      element.addEventListener(
        'scrollend',
        () => {
          element.dataset.panSettled = ''
        },
        { once: true },
      )
    })
    await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    for (const distance of [24, 48, 72, 96]) {
      await input.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: x - distance, y }],
      })
    }
    await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await touchPage.waitForFunction(() => {
      const viewport = globalThis.document.querySelector('.sample-map-viewport')
      return viewport.scrollLeft > 0 && 'panSettled' in viewport.dataset
    })
    assert.equal(await selected.getAttribute('aria-label'), previousSelection)
    await component.tap()
    await map.getByRole('button', { name: 'Inspect Booking portal', pressed: true }).waitFor()

    const listToggle = map.getByRole('button', { name: 'List view' })
    await listToggle.tap()
    const list = map.getByRole('list', { name: 'Components and tests' })
    const items = await list.getByRole('button').all()
    const rows = await Promise.all(items.map((item) => item.boundingBox()))
    for (const [index, row] of rows.entries()) {
      assert.ok(row.width >= 48 && row.height >= 48, 'List target must be at least 48 × 48')
      if (index > 0) assert.ok(row.y - rows[index - 1].y - rows[index - 1].height >= 8)
    }
    await list.getByRole('button', { name: /Waitlist service/ }).tap()
    await map.getByText('Trace from Waitlist service.', { exact: true }).waitFor()
  } finally {
    await touchContext.close()
  }
  await page.setViewportSize({ width: 1280, height: 844 })
  const workflows = page.getByRole('tablist', { name: 'Sample workflows' })
  await workflows.scrollIntoViewIfNeeded()
  const tabBounds = await workflows.boundingBox()
  const listBounds = await button('List view').boundingBox()
  assert.ok(listBounds.y - (tabBounds.y + tabBounds.height) >= 8, 'Tabs need a separate row')
  await checkPage('Desktop homepage and dependency graph', true)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => globalThis.scrollTo(0, 0))

  await button('Open menu').click()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Escape')
  assert.ok(await button('Open menu').evaluate((el) => el === el.ownerDocument.activeElement))
  await button('Open menu').click()
  await page
    .getByRole('navigation', { name: 'Mobile' })
    .getByRole('link', { name: 'Resources' })
    .click()
  await page.locator('#trust-title:focus').waitFor()
  await page.goBack()
  await page.waitForURL(origin + '/welcome')

  await page.getByRole('radio', { name: '15 minutes Proposed' }).check()
  await page.locator('a[href="/demo?hold=15"]').first().waitFor()
  const time = page.getByRole('slider', { name: 'Time since the offer' })
  await time.press('ArrowRight')
  assert.match(await time.getAttribute('aria-valuetext'), /^15:00.*releases the slot/)
  await button('14:59 · Just before').click()
  assert.match(await time.getAttribute('aria-valuetext'), /^14:59.*still hold/)
  assert.equal(await page.locator('.trace-canvas canvas').count(), 0)
  await context.setOffline(true)
  const offline = page.getByRole('status').filter({ hasText: 'offline' })
  await offline.waitFor()
  await context.setOffline(false)
  await offline.waitFor({ state: 'detached' })

  await button('Dark theme').click()
  await page.locator('html[data-theme-preference="dark"]').waitFor()
  await page.reload()
  await page.getByRole('button', { name: 'Dark theme', pressed: true }).waitFor()
  await button('System theme').click()

  await page.goto('/demo', { waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { name: 'Change a rule. Follow the impact.' }).waitFor()
  assert.equal(await page.getByRole('tabpanel').count(), 0)
  await checkHeadings(page)
  await checkPage('Mobile demo before the change', true)
  await page.getByRole('radio', { name: '30 minutes Approved' }).press('ArrowRight')
  await page.waitForURL(origin + '/demo?hold=15')
  await page.getByRole('status').filter({ hasText: 'Review 3 components and 2 tests.' }).waitFor()
  await page.getByRole('link', { name: 'Open the change review' }).click()
  await page.locator('#demo-impact:focus').waitFor()
  await button('15:00 · At expiry').click()
  await page.getByText('Review release expired offer checks', { exact: true }).click()
  await page.getByText('At 15:00', { exact: true }).waitFor()
  await checkHeadings(page)
  await checkPage('Mobile demo change review', true)
  await button('Approve sample change').click()
  await page
    .getByRole('heading', { name: 'Sample change approved', exact: true })
    .and(page.locator(':focus'))
    .waitFor()
  await page.getByText(/BL-02 seals REQ-003 v2/).waitFor()
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.getByText('Explore the dependency map', { exact: true }).click()
  await page.getByRole('tabpanel', { name: 'Waitlist' }).waitFor()
  assert.equal(await page.locator('.sample-scene').count(), 0)
  await page.getByText('Sample requirements and baseline', { exact: true }).click()
  await checkHeadings(page)
  const demoMap = page.getByRole('region', { name: 'Sample architecture map' })
  const demoViewport = demoMap.getByRole('region', { name: 'Dependency map viewport' })
  const zoom = demoMap.getByRole('button', { name: 'Zoom in' })
  await zoom.press('Enter')
  await zoom.press('Space')
  await demoViewport.press('ArrowRight')
  await page.waitForFunction(
    () => globalThis.document.querySelector('.sample-map-viewport').scrollLeft > 0,
  )
  const booking = demoMap.getByRole('button', { name: 'Inspect Booking portal' })
  await booking.press('Enter')
  assert.equal(await booking.getAttribute('aria-pressed'), 'true')
  assert.ok(
    await booking.evaluate((el) => {
      const css = globalThis.getComputedStyle(el)
      return (
        el.matches(':focus-visible') &&
        css.outlineStyle !== 'none' &&
        parseFloat(css.outlineWidth) > 0
      )
    }),
  )
  await demoMap.getByRole('status').filter({ hasText: 'Impact from Booking portal.' }).waitFor()
  await checkPage('Desktop demo and optional dependency explorer', true)
  await page.setViewportSize({ width: 390, height: 844 })

  await page.goto('/product', { waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { name: 'Keep scope clear as work changes.' }).waitFor()
  const productPreview = page.getByRole('region', { name: 'Inside a Tenor project' })
  await productPreview.getByRole('button', { name: 'Baseline', exact: true }).press('Enter')
  await productPreview.getByRole('heading', { name: 'BL-01 · First release scope' }).waitFor()
  await productPreview.getByRole('button', { name: 'Change review', exact: true }).click()
  await productPreview.getByText('2 tests to rerun', { exact: true }).waitFor()
  assert.equal(
    await productPreview
      .getByRole('link', { name: 'Open the interactive demo' })
      .getAttribute('href'),
    '/demo?hold=15#impact',
  )
  await page.getByRole('link', { name: 'Sign in to edit your map' }).waitFor()
  await checkPage('Mobile product preview')

  await page.goto('/ideas')
  const search = page.getByRole('searchbox', { name: 'Search ideas' })
  await search.waitFor()
  await checkPage('Mobile startup ideas')
  await search.fill('grain storage')
  const idea = 'Grain storage inspection log'
  await button(`Save idea: ${idea}`).click()
  await button('Saved 1').click()
  await page.getByText('First pilot', { exact: true }).waitFor()
  await page.reload()
  await button('List view').click()
  await button(`Remove saved idea: ${idea}`).waitFor()
  await checkPage('Saved ideas in list view')
  await page.getByRole('link', { name: `View idea: ${idea}` }).click()
  await checkHeadings(page, idea)
  await page.getByRole('link', { name: 'Open this template' }).click()
  assert.equal(await page.locator('#start-title').inputValue(), idea)

  await page.getByRole('link', { name: 'Funding for Climate & agriculture' }).click()
  await page.waitForURL(origin + '/funding?category=climate')
  await page.getByRole('heading', { name: 'NIDHI PRAYAS 2.0' }).waitFor()
  await page.getByRole('link', { name: 'All categories' }).click()
  await page.waitForURL(origin + '/funding')
  await page.getByRole('heading', { name: 'BIRAC Biotechnology Ignition Grant' }).waitFor()
  await page.getByRole('heading', { name: 'Before you apply' }).waitFor()
  await checkPage('Mobile funding programs and checklist')
  const fundingType = page.getByLabel('Funding type', { exact: true })
  await fundingType.selectOption('credits')
  await page.waitForURL(origin + '/funding?type=credits')
  await page
    .getByRole('status')
    .filter({ hasText: /^2 programs$/ })
    .waitFor()
  await page.getByRole('heading', { name: 'AWS Activate', exact: true }).waitFor()
  assert.equal(await page.locator('.funding-program').count(), 2)
  const officialAws = page.getByRole('link', { name: 'Official details for AWS Activate' })
  assert.equal(await officialAws.getAttribute('href'), 'https://aws.amazon.com/startups/credits/')
  assert.equal(await officialAws.getAttribute('target'), '_blank')
  await page.getByRole('link', { name: 'Climate & agriculture', exact: true }).click()
  await page.waitForURL(origin + '/funding?category=climate&type=credits')
  await page.getByRole('heading', { name: 'No programs match these filters' }).waitFor()
  await page.getByRole('link', { name: 'Show all funding types' }).click()
  await page.waitForURL(origin + '/funding?category=climate')
  const firstFundingCard = page.locator('.funding-program').first()
  await firstFundingCard.getByText('Terms and application checklist').click()
  await firstFundingCard.getByText('What to prepare', { exact: true }).waitFor()
  await page.getByRole('link', { name: 'All categories' }).click()
  await page.waitForURL(origin + '/funding')
  await page.setViewportSize({ width: 1280, height: 800 })
  await checkPage('Desktop funding programs and checklist')
  await page.setViewportSize({ width: 390, height: 844 })

  await page.goto('/register')
  await page.locator('#register-email').waitFor()
  await checkPage('Mobile registration')
  const password = randomUUID()
  const email = 'browser-' + randomUUID() + '@example.com'
  await page.locator('#register-email').fill(email)
  await page.locator('#register-password').fill(password)
  await page.locator('#register-confirm').fill(password)
  await button('Create account').click()
  await page.getByLabel('Verification code').waitFor()
  await checkPage('Verify email')
  await page.getByLabel('Verification code').fill(accountCode(email, 'Verify your Tenor email'))
  await button('Verify and sign in').click()
  await page.waitForURL(origin + '/ideas')
  const cookie = (await context.cookies()).find((c) => c.name === 'tenor_session')
  assert.ok(
    cookie?.secure && cookie.httpOnly && cookie.sameSite === 'Strict' && cookie.path === '/api/v1',
  )
  await button('Menu').click()
  await page.getByRole('link', { name: 'My projects', exact: true }).click()
  await page.waitForURL(origin + '/projects')
  await button('Create a blank project').waitFor()
  await checkPage('Mobile projects')
  await page.setViewportSize({ width: 1280, height: 800 })
  await button('Create a blank project').click()
  const project = 'Browser verification'
  await page.locator('#project-title').fill(project)
  await button('Create project').click()
  const link = page.getByRole('link', { name: project, exact: true })
  await link.waitFor()
  await page.reload()
  await link.waitFor()
  await checkPage('Saved project after reload')

  const projectPath = await link.getAttribute('href')
  assert.match(projectPath, /^\/projects\/[a-z0-9-]+$/i)
  const headingsPage = await context.newPage()
  try {
    for (const path of [
      '/product',
      '/ideas',
      '/funding',
      '/privacy',
      '/start',
      '/trial?sample=appointment-waitlist',
      '/login',
      '/register',
      '/join',
      '/shared-prototype',
      '/projects',
      '/account',
      '/missing-page',
      ...PROJECT_SECTIONS.map(({ slug }) => projectPath + '/' + slug),
    ]) {
      await headingsPage.goto(path)
      await checkHeadings(headingsPage)
    }
  } finally {
    await headingsPage.close()
  }
  await link.click()
  await page.waitForURL(origin + projectPath + '/overview')
  await page.locator('main h1:focus').waitFor()
  const sections = page.getByRole('navigation', { name: 'Project sections' })
  assert.equal(await sections.getByRole('link').count(), PROJECT_SECTIONS.length)
  await checkPage('Desktop project overview')
  assert.equal(
    await page.getByRole('link', { name: 'Review recent project activity' }).getAttribute('href'),
    projectPath + '/insights',
  )
  await sections.getByRole('link', { name: 'Team', exact: true }).click()
  const focusedTitle = page.locator('main h1:focus')
  await focusedTitle.and(page.getByRole('heading', { name: 'Project team', exact: true })).waitFor()
  await page.waitForFunction(() => globalThis.document.title === 'Project team | Tenor')
  await page.goBack()
  await focusedTitle.and(page.getByRole('heading', { name: 'Overview', exact: true })).waitFor()
  await page.waitForFunction(() => globalThis.document.title === 'Overview | Tenor')
  await page.goForward()
  await page.waitForURL(origin + projectPath + '/team')
  await page.setViewportSize({ width: 390, height: 844 })
  const chooseSection = button('Project sections, Team')
  await chooseSection.click()
  const picker = page.getByRole('dialog', { name: 'Project sections' })
  await picker.waitFor()
  await checkPage('Mobile project navigation')
  await page.keyboard.press('Escape')
  assert.ok(await chooseSection.evaluate((el) => el === el.ownerDocument.activeElement))
  await chooseSection.click()
  await picker.getByRole('link', { name: 'Insights', exact: true }).click()
  await page.waitForURL(origin + projectPath + '/insights')
  await page.locator('main h1:focus').waitFor()
  await page.keyboard.press('Control+k')
  const searchCommands = page.getByRole('combobox', { name: 'Search commands' })
  await searchCommands.waitFor()
  await page.keyboard.press('ArrowUp')
  await page.waitForFunction(() => {
    const { document } = globalThis
    const input = document.querySelector('.palette-input')
    const option = document
      .getElementById(input.getAttribute('aria-activedescendant'))
      ?.getBoundingClientRect()
    const list = document.querySelector('.palette-body').getBoundingClientRect()
    return option && option.top >= list.top - 1 && option.bottom <= list.bottom + 1
  })
  await checkPage('Keyboard command palette')
  await searchCommands.fill('Go to Team')
  await searchCommands.press('Enter')
  await page.waitForURL(origin + projectPath + '/team')
  await page.locator('main h1:focus').waitFor()
  await button('Open Copilot').click()
  await page.locator('#copilot-question:focus').waitFor()
  await checkPage('Mobile Copilot')
  await page.keyboard.press('Escape')
  assert.ok(await button('Open Copilot').evaluate((el) => el === el.ownerDocument.activeElement))
  const unknown = await page.goto(projectPath + '/missing-page')
  assert.equal(unknown.status(), 404)
  await page.getByRole('link', { name: 'Back to projects' }).click()
  await link.waitFor()
  await page.setViewportSize({ width: 1280, height: 800 })

  const other = await context.newPage()
  await other.goto('/projects')
  await other.getByRole('link', { name: project, exact: true }).waitFor()
  const account = await other.goto('/account')
  assert.equal(account.status(), 200)
  await other.getByRole('heading', { name: 'Account and privacy' }).waitFor()
  await other.getByRole('link', { name: 'Export account data' }).press('Enter')
  await other.locator('#export-heading:focus').waitFor()
  const download = other.waitForEvent('download')
  await other.getByRole('button', { name: 'Download account data' }).click()
  const exported = JSON.parse(await readFile(await (await download).path(), 'utf8'))
  assert.deepEqual(
    exported.projects.map((item) => item.title),
    [project],
  )
  assert.equal(exported.account.email, email)
  assert.equal(exported.projects[0].role, 'owner')
  assert.ok(exported.account.activity.length)
  assert.ok(exported.account.sessions.length)
  assert.ok(!('id' in exported.account.sessions[0]))
  assert.ok(!('localPreferences' in exported))
  assert.ok(!JSON.stringify(exported).includes(password))
  await button('Sign out').click()
  await page.getByRole('dialog').getByRole('button', { name: 'Sign out' }).click()
  await Promise.all([page.waitForURL(origin + '/login'), other.waitForURL(origin + '/login')])
  assert.ok(!(await context.cookies()).some((c) => c.name === 'tenor_session'))
  await button('Forgot password?').click()
  await page.getByLabel('Email', { exact: true }).fill(email)
  await button('Send reset code').click()
  await page.getByLabel('Reset code').waitFor()
  const replacement = randomUUID()
  await page.getByLabel('Reset code').fill(accountCode(email, 'Reset your Tenor password'))
  await page.locator('#new-password').fill(replacement)
  await page.locator('#new-confirm').fill(replacement)
  await button('Reset password').click()
  await page.locator('#login-password').fill(replacement)
  await button('Sign in').click()
  await page.waitForURL(origin + '/projects')
  await page.goto('/account')
  await button('Change password').click()
  await page.locator('#current-password').fill(replacement)
  await page.locator('#new-password').fill(password)
  await page.locator('#new-confirm').fill(password)
  await checkPage('Change password')
  await button('Update password').click()
  await page.waitForURL(origin + '/login')
  await page.locator('#login-email').fill(email)
  await page.locator('#login-password').fill(password)
  await button('Sign in').click()
  await page.waitForURL(origin + '/projects')
  await page.goto('/account')
  const history = page.getByRole('region', { name: 'Recent security activity' })
  await history.getByText('Password changed', { exact: true }).waitFor()
  await history.getByRole('button', { name: /Show all/ }).click()
  await history.getByText('Password reset', { exact: true }).waitFor()
  await history.getByText('Email verified', { exact: true }).waitFor()
  await checkPage('Account activity')
  await history.getByRole('button', { name: 'Show fewer' }).click()
  await button('Sign out everywhere').click()
  await button('Sign out on all devices').click()
  await page.waitForURL(origin + '/login')
  assert.ok(!(await context.cookies()).some((c) => c.name === 'tenor_session'))
  await page.locator('#login-email').fill(email)
  await page.locator('#login-password').fill(password)
  await button('Sign in').click()
  await page.waitForURL(origin + '/projects')
  await page.goto('/account')
  await other.goto('/account')
  await other.getByRole('heading', { name: 'Account and privacy' }).waitFor()
  await button('Clear security history').click()
  await page.locator('#current-password').fill(password)
  await button('Clear previous events').click()
  await history.getByText('Security history cleared', { exact: true }).waitFor()
  assert.equal(await history.getByRole('listitem').count(), 1)
  await button('Clear data on this device').click()
  await page.getByRole('dialog').getByRole('button', { name: 'Clear browser data' }).click()
  await page.getByText(/Tenor data cleared/).waitFor()
  await button('Review account deletion').click()
  const review = page.getByRole('form', { name: 'Confirm account deletion' })
  await review.getByText(project, { exact: true }).waitFor()
  await checkPage('Account deletion review')
  await review.getByRole('button', { name: 'Cancel' }).click()
  await button('Review account deletion').click()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('#delete-password').fill(password)
  await page.locator('#delete-confirmation').fill('DELETE')
  await checkPage('Mobile account deletion')
  await button('Permanently delete account').click()
  await Promise.all([page.waitForURL(origin + '/login'), other.waitForURL(origin + '/login')])
  await page.getByText('Account deleted. All sessions have ended.').waitFor()
  assert.ok(!(await context.cookies()).some((c) => c.name === 'tenor_session'))
  assert.deepEqual(errors, [])
  stdout.write(
    'Browser checks passed for mobile layout, keyboard, project routes, history, dialogs, accessibility, connectivity, project persistence, email verification, password recovery, password change, activity history, session revocation, private export, retention controls and account deletion.\n',
  )
} finally {
  await browser.close()
}
