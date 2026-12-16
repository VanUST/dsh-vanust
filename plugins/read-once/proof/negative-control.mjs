/**
 * PURPOSE
 *   Prove that `proof/proof.mjs` can fail: run it against the module with the reference rule
 *   removed and require a non-zero exit with the reference rows red. A proof that only ever
 *   passed proves nothing.
 *
 *   A new plugin has no pre-fix commit to take from git, so the control is the rule itself:
 *   the one return that substitutes the reference line is replaced by `return decision`.
 *   Detection still runs, so the rows about untouched results must stay green while every
 *   row that expects a line goes red. If that substitution cannot be made, the control
 *   refuses to run (exit 2) instead of becoming a second green proof.
 *
 * INPUTS
 *   None.
 * OUTPUTS
 *   The failing summary and red rows, then `read-once negative control: PASS|FAIL`. Exit 0
 *   when the rule-less module was caught, 1 when the proof passed on it, 2 on a missing
 *   substitution. The temporary copy lives under `proof/.negative-control-<pid>` inside the
 *   kit and is removed before exit.
 * KEYWORDS
 *   read-once, negative control, red-first, proof, reference line, tools/post-execute
 * ACCEPTS: NONE
 * PROOF: node plugins/read-once/proof/negative-control.mjs
 */

import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const pluginDir = dirname(here)
const kitRoot = dirname(dirname(pluginDir))

/** The one return that turns a detected repeat into the reference line. */
const RULE = "  return { ...decision, content: [{ type: 'text', text: reference }] }"

/** Rows that must be red when the rule is removed: every one that expects a line. */
const REQUIRED_RED = [
  'second read of the same path and content — one reference line, not the body',
  'the full text at the path in the line is the first read, byte for byte',
  'third read — the same line, and no second spill file',
  'a changed file is read, not linked; its repeat links the new text',
  'the repeated window is linked, and the linked text is that window',
  'the newest path is still remembered and linked',
]

const source = readFileSync(join(pluginDir, 'read-once.mjs'), 'utf8')
const occurrences = source.split(RULE).length - 1
if (occurrences !== 1) {
  console.error('negative control: expected exactly one reference return, found ' + occurrences + '; the control cannot be built')
  process.exit(2)
}
const patched = source.replace(RULE, '  return decision')

/** Run a command, returning its stdout and exit status without throwing. */
function run(file, args) {
  const result = spawnSync(file, args, { cwd: kitRoot, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  if (result.error !== undefined && result.error !== null) throw result.error
  return { status: result.status ?? 1, stdout: result.stdout ?? '', stderr: result.stderr ?? '' }
}

const scratch = join(here, '.negative-control-' + process.pid)
try {
  mkdirSync(join(scratch, 'proof'), { recursive: true })
  writeFileSync(join(scratch, 'read-once.mjs'), patched)
  copyFileSync(join(here, 'proof.mjs'), join(scratch, 'proof', 'proof.mjs'))
  const proof = run(process.execPath, [join(scratch, 'proof', 'proof.mjs')])
  const rows = proof.stdout
    .split('\n')
    .filter((line) => /  (PASS|FAIL) /.test(line) && !line.startsWith('read-once proof:'))
  const red = rows.filter((line) => /  FAIL /.test(line))
  const summary = proof.stdout.split('\n').find((line) => line.startsWith('read-once proof:')) ?? 'no summary line'
  console.log('rule removed: ' + occurrences + ' reference return replaced by return decision')
  console.log(summary + ' -> exit ' + proof.status + '; ' + red.length + ' red row(s) of ' + rows.length)
  for (const line of red) console.log('  FAIL ' + line.split(/  FAIL /)[0].trim())
  if (rows.length === 0) {
    console.log('the rule-less module did not even print a table; its stderr:')
    for (const line of proof.stderr.trim().split('\n').slice(0, 6)) console.log('  ' + line)
  }
  const missing = REQUIRED_RED.filter((scenario) => !red.some((line) => line.startsWith(scenario)))
  if (proof.status !== 0 && missing.length === 0) {
    console.log('read-once negative control: PASS — the rule-less module is caught by the reference rows')
    process.exitCode = 0
  } else {
    console.log('read-once negative control: FAIL — exit ' + proof.status + ', missing red row(s): ' + (missing.join(' | ') || 'none'))
    process.exitCode = 1
  }
} finally {
  rmSync(scratch, { recursive: true, force: true })
}
