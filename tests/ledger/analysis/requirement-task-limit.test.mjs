/*
PROOF: a requirement that already carries more than ten tasks refuses a new delegation
Behavior: the delegation gate counts the tasks in the Analysis Record's own trace
  (requirements[].trace[].tasks), not the board: a named requirement with eleven traced tasks
  is refused with requirement_task_limit, and the refusal names the requirement, the count, the
  limit and the three exits (a new requirement with capability + newRequirementWhy, a narrower
  requirement, the owner's waiver). Ten traced tasks pass, another requirement passes, and the
  owner's waiver {reason, by: "human"} removes the refusal; a malformed waiver is refused with
  waiver_required. The refusal writes nothing to the record.
Fails when: a new task is attached to a shelf requirement (the shape the owner named: 63 tasks
  on R1), the count is taken from the board or a hardcoded literal instead of the trace, the
  boundary is off by one (ten must pass), or any agent can waive the rule.
Production path: scripts/ledger/analysis/store.mjs (gate, REQUIREMENT_TASK_LIMIT).
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService } from '../../../scripts/ledger/analysis/store.mjs'

/** The threshold the owner named: more than ten traced tasks is a shelf (the test is the spec). */
const LIMIT = 10

const HUMAN = { what: 'проверка поведения', why: 'нужен человеческий слой', status: 'проверено', fromYou: 'ничего' }
const INITIATIVE = 'shelf'

const tasksOf = (count) => Array.from({ length: count }, (_, at) => ({ taskId: 'TASK-' + String(at + 1).padStart(2, '0'), evidence: [] }))
const requirement = (id, capability) => ({
  id,
  kind: 'FR',
  text: capability,
  acceptance: ['the capability works'],
  capability,
  status: 'planned',
  criteria: [{ id: 'AC-' + id, text: 'the capability works' }],
})

/** One ready record: R-SHELF has 11 traced tasks, R-TEN has 10, R-OTHER has 2. */
async function workspace() {
  const cwd = await mkdtemp(join(tmpdir(), 'requirement-task-limit-'))
  await mkdir(join(cwd, 'docs', 'analysis'), { recursive: true })
  const made = await createService({}, { warn() {}, info() {} }).upsert(cwd, {
    human: HUMAN,
    initiative: INITIATIVE,
    patch: {
      title: 'Shelf limit',
      requestedSolution: 'count traced tasks per requirement',
      businessOutcome: { problem: 'one requirement collects every task', outcome: 'new work names its capability', successMetrics: [] },
      process: { current: [{ id: 'P-1', name: 'delegate', actors: ['root'], steps: ['delegate'] }], target: [] },
      architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 'gate', responsibility: 'guard delegation', owner: 'BACKEND', owns: [], dependsOn: [] }] },
      sizing: { class: 'L1', reasons: ['one gate'] },
      requirements: [
        requirement('R-SHELF', 'The owner can see a shelf requirement.'),
        requirement('R-TEN', 'The owner can see a ten-task requirement.'),
        requirement('R-OTHER', 'The owner can see another requirement.'),
      ],
      trace: [
        { requirementId: 'R-SHELF', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: tasksOf(11) },
        { requirementId: 'R-TEN', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: tasksOf(10) },
        { requirementId: 'R-OTHER', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: tasksOf(2) },
      ],
      status: 'ready',
    },
  })
  assert.equal(made.ok, true, JSON.stringify(made))
  // A board with many UNRELATED rows: the gate must not read it. If it did, R-TEN (50 > 10)
  // would be refused here.
  await mkdir(join(cwd, '.dsh'), { recursive: true })
  await writeFile(join(cwd, '.dsh', 'taskboard.json'), JSON.stringify({
    version: 1,
    revision: 1,
    tasks: Array.from({ length: 50 }, (_, at) => ({ id: 'board-' + at, title: 'board ' + at, status: 'review', chatId: 'chat-1' })),
  }) + '\n')
  return { cwd, service: createService({}, { warn() {}, info() {} }) }
}

const gate = (service, cwd, requirementIds, extra = {}) => service.gate(cwd, {
  changeClass: 'L1',
  initiative: INITIATIVE,
  requirementIds,
  ...extra,
})

test('eleven traced tasks refuse a new task and name the count, the requirement and the exits', async () => {
  const { cwd, service } = await workspace()
  const before = await readFile(join(cwd, 'docs', 'analysis', INITIATIVE + '.json'), 'utf8')
  const refused = gate(service, cwd, ['R-SHELF'])
  if (process.env.CASE_NEGATIVE_CONTROL === 'requirement-task-limit') {
    // NEGATIVE CONTROL: the product before this rule answered ok for the shelf requirement, so
    // this assertion fails on the fixed product and proves the checks above can fail.
    assert.equal(refused.ok, true, 'negative control: the shelf requirement was accepted')
  }
  assert.equal(refused.ok, false, JSON.stringify(refused))
  assert.equal(refused.code, 'requirement_task_limit', JSON.stringify(refused))
  assert.deepEqual(refused.requirements, [{ id: 'R-SHELF', tasks: 11 }])
  assert.match(refused.message, /requirement_task_limit/)
  assert.match(refused.message, /"R-SHELF" \(11 traced tasks\)/)
  assert.match(refused.message, new RegExp('limit of ' + LIMIT))
  assert.match(refused.message, /new requirement/i, 'the first exit is a new requirement')
  assert.match(refused.message, /capability and newRequirementWhy/)
  assert.match(refused.message, /narrower requirement/i, 'the second exit is a narrower requirement')
  assert.match(refused.message, /waiver \{reason, by: "human"\}/, 'the third exit is the owner waiver')
  assert.equal(refused.rev, 1)
  // THE REFUSAL WRITES NOTHING: the record bytes and the revision are the ones read before.
  const after = await readFile(join(cwd, 'docs', 'analysis', INITIATIVE + '.json'), 'utf8')
  assert.equal(after, before)
  assert.equal(createHash('sha256').update(after).digest('hex'), createHash('sha256').update(before).digest('hex'))
})

test('ten traced tasks pass, another requirement passes, and the board is not the counter', async () => {
  const { cwd, service } = await workspace()
  const ten = gate(service, cwd, ['R-TEN'])
  assert.equal(ten.ok, true, JSON.stringify(ten))
  const other = gate(service, cwd, ['R-OTHER'])
  assert.equal(other.ok, true, JSON.stringify(other))
  // The board holds 50 rows; the count above is the record's trace, so ten still passes.
  const board = JSON.parse(await readFile(join(cwd, '.dsh', 'taskboard.json'), 'utf8'))
  assert.equal(board.tasks.length, 50)
})

test('the owner waiver lifts the refusal and a malformed waiver is refused', async () => {
  const { cwd, service } = await workspace()
  const waived = gate(service, cwd, ['R-SHELF'], { waiver: { reason: 'the owner binds this one delegation to the shelf requirement', by: 'human' } })
  assert.equal(waived.ok, true, JSON.stringify(waived))
  const emptyReason = gate(service, cwd, ['R-SHELF'], { waiver: { reason: '  ', by: 'human' } })
  assert.equal(emptyReason.ok, false, JSON.stringify(emptyReason))
  assert.equal(emptyReason.code, 'waiver_required', JSON.stringify(emptyReason))
  const agent = gate(service, cwd, ['R-SHELF'], { waiver: { reason: 'an agent decided', by: 'agent' } })
  assert.equal(agent.ok, false, JSON.stringify(agent))
  assert.equal(agent.code, 'waiver_required', JSON.stringify(agent))
  // A malformed waiver writes nothing either.
  const record = JSON.parse(await readFile(join(cwd, 'docs', 'analysis', INITIATIVE + '.json'), 'utf8'))
  assert.equal(record.rev, 1)
})
