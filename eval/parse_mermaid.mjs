import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'

const { window } = new JSDOM()
globalThis.window = window
globalThis.document = window.document
const { default: mermaid } = await import('mermaid')
mermaid.initialize({ startOnLoad: false, securityLevel: 'strict' })
const diagrams = JSON.parse(readFileSync(0, 'utf8'))
const results = []
for (const source of diagrams) {
  const parsed = Boolean(await mermaid.parse(source, { suppressErrors: true }))
  results.push({ parsed, nonempty: source.trim().split('\n').length > 1 })
}
process.stdout.write(JSON.stringify(results))
