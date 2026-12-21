import { PassThrough } from 'node:stream'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderToPipeableStream } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom'

import App from './App.jsx'
import BriefSession from './components/BriefSession.jsx'

export default function renderPublicPage(path) {
  const app = (
    <QueryClientProvider client={new QueryClient()}>
      <StaticRouter location={path}>
        <BriefSession />
        <App />
      </StaticRouter>
    </QueryClientProvider>
  )

  return new Promise((resolve, reject) => {
    const output = new PassThrough()
    output.setEncoding('utf8')
    let html = ''
    output.on('data', (chunk) => {
      html += chunk
    })
    output.on('end', () => resolve(html))
    output.on('error', reject)
    const stream = renderToPipeableStream(app, {
      onAllReady: () => stream.pipe(output),
      onError: reject,
    })
  })
}
