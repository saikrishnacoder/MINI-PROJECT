import { cwd } from 'node:process'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, cwd(), ['VITE_API_BASE_URL', 'VITE_ANALYTICS_ENABLED'])
  return {
    plugins: [react()],
    envPrefix: [],
    define: {
      'import.meta.env.VITE_API_BASE_URL': JSON.stringify(env.VITE_API_BASE_URL ?? '/api/v1'),
      'import.meta.env.VITE_ANALYTICS_ENABLED': JSON.stringify(
        env.VITE_ANALYTICS_ENABLED === 'true',
      ),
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
