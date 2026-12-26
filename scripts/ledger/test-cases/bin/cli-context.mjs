/**
 * PURPOSE
 *   Shared state and output helpers for the test-cases CLI: parsed arguments, the workspace and library paths, and the human/JSON writers.
 *
 * INPUTS
 *   process.argv, the workspace and docs/cases paths; nothing else.
 * OUTPUTS
 *   The parsed options, resolved workspace/dir, json flag, usage text, fail(code, message) (exit 2) and say(value).
 * KEYWORDS
 *   cases CLI context, argument parsing, JSON output, exit 2
 * ACCEPTS: R-CHAIN
 * PROOF: none
 */
import { libraryDir } from '../lib/store.mjs'

function usage() {
  return `Usage:
  node scripts/ledger/test-cases/bin/cases.mjs list  [--status s] [--tag t] [--automated] [--json]
  node scripts/ledger/test-cases/bin/cases.mjs run   --id <case> [--runs 1..5] [--timeout ms] [--set-baseline] [--json]
  node scripts/ledger/test-cases/bin/cases.mjs run   --id <case> --red --control <name> [--json]
  node scripts/ledger/test-cases/bin/cases.mjs suite [--tag t] [--kind k] [--status s] [--runs 1..5] [--json]
  node scripts/ledger/test-cases/bin/cases.mjs gate  (--task <taskId> | --id <case>) [--implementer <preset>] [--board <path>] [--json]
  node scripts/ledger/test-cases/bin/cases.mjs audit [--json]
  node scripts/ledger/test-cases/bin/cases.mjs deprecate --id <case> --reason <text> [--json]

Common: --workspace <dir> (default cwd), --dir <library> (default docs/cases).`
}

function parseArgs(argv) {
  const options = { _: [] }
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index]
    if (!token.startsWith('--')) { options._.push(token); continue }
    const name = token.slice(2)
    const next = argv[index + 1]
    if (next === undefined || next.startsWith('--')) { options[name] = true; continue }
    options[name] = next
    index += 1
  }
  return options
}

const options = parseArgs(process.argv.slice(2))
const workspace = typeof options.workspace === 'string' ? options.workspace : process.cwd()
const dir = libraryDir(workspace, { dir: typeof options.dir === 'string' ? options.dir : 'docs/cases' })
const json = options.json === true
const now = () => new Date().toISOString()
const runId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

function fail(code, message, extra = {}) {
  if (json) process.stdout.write(`${JSON.stringify({ ok: false, code, message, ...extra })}\n`)
  else process.stderr.write(`cases: ${code}: ${message}\n`)
  process.exit(2)
}

function say(value) {
  process.stdout.write(`${json ? JSON.stringify(value) : value}\n`)
}

export { usage, parseArgs, options, workspace, dir, json, now, runId, fail, say }
