import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { cwd, env } from 'node:process'
import { URL } from 'node:url'
import { createServer, loadEnv } from 'vite'

import { ideaPageMetadata } from '../src/lib/ideaPageMetadata.js'
import {
  pageMetadata,
  privateTitles,
  publicPages,
  siteOrigin,
  socialMetadata,
  structuredData,
} from '../src/lib/seo.js'

const directory = resolve('dist')
const revision = env.VERCEL_GIT_COMMIT_SHA || env.GITHUB_SHA || ''
const release = /^[a-f0-9]{40}$/.test(revision) ? revision : 'local'
const origin = siteOrigin(loadEnv('production', cwd(), 'VITE_SITE_URL').VITE_SITE_URL)
const template = await readFile(resolve(directory, 'index.html'), 'utf8')
const metadataBlock = /<!-- tenor:metadata -->[\s\S]*?<!-- \/tenor:metadata -->/
const appRoot = '<div id="root"></div>'
const hydratedPages = new Set([
  '/',
  '/welcome',
  '/privacy',
  ...Object.keys(publicPages).filter((path) => path === '/demo' || path.startsWith('/demo/')),
])
const builtPublicPages = { ...publicPages, ...ideaPageMetadata }
const mapPages = new Set(['/welcome', '/product', '/demo'])
const headingFont = (await readdir(resolve(directory, 'assets'))).find((filename) =>
  /^fraunces-latin-opsz-normal-.*\.woff2$/.test(filename),
)
if (!metadataBlock.test(template) || !template.includes(appRoot)) {
  throw new Error('The build template is missing its metadata markers or application root.')
}

function escape(value) {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[character],
  )
}

function documentFor(path, content = '') {
  const page = pageMetadata(path, origin, undefined, ideaPageMetadata[path])
  const title = escape(page.title)
  const description = escape(page.description)
  const metadata = [
    `<title>${title}</title>`,
    `<meta name="tenor-release" content="${release}" />`,
    `<meta name="description" content="${description}" />`,
    `<meta name="robots" content="${page.robots}" />`,
  ]
  if (path === '/welcome') {
    metadata.push(
      '<link rel="preload" as="image" href="/trace-poster.webp" fetchpriority="high" />',
    )
  }
  if (mapPages.has(path) && headingFont) {
    metadata.push(
      `<link rel="preload" href="/assets/${escape(headingFont)}" as="font" type="font/woff2" crossorigin />`,
    )
  }
  if (page.canonical) {
    metadata.push(`<link rel="canonical" href="${escape(page.canonical)}" />`)
  }
  for (const [key, name, content] of socialMetadata(page)) {
    if (content) metadata.push(`<meta ${key}="${name}" content="${escape(content)}" />`)
  }
  const data = structuredData(path, page)
  if (data) {
    const json = JSON.stringify(data).replaceAll('<', '\\u003c')
    metadata.push(`<script id="tenor-site-data" type="application/ld+json">${json}</script>`)
  }
  return template
    .replace(metadataBlock, () => metadata.join('\n    '))
    .replace(
      appRoot,
      () => `<div id="root"${hydratedPages.has(path) ? ' data-hydrate' : ''}>${content}</div>`,
    )
}

async function writePage(path, content) {
  const target = resolve(directory, `.${path}`)
  await mkdir(target, { recursive: true })
  await writeFile(resolve(target, 'index.html'), documentFor(path, content))
}

env.NODE_ENV = 'production'
const server = await createServer({
  mode: 'production',
  cacheDir: 'node_modules/.vite-prerender',
  server: { middlewareMode: true, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] },
  resolve: { alias: { 'react-router-dom': 'react-router' } },
})
try {
  const { default: renderPublicPage } = await server.ssrLoadModule('/src/renderPublicPage.jsx')
  for (const path of new Set([...Object.keys(builtPublicPages), ...hydratedPages])) {
    await writePage(path, await renderPublicPage(path))
  }
  await writeFile(
    resolve(directory, '404.html'),
    documentFor('/404', await renderPublicPage('/404')),
  )
} finally {
  await server.close()
}

for (const path of Object.keys(privateTitles)) {
  if (!hydratedPages.has(path)) await writePage(path)
}
await writeFile(resolve(directory, 'app.html'), documentFor('/projects'))

const robots = ['User-agent: *', 'Allow: /']
if (origin) {
  const urls = Object.entries(builtPublicPages)
    .filter(([, page]) => !page.canonicalPath)
    .map(([path]) => `  <url><loc>${escape(new URL(path, origin).href)}</loc></url>`)
  await writeFile(
    resolve(directory, 'sitemap.xml'),
    [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...urls,
      '</urlset>',
      '',
    ].join('\n'),
  )
  robots.push('', `Sitemap: ${origin}/sitemap.xml`)
}
await writeFile(resolve(directory, 'robots.txt'), `${robots.join('\n')}\n`)
