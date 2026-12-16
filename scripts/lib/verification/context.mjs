import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const SCRATCH = join(KIT, '.cache', 'independent-verification')
// The module that only exists from the acceptance gate onwards: the pre-fix commit is the one
// before this file was added, so it is what names the code the red is measured against.
const PRE_FIX_MODULE = 'plugins/test-cases/lib/acceptance.mjs'
const OLD_FILES = [
  'plugins/test-cases/test-cases.mjs',
  'plugins/test-cases/mirror.mjs',
  'plugins/test-cases/lib/schema.mjs',
  'plugins/test-cases/lib/store.mjs',
  'plugins/test-cases/lib/checks.mjs',
  'plugins/test-cases/lib/runner.mjs',
  'plugins/taskboard/taskboard.mjs',
  'plugins/taskboard/mirror.mjs',
]
const RUN_PROBE = `import { existsSync } from 'node:fs'
await import('./probe.mjs')
if (typeof process.env.CASE_SUMMARY === 'string' && process.env.CASE_SUMMARY !== '' && !existsSync(process.env.CASE_SUMMARY)) process.exit(1)
console.log('probe ok')
`

const DRIVER = `import { writeFileSync } from 'node:fs'
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: {} }))
if (process.env.CASE_NEGATIVE_CONTROL === 'break') process.exit(1)
console.log('probe ok')
`

const results = []
function check(name, ok, detail) {
  results.push({ name, ok })
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail === undefined || detail === '' ? '' : `  [${detail}]`}`)
}

export { KIT, SCRATCH, PRE_FIX_MODULE, OLD_FILES, RUN_PROBE, DRIVER, results, check }
