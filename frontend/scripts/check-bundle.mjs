import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { stdout } from 'node:process'

const html = await readFile('dist/index.html', 'utf8')
const initial = new Set(
  Array.from(html.matchAll(/(?:src|href)="\/assets\/([^"]+\.js)"/g), (match) => match[1]),
)
assert.ok(initial.size, 'No entry script found in the production HTML')
let compressed = 0
for (const file of await readdir('dist/assets')) {
  if (!file.endsWith('.js')) continue
  const bytes = await readFile(`dist/assets/${file}`)
  assert.ok(bytes.length <= 500000, `${file} exceeds 500 kB`)
  if (initial.has(file)) {
    assert.doesNotMatch(file, /^three-/, 'Three.js should be loaded on demand')
    compressed += gzipSync(bytes).length
    initial.delete(file)
  }
}
assert.equal(initial.size, 0, 'An entry script or module preload is missing')
assert.ok(compressed <= 135000, `Initial JS exceeds 135 kB gzip (${compressed} bytes)`)
stdout.write(`Initial JS including preloads: ${compressed} bytes gzip. All chunks within budget.\n`)
