import assert from 'node:assert/strict'
import { access, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { cwd, stdout } from 'node:process'
import { URL } from 'node:url'
import { JSDOM } from 'jsdom'
import { loadEnv } from 'vite'

import { privateTitles, publicPages, siteOrigin } from '../src/lib/seo.js'
import { fundingCategories, fundingCategoryFor, fundingPath } from '../src/lib/fundingCategories.js'
import { ideaPageMetadata } from '../src/lib/ideaPageMetadata.js'
import { startupIdeas } from '../src/lib/startupIdeas.js'

const dist = resolve('dist')
const origin = siteOrigin(loadEnv('production', cwd(), 'VITE_SITE_URL').VITE_SITE_URL)
const titles = new Set()
const descriptions = new Set()
const urls = new Set()
const ideaPages = new Map(startupIdeas.map((idea) => [`/ideas/${idea.slug}`, idea]))
assert.equal(ideaPages.size, startupIdeas.length, 'each startup idea has a unique route')

await access(resolve(dist, 'favicon.ico'))

async function readPage(file) {
  const html = await readFile(resolve(dist, file), 'utf8')
  return new JSDOM(html).window
}

for (const [route, page] of Object.entries({ ...publicPages, ...ideaPageMetadata })) {
  const window = await readPage(`.${route === '/' ? '' : route}/index.html`)
  const { document } = window
  try {
    assert.equal(document.documentElement.lang, 'en', route)
    assert.equal(document.querySelector('link[rel="icon"]')?.getAttribute('href'), '/favicon.ico')
    assert.equal(document.querySelectorAll('main h1').length, 1, route)
    const preload = document.querySelector('link[rel="preload"][href="/trace-poster.webp"]')
    if (route === '/' || route === '/demo') {
      assert.equal(document.querySelectorAll('main .role-card').length, 4, route)
    }
    if (route === '/welcome') {
      assert.equal(preload?.getAttribute('as'), 'image')
      assert.equal(preload.getAttribute('fetchpriority'), 'high')
      assert.equal(
        document.querySelector('.trace-poster')?.getAttribute('src'),
        preload.getAttribute('href'),
      )
      assert.equal(
        document.querySelector('[data-reveal="pending"]'),
        null,
        'content visible before JS',
      )
    } else {
      assert.equal(preload, null, route)
    }
    if (route === '/ideas') {
      const indexLinks = new Set(
        [...document.querySelectorAll('.idea-library-index a')].map((link) =>
          link.getAttribute('href'),
        ),
      )
      assert.deepEqual(
        indexLinks,
        new Set(ideaPages.keys()),
        'all idea links are present in the prerendered library',
      )
    }
    if (route === '/funding') {
      for (const { id } of fundingCategories) {
        assert(document.querySelector(`#funding-${id}`), `funding category ${id} is prerendered`)
        assert(
          document.querySelector(`a[href="/ideas?group=${id}"]`),
          `funding category ${id} links to its ideas`,
        )
      }
    }
    const idea = ideaPages.get(route)
    if (idea) {
      assert.equal(document.querySelector('main h1').textContent, idea.title, route)
      assert.equal(
        document.querySelectorAll('#idea-workflow + ol > li').length,
        idea.workflow.length,
        route,
      )
      assert(document.querySelector(`main a[href="/start?idea=${idea.slug}"]`), route)
      const category = fundingCategoryFor(idea.category)
      assert(category, `funding category mapped for ${route}`)
      assert(document.querySelector(`main a[href="${fundingPath(category.id)}"]`), route)
      assert.equal(document.querySelectorAll('main a[href^="https://"]').length, 0, route)
    }
    const description = document.querySelector('meta[name="description"]')?.content
    assert(description?.trim() && !descriptions.has(description), route)
    assert(document.title.trim() && !titles.has(document.title), route)
    titles.add(document.title)
    descriptions.add(description)

    const robots = document.querySelector('meta[name="robots"]')?.content
    const canonical = document.querySelectorAll('link[rel="canonical"]')
    const schema = document.getElementById('tenor-site-data')
    if (!origin) {
      assert.equal(robots, 'noindex, follow', route)
      assert.equal(canonical.length, 0, route)
      assert.equal(schema, null, route)
      continue
    }

    const url = new URL(page.canonicalPath ?? route, origin).href
    assert.equal(robots, 'index, follow', route)
    assert.equal(canonical.length, 1, route)
    assert.equal(canonical[0].href, url, route)
    assert.equal(document.querySelector('meta[property="og:url"]')?.content, url, route)
    const data = JSON.parse(schema.textContent)
    const expectedType = { '/': 'WebSite', '/product': 'WebApplication' }[route] ?? 'WebPage'
    assert.equal(data['@type'], expectedType)
    assert.equal(data.url, url, route)
    if (!page.canonicalPath) urls.add(url)

    if (page.image) {
      const image = document.querySelector('meta[property="og:image"]')?.content
      assert.equal(image, new URL(page.image.path, origin).href, route)
      assert(document.querySelector('meta[property="og:image:alt"]')?.content, route)
      await access(resolve(dist, `.${new URL(image).pathname}`))
    }
  } finally {
    window.close()
  }
}

for (const route of [...Object.keys(privateTitles), '/app.html', '/404.html']) {
  const file = route.endsWith('.html') ? `.${route}` : `.${route}/index.html`
  const window = await readPage(file)
  const { document } = window
  try {
    const robots =
      route === '/join' || route === '/shared-prototype' ? 'noindex, nofollow' : 'noindex, follow'
    assert.equal(document.querySelector('meta[name="robots"]')?.content, robots, route)
    assert.equal(document.querySelector('link[rel="canonical"]'), null, route)
    assert.equal(document.getElementById('tenor-site-data'), null, route)
    if (route === '/404.html') {
      assert.equal(
        document.querySelector('header a[aria-label="Tenor home"]')?.getAttribute('href'),
        '/',
      )
      assert.equal(document.querySelector('main h1')?.textContent, 'Page not found')
    }
  } finally {
    window.close()
  }
}

const robots = await readFile(resolve(dist, 'robots.txt'), 'utf8')
const sitemapPath = resolve(dist, 'sitemap.xml')
if (origin) {
  assert(robots.includes(`Sitemap: ${origin}/sitemap.xml`))
  const { window } = new JSDOM(await readFile(sitemapPath, 'utf8'), { contentType: 'text/xml' })
  try {
    const listed = [...window.document.querySelectorAll('url > loc')].map(
      (node) => node.textContent,
    )
    assert.deepEqual(listed.sort(), [...urls].sort(), 'sitemap lists each canonical page once')
  } finally {
    window.close()
  }
} else {
  await assert.rejects(access(sitemapPath), { code: 'ENOENT' })
  assert(!robots.includes('Sitemap:'))
}

stdout.write(`SEO checks passed for ${origin || 'a noindex build without a public origin'}.\n`)
