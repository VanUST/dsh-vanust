import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { DRIVER, KIT, OLD_FILES, PRE_FIX_MODULE, RUN_PROBE, SCRATCH } from './context.mjs'


/**
 * The commit the pre-fix modules are read from: the parent of the commit that ADDED the
 * acceptance gate. It is resolved from history on every run because HEAD stops being the
 * pre-fix tree the moment the gate is committed: on a clean checkout HEAD and this tree are the
 * same code, the collected tree is missing the gate's own module, and the red half silently
 * becomes a copy of the green half. A shallow clone has no adding commit, so the resolution
 * refuses loudly instead of pretending the two trees differ.
 */
function preFixRef() {
  const added = spawnSync('git', ['-C', KIT, 'log', '--diff-filter=A', '--format=%H', '-1', '--', PRE_FIX_MODULE], { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 })
  const sha = String(added.stdout ?? '').trim()
  if (added.status !== 0 || sha === '') {
    throw new Error(`cannot resolve the pre-fix commit: no commit in this clone added ${PRE_FIX_MODULE} (a shallow clone has no such history)`)
  }
  const parent = spawnSync('git', ['-C', KIT, 'rev-parse', `${sha}^`], { encoding: 'utf8' })
  const ref = String(parent.stdout ?? '').trim()
  if (parent.status !== 0 || ref === '') throw new Error(`cannot resolve the parent of ${sha} (the commit that added ${PRE_FIX_MODULE})`)
  return ref
}

/** The pre-fix module tree: the files above, exactly as the pre-fix commit has them. */
function oldTree(ref) {
  const root = join(SCRATCH, `pre-fix-${process.pid}`)
  for (const file of OLD_FILES) {
    const shown = spawnSync('git', ['-C', KIT, 'show', `${ref}:${file}`], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
    if (shown.status !== 0) {
      throw new Error(`could not read ${file} from the pre-fix commit ${ref}: ${String(shown.stderr ?? '').trim() || 'git show failed'}`)
    }
    const target = join(root, file)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, shown.stdout, 'utf8')
  }
  return root
}

async function load(treeRoot) {
  const testCases = await import(pathToFileURL(join(treeRoot, 'plugins/test-cases/test-cases.mjs')).href)
  const taskboard = await import(pathToFileURL(join(treeRoot, 'plugins/taskboard/taskboard.mjs')).href)
  return { name: treeRoot === KIT ? 'new' : 'pre-fix', createTools: testCases.createTools, gateForTask: testCases.gateForTask, apply: taskboard.apply }
}

/**
 * One workspace with a probe test file, a task row and the two plugins wired the way the host
 * wires them: the taskboard reads the `cases` service on close, and that service is this tree's
 * `gateForTask`.
 */
function harness(tree) {
  const cwd = mkdtempSync(join(tmpdir(), 'iv-proof-'))
  mkdirSync(join(cwd, '.dsh'), { recursive: true })
  writeFileSync(join(cwd, 'probe.mjs'), DRIVER, 'utf8')
  writeFileSync(join(cwd, 'run-probe.mjs'), RUN_PROBE, 'utf8')
  const tools = tree.createTools({ dir: 'docs/cases' }, { presetFor: (agent) => agent?.session?.header?.agentPreset })
  const cases = {
    gateForTask: (dir, taskId, context) => tree.gateForTask(dir, taskId, { dir: 'docs/cases', ...(context ?? {}) }),
  }
  const registry = new Map()
  const ctx = {
    logger: { warn() {}, info() {} },
    provide(name, value) { registry.set(name, value); return value },
    effect(fn) { fn(); return () => {} },
    on() {},
    get(name) { return name === 'cases' ? cases : undefined },
    tools: { register() { return () => {} } },
    commands: { register() { return () => {} } },
  }
  tree.apply(ctx, { file: join(cwd, '.dsh', 'taskboard.json'), linksFile: join(cwd, 'links.json'), lockWaitMs: 1000 })
  return { cwd, tools, board: registry.get('taskboard') }
}

const session = (cwd, preset) => ({ agent: { session: { id: `sess-${preset}`, header: { cwd, agentPreset: preset } } }, actor: 'agent' })

/**
 * The row as a library written before the link existed: no `caseIds` field at all, so the case
 * library falls back to its scan by `linkedTaskId`. That is the only shape where the broad scan
 * still runs, and the shape these scenarios are about.
 */
function asLegacyRow(h, taskId) {
  const boardPath = join(h.cwd, '.dsh', 'taskboard.json')
  const board = JSON.parse(readFileSync(boardPath, 'utf8'))
  for (const entry of board.tasks ?? []) if (entry.id === taskId) delete entry.caseIds
  writeFileSync(boardPath, `${JSON.stringify(board, null, 2)}\n`, 'utf8')
}

/** A row for BACKEND, moved to review with a result so the only thing left is the close. */
function task(h) {
  const created = h.board.create(h.cwd, {
    title: 'The change under test',
    role: 'BACKEND',
    preset: 'backend',
    chatId: 'chat-1',
  })
  if (created === undefined || created.ok === false || typeof created.id !== 'string') {
    throw new Error(`the task row could not be created: ${JSON.stringify(created)}`)
  }
  const moved = h.board.update(h.cwd, {
    id: created.id,
    expectedRevision: created.revision,
    chatId: 'chat-1',
    patch: { status: 'review', result: { summary: 'the change is in', evidence: ['node --test x'] } },
  })
  if (moved === undefined || moved.ok === false) {
    throw new Error(`the task row could not move to review: ${JSON.stringify(moved)}`)
  }
  return moved.task ?? created
}

async function recordCase(h, taskId, preset, title) {
  const created = await h.tools.case_record.execute({
    human: { what: 'проверка независимости', why: 'кейс должен быть записан', status: 'проверено', fromYou: 'ничего' },
    title,
    requirement: 'The probe reports the expected outcome',
    expected: 'the probe exits 0 and writes its summary',
    automated: true,
    testPath: 'run-probe.mjs',
    runCommand: 'node run-probe.mjs',
    reqId: 'REQ-900',
    // The role label is the caller's own preset: an agent cannot write a case as somebody else.
    authorRole: preset,
    linkedTaskId: taskId,
    // An automated acceptance case must name the product surface its test exercises.
    surfaceFiles: ['probe.mjs'],
    // P1: the claim the tester states, and the source that makes the scenario real.
    failsWhen: 'the probe reports success without writing its summary',
    trigger: 'a plain run of the probe with no arguments',
    oracle: 'the requirement: the probe exits 0 AND its summary exists',
    realism: 'the bug report that a silent success shipped once',
    realismReviewedBy: 'reviewer',
    realismReviewedAt: '2026-01-01T00:00:00.000Z',
    negativeControl: 'break',
  }, session(h.cwd, preset))
  if (created.ok !== true) throw new Error(`case_record refused: ${JSON.stringify(created)}`)
  // The row names its case (the host links it through the taskboard service; here the scenario
  // does it explicitly, because the proof builds the two plugins by hand).
  const current = h.board.get(h.cwd, taskId)
  const ids = current !== null && Array.isArray(current?.caseIds) ? current.caseIds : []
  if (current !== null && !ids.includes(created.case.id)) {
    const linked = h.board.update(h.cwd, { id: taskId, expectedRevision: current.revision, chatId: 'chat-1', patch: { caseIds: [...ids, created.case.id] } })
    if (linked === undefined || linked.ok === false) throw new Error(`the case could not be linked to the row: ${JSON.stringify(linked)}`)
  }
  return created.case
}

function close(h, id) {
  return h.board.close(h.cwd, {
    id,
    chatId: 'chat-1',
    parentSessionId: 'root',
    result: { summary: 'accepted', evidence: ['node --test probe.mjs'] },
  })
}

/** What the close decided, in one line of evidence. */
function verdictOf(closed) {
  if (closed !== null && closed.ok === true) return { accepted: true, code: 'closed', detail: 'the task closed' }
  const blockers = Array.isArray(closed?.blockers)
    ? closed.blockers.map((entry) => `${entry.id}:${(entry.reasons ?? [entry.reason]).filter(Boolean).join('+')}`).join(', ')
    : ''
  return {
    accepted: false,
    code: String(closed?.code ?? 'refused'),
    detail: [closed?.code, blockers].filter(Boolean).join(' '),
    message: typeof closed?.message === 'string' ? closed.message : '',
  }
}


export { preFixRef, oldTree, load, harness, session, asLegacyRow, task, recordCase, close, verdictOf }
