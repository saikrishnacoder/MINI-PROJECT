import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { argv, env, platform } from 'node:process'
import openapiTS, { astToString } from 'openapi-typescript'

const backend = resolve('../backend')
const venv = resolve(backend, '.venv', platform === 'win32' ? 'Scripts/python.exe' : 'bin/python')
const python = env.TENOR_PYTHON || (existsSync(venv) ? venv : 'python')
const spec = execFileSync(
  python,
  ['-c', 'import json; from app.main import app; print(json.dumps(app.openapi()))'],
  {
    cwd: backend,
    encoding: 'utf8',
    env: {
      ...env,
      ENVIRONMENT: 'test',
      VERCEL: '0',
      DATABASE_URL: 'postgresql+psycopg://localhost/unused',
      JWT_SECRET: 'unused-local-openapi-generation-only',
      LLM_PROVIDER: 'fake',
    },
  },
)
const path = 'src/api/schema.d.ts'
const output = astToString(await openapiTS(JSON.parse(spec)))
if (argv.includes('--check')) {
  if ((await readFile(path, 'utf8')).replaceAll('\r\n', '\n') !== output)
    throw new Error('The API schema changed. Run npm run api:types and commit the updated types.')
} else {
  await writeFile(path, output)
}
