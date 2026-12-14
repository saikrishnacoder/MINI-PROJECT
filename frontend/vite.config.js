import { cwd } from 'node:process'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'

import { privateTitles, publicPages, siteOrigin } from './src/lib/seo.js'

function previewPages() {
  return {
    name: 'tenor-preview-pages',
    configurePreviewServer(server) {
      server.middlewares.use(async (request, response, next) => {
        if (!['GET', 'HEAD'].includes(request.method)) return next()
        const url = new URL(request.url, 'http://localhost')
        const path = url.pathname.replace(/\/+$/, '') || '/'
        if (path === '/start' && !url.searchParams.has('idea')) {
          response.statusCode = 308
          response.setHeader('Location', `/${url.search}`)
          return response.end()
        }
        if (
          path === '/api' ||
          path.startsWith('/api/') ||
          path.startsWith('/assets/') ||
          /\.[^/]+$/.test(path)
        )
          return next()
        const staticPage = Object.hasOwn(publicPages, path) || Object.hasOwn(privateTitles, path)
        const workspace = path.startsWith('/projects/')
        const file = staticPage ? `.${path}/index.html` : workspace ? 'app.html' : '404.html'
        try {
          const html = await readFile(resolve(server.config.root, server.config.build.outDir, file))
          response.statusCode = staticPage || workspace ? 200 : 404
          response.setHeader('Content-Type', 'text/html; charset=utf-8')
          response.end(request.method === 'HEAD' ? undefined : html)
        } catch (error) {
          next(error)
        }
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, cwd(), ['VITE_API_BASE_URL', 'VITE_ANALYTICS_ENABLED', 'VITE_SITE_URL'])
  return {
    plugins: [react(), previewPages()],
    envPrefix: [],
    define: {
      'import.meta.env.VITE_API_BASE_URL': JSON.stringify(env.VITE_API_BASE_URL ?? '/api/v1'),
      'import.meta.env.VITE_ANALYTICS_ENABLED': JSON.stringify(
        env.VITE_ANALYTICS_ENABLED === 'true',
      ),
      'import.meta.env.VITE_SITE_URL': JSON.stringify(siteOrigin(env.VITE_SITE_URL)),
    },
    server: {
      host: true,
      port: 5173,
      proxy: {
        '/api': {
          target: 'http://localhost:8000',
          changeOrigin: true,
        },
      },
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: './src/test/setup.js',
      css: true,
    },
  }
})
