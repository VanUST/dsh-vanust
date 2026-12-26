/*
PROOF: one refusal sentence per code - the task board renders the case library's sentence.

Behavior: the case library exports REASONS, one sentence per refusal code. The board's close
refusal names each linked case with the sentence for the blocker's code. The driver hands the
board's close gate one blocker per code and compares the rendered sentence with REASONS[code].

Fails when: any code the case library declares renders a different sentence from the board (the
board kept a second copy or lost a code), including REALISM_UNSIGNED, which today is present only
in the case library.

Production path: scripts/ledger/test-cases/lib/acceptance.mjs (REASONS) and scripts/ledger/taskboard/service.mjs
(apply -> hooks.beforeClose -> describeBlocker -> CASE_GATE_REASON).

Run from the tree root:  node tests/w2/refusal-prose.mjs
The CASE_SUMMARY file is written when CASE_SUMMARY is set by the case runner.
*/
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { REASONS } from '../../scripts/ledger/test-cases/lib/acceptance.mjs'
import { bindBoard as apply } from '../../scripts/ledger/taskboard/service.mjs'

const failures = []
const assert = (condition, message) => {
  if (condition !== true) throw new Error(message)
}

const AT = '2026-01-05T00:00:00.000Z'

function board() {
  const dir = mkdtempSync(join(tmpdir(), 'w2-prose-'))
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  const path = join(dir, 'taskboard.json')
  writeFileSync(path, JSON.stringify({
    version: 1,
    revision: 3,
    tasks: [{ id: 'task-1', revision: 1, title: 'work', status: 'review', priority: 'normal', chatId: 'chat-1', createdAt: AT, updatedAt: AT }],
    agents: [],
  }, null, 2) + '\n')
  let current = 'SELF_RUN'
  const cases = {
    gateForTask() {
      return { ok: false, blockers: [{ id: 'probe-case', status: 'verified', reason: current }] }
    },
  }
  const registry = new Map()
  const ctx = {
    logger: { warn() {}, info() {} },
    provide(name, service) { registry.set(name, service); return service },
    effect(fn) { fn(); return () => {} },
    on() {},
    get(name) { return name === 'cases' ? cases : undefined },
    tools: { register() { return () => {} } },
    commands: { register() { return () => {} } },
  }
  apply(ctx, { file: path, linksFile: join(dir, 'links.json'), lockWaitMs: 1000 })
  const service = registry.get('taskboard')
  assert(service !== undefined, 'the taskboard plugin registered no service')
  return {
    setCode(code) { current = code },
    close() {
      return service.close(dir, { id: 'task-1', chatId: 'chat-1', parentSessionId: 'root', result: { summary: 'accepted', evidence: ['node --test x'] } })
    },
  }
}

function sentenceOf(closed) {
  const message = String(closed?.message ?? '')
  const prefix = 'probe-case (verified: '
  const suffix = '); a case closes a task'
  const start = message.indexOf(prefix)
  const end = message.indexOf(suffix, start)
  assert(start >= 0 && end > start, `the refusal does not render the case sentence: ${message}`)
  return message.slice(start + prefix.length, end)
}

function probe(name, body) {
  try {
    const note = body()
    console.log(`ok   ${name}${note === undefined ? '' : ` - ${note}`}`)
    return true
  } catch (error) {
    failures.push({ probe: name, message: error.message })
    console.log(`FAIL ${name} - ${error.message}`)
    return false
  }
}

probe('the case library declares the REALISM_UNSIGNED sentence', () => {
  assert(typeof REASONS === 'object' && REASONS !== null, 'the case library exports no REASONS map')
  assert(typeof REASONS.REALISM_UNSIGNED === 'string' && REASONS.REALISM_UNSIGNED !== '', 'REASONS has no REALISM_UNSIGNED sentence')
  return REASONS.REALISM_UNSIGNED
})

const codes = Object.keys(REASONS)
const differing = []
const harness = board()
for (const code of codes) {
  probe(`the board renders the case library sentence for ${code}`, () => {
    harness.setCode(code)
    const closed = harness.close()
    assert(closed.ok === false, `a blocker with ${code} did not refuse the close`)
    const sentence = sentenceOf(closed)
    if (sentence !== REASONS[code]) {
      differing.push({ code, board: sentence, library: REASONS[code] })
      throw new Error(`board "${sentence}" != library "${REASONS[code]}"`)
    }
    return sentence
  })
}

if (differing.length > 0) {
  console.log('DIFFERING_CODES ' + JSON.stringify(differing.map((entry) => entry.code)))
  for (const entry of differing) console.log(`  ${entry.code}\n    board:   ${entry.board}\n    library: ${entry.library}`)
}

const summary = {
  metrics: { failedProbes: failures.length, probes: codes.length + 1, differingCodes: differing.length },
  coveredCriterionIds: ['AC-1'],
  notes: differing.map((entry) => `${entry.code}: board "${entry.board}" != library "${entry.library}"`).join(' | ').slice(0, 2000),
}
if (typeof process.env.CASE_SUMMARY === 'string' && process.env.CASE_SUMMARY !== '') {
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary), 'utf8')
}
console.log(`CASE_SUMMARY ${JSON.stringify(summary)}`)
process.exit(failures.length === 0 ? 0 : 1)
