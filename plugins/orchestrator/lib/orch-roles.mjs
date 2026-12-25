import { CHANGE_CLASSES, CONTRACT_OR_DATA_PATH, computeChangeClass, presetOf } from './orch-policy.mjs'
import { isRootAgent } from './orch-route.mjs'

export const PRESET_IDS = ['architect', 'ux', 'presenter', 'backend', 'devops', 'research', 'gatherer', 'tester', 'docs', 'orchestrator']

/** H12 / ARCH-H-20: the one child preset that runs the board for a root architect. */
export const CHILD_ORCHESTRATOR_PRESET = 'orchestrator'

/**
 * Whether this agent is the ASSIGNED child orchestrator of a root architect.
 *
 * The grant is made from lineage, preset, depth and the parent's preset - never from a role
 * label, so a specialist cannot acquire the delegation tools by calling itself "orchestrator".
 * `isRootAgent` stays strict and is not loosened here.
 */
export function isAssignedChildOrchestrator(agent, ctx) {
  if (isRootAgent(agent)) return false
  const header = agent?.session?.header
  const depth = Number(header?.delegationDepth)
  if (!Number.isFinite(depth) || depth !== 1) return false
  let preset
  try { preset = presetOf(agent, ctx) } catch { preset = undefined }
  if (preset !== CHILD_ORCHESTRATOR_PRESET) return false
  const parentId = typeof header?.parentSession === 'string' ? header.parentSession : ''
  if (parentId === '') return false
  let parent
  try { parent = ctx?.get?.('agents')?.get?.(parentId) } catch { parent = undefined }
  if (parent === undefined || parent === null) return false
  if (!isRootAgent(parent)) return false
  let parentPreset
  try { parentPreset = presetOf(parent, ctx) } catch { parentPreset = undefined }
  return parentPreset === 'architect'
}

/** The root chat's session id, followed from the header chain (a child's parent.id is not it). */
export function rootChatIdOf(agent, ctx) {
  const header = agent?.session?.header
  const own = typeof header?.id === 'string' && header.id !== '' ? header.id : (typeof agent?.id === 'string' ? agent.id : '')
  if (own === '') return ''
  let id = own
  let cursor = header
  let agents
  try { agents = ctx?.get?.('agents') } catch { agents = undefined }
  for (let hop = 0; hop < 8; hop += 1) {
    const parent = typeof cursor?.parentSession === 'string' ? cursor.parentSession : ''
    if (parent === '') break
    id = parent
    const parentAgent = typeof agents?.get === 'function' ? agents.get(parent) : undefined
    cursor = parentAgent?.session?.header
    if (cursor === undefined) break
  }
  return id
}

/**
 * E-W4b: what the class of a planned delegation is, before the call is written. Pure: it reads the
 * scope and architectureImpact only, calls the same computeChangeClass the gate calls, and names
 * the paths that drove the answer plus what the call would need. It never touches the board.
 */
export function changeClassPreview(args = {}) {
  const scope = Array.isArray(args.scope)
    ? args.scope.filter((entry) => typeof entry === 'string').map((entry) => entry.trim()).filter((entry) => entry !== '')
    : []
  const architectureImpact = args.architectureImpact === true
  const computedClass = computeChangeClass({ scope: args.scope, architectureImpact })
  const drivers = computedClass === 'L2'
    ? scope.filter((entry) => CONTRACT_OR_DATA_PATH.some((pattern) => pattern.test(entry.replace(/^\/+/, ''))))
    : computedClass === 'L0' ? scope.slice(0, 1) : scope
  const weight = Object.fromEntries(CHANGE_CLASSES.map((klass, index) => [klass, index]))
  const declared = typeof args.changeClass === 'string' ? args.changeClass : ''
  return {
    class: computedClass,
    acceptedChangeClass: computedClass,
    drivers,
    reasons: [
      ...(architectureImpact ? ['architectureImpact: true is an L2 signal by itself'] : []),
      ...(computedClass === 'L2'
        ? ['the scope touches a contract, the architecture or data']
        : computedClass === 'L0'
          ? ['a single local file with no contract or data change']
          : ['contained work: more than one file, a directory, or a path-less scope']),
    ],
    requires: computedClass === 'L2'
      ? ['an Analysis Record (analysisId or initiative)', ...(architectureImpact ? ['the architect decision for the architecture change'] : [])]
      : computedClass === 'L1' ? ['an Analysis Record (analysisId or initiative)'] : [],
    ...(declared === '' ? {} : { declared, acceptedDeclaration: { changeClass: computedClass }, wouldRefuse: (weight[declared] ?? 0) < weight[computedClass] }),
    writes: 'none: classPreview creates no task and starts no child',
  }
}

/** Role spellings that denote one of the nine child compositions. Keys are normalizedRole() output. */
export const ROLE_PRESETS = {
  // H12: the assigned child orchestrator. Only the root architect may start it; the
  // guard in delegate_task refuses every other caller. The root policy preset is the same
  // 'orchestrator' preset, distinguished by lineage and depth, not by its label.
  orchestrator: 'orchestrator',
  childorchestrator: 'orchestrator',
  orchestratorchild: 'orchestrator',
  suborchestrator: 'orchestrator',
  // The system designer on the expensive route. `architect` is a role NAME; the profession the
  // owner calls "системный дизайнер" is this preset. `designer` stays UX/UI: an interface
  // designer and a system designer are different jobs with different tools.
  architect: 'architect',
  systemdesigner: 'architect',
  systemarchitect: 'architect',
  ux: 'ux',
  ui: 'ux',
  uxui: 'ux',
  design: 'ux',
  designer: 'ux',
  // The visual storyteller. `presentation` and `slides` are what a person calls the
  // work; `presenter` and `deck` are what the seat is called. `designer` stays UX/UI:
  // designing an explanation is not designing an interface.
  presenter: 'presenter',
  presentation: 'presenter',
  presentationmaker: 'presenter',
  slides: 'presenter',
  deck: 'presenter',
  visualization: 'presenter',
  backend: 'backend',
  backenddev: 'backend',
  server: 'backend',
  api: 'backend',
  // DEVOPS owns the running deployment: start/stop, the dev/prod version, rollback and
  // cleanup. The spellings are what a person writes for that job; `engineer` and `ops`
  // alone stay unclaimed because they name no tool set without a deployment.
  devops: 'devops',
  devop: 'devops',
  deployment: 'devops',
  deploy: 'devops',
  runtime: 'devops',
  release: 'devops',
  rollout: 'devops',
  ops: 'devops',
  operations: 'devops',
  sre: 'devops',
  research: 'research',
  researcher: 'research',
  researchfirst: 'research',
  context: 'gatherer',
  gatherer: 'gatherer',
  contextgatherer: 'gatherer',
  // THE CRITIC SEAT IS MERGED INTO TESTER (R-SEAT): the old spellings still resolve, to the one
  // acceptance seat, so a delegation that says CRITIC lands on the seat that does that job.
  critic: 'tester',
  criticgeneral: 'tester',
  generalcritic: 'tester',
  // TESTER is the single acceptance seat: it writes the case, measures the wrong-product red and
  // the green, and attacks a running behaviour on a disposable copy. QA and "test" are what a person calls it.
  qa: 'tester',
  tester: 'tester',
  test: 'tester',
  docs: 'docs',
  doc: 'docs',
  documentation: 'docs',
  documenter: 'docs',
  docssteward: 'docs',
}

/** The preset a role name denotes, or undefined when it denotes none of the ten. */
export function presetForRole(role) {
  return ROLE_PRESETS[normalizeRole(role)]
}


/** Collapse a role name to letters and digits, so BACKEND, Backend and back-end meet. */
export function normalizeRole(value) {
  return String(value ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '')
}

/**
 * Whether two role names denote the same specialty.
 *
 * Deliberately narrow: equality after normalization, or a containment where the shorter
 * name is at least four characters. `BACKEND` therefore catches `BACKEND-SAM`, while
 * `UI` stays distinct from `UX/UI`. Anything fuzzier would refuse legitimate new roles,
 * and a refused delegation is worse than a duplicated one.
 */
export function roleMatches(left, right) {
  const a = normalizeRole(left)
  const b = normalizeRole(right)
  if (a === '' || b === '') return false
  if (a === b) return true
  const [short, long] = a.length <= b.length ? [a, b] : [b, a]
  return short.length >= 4 && long.includes(short)
}

/**
 * Render the roles this workspace already has, for the root agent's prompt.
 *
 * WHY IN THE PROMPT AND NOT ONLY IN AN ERROR. A new chat starts without the ledger in
 * context, so the model invents AUDIT where BACKEND already exists; refusing later is a
 * correction, listing first is a choice. The section is a provider, so the list is read
 * at assembly time and a role created a minute ago appears on the next turn.
 *
 * WHY THE CHAT SPLITS THE LIST. A specialist session is a direct child of the chat that
 * started it, so a row from another chat is a NAME the new chat may reuse, not a session it
 * can continue - offering it as reusable is what made a new chat aim a brief at an
 * unreachable child. The name stays visible (inventing BACKEND-SAM beside BACKEND is the
 * failure the catalog exists to prevent), but it sits under "earlier chats" with the rule
 * stated, and the tasks it did stay readable as history.
 *
 * @param agents - Role rows from the taskboard (already annotated).
 * @param options - `{ chatId, limit }`; a number is accepted as the old `limit` argument.
 * @returns The catalog markdown for one chat's policy section.
 */
export function renderRoleCatalog(agents, options = {}) {
  const opts = typeof options === 'number' ? { limit: options } : (options ?? {})
  const chatId = typeof opts.chatId === 'string' ? opts.chatId : ''
  const limit = Number.isSafeInteger(opts.limit) && opts.limit > 0 ? opts.limit : 24
  const rows = Array.isArray(agents) ? agents.filter((agent) => agent !== null && typeof agent === 'object' && typeof agent.role === 'string') : []
  if (rows.length === 0) return '## Roles already in this workspace\n\nNone yet. The first delegation creates one.'
  // A ROLE IS A (NAME, PRESET) PAIR. The old catalog printed one line per row, so a name with
  // two presets looked like two roles (AUDIT [reviewer] and AUDIT [critic]) and a name written
  // twice looked like two specialists. One line per pair, and a name whose pairs disagree is
  // called out as ambiguous instead of being offered for reuse.
  const ownerOf = (agent) => (typeof agent.chatSessionId === 'string' ? agent.chatSessionId : '')
  const scoped = (agent) => chatId !== '' && ownerOf(agent) === chatId
  // ONE SEEN-SET PER SECTION. The same (name, preset) is ONE line in this chat and ANOTHER
  // line under earlier chats - the two rows are two specialists, and deduping across the
  // heading boundary would hide this chat's own row behind somebody else's.
  const seenMine = new Set()
  const seenElsewhere = new Set()
  const mine = []
  const elsewhere = []
  const legacy = []
  const presets = new Map()
  for (const agent of rows) {
    const preset = typeof agent.preset === 'string' ? agent.preset.trim() : ''
    const key = `${normalizeRole(agent.role)}|${preset}`
    const foreign = chatId !== '' && !scoped(agent)
    const seen = foreign ? seenElsewhere : seenMine
    if (seen.has(key)) continue
    seen.add(key)
    // A row with NO recorded owner predates chat scoping: it is history here, but calling it
    // "another chat" would be a claim the ledger cannot support.
    const line = agentLine(agent, preset, foreign && ownerOf(agent) !== '' ? { foreign: true } : {})
    if (preset === '') { legacy.push(line); continue }
    if (foreign) { elsewhere.push(line); continue }
    const label = normalizeRole(agent.role)
    presets.set(label, new Set([...(presets.get(label) ?? []), preset]))
    mine.push(line)
  }
  const ambiguous = [...presets].filter(([, set]) => set.size > 1).map(([label]) => {
    const names = rows.filter((agent) => normalizeRole(agent.role) === label && (chatId === '' || scoped(agent)))
    return names[0].role
  })
  const heading = chatId === '' ? '## Roles already in this workspace' : '## Roles in this chat'
  const intro = chatId === ''
    ? 'Reuse one of these exact names. A new role is for a NEW domain, not for the same work in a new chat.'
    : 'Their specialist sessions belong to THIS chat, so a delegation here continues them. Reuse one of these exact names. A new role is for a NEW domain, not for the same work in a new chat.'
  const sections = [[heading, '', intro, '', ...(mine.length > 0 ? mine.slice(0, limit) : ['None yet in this chat. The first delegation here creates one.'])]]
  if (ambiguous.length > 0) {
    sections[0].push(
      '',
      `A name with two presets is ambiguous - ${ambiguous.map((name) => `"${name}"`).join(', ')}. Split it: ARCHITECT judges a change, TESTER measures and attacks a running behaviour; pass \`preset\` only for a genuinely new specialty.`,
    )
  }
  if (elsewhere.length > 0) {
    // A NAME, NOT A SESSION. These rows are the workspace's history: their children are
    // direct children of OTHER chats and cannot be messaged from here. Delegating one of
    // these names starts a fresh child with that name and preset; the old tasks stay as
    // history for the human and for carry-forward.
    sections.push([
      '## Roles from earlier chats (history - their session is not reusable)',
      '',
      'These specialists belong to other chats. The subagent runtime only delivers to a direct child, so the session behind a row here cannot be continued from this chat: delegating one of these exact names starts a FRESH child with that name and preset, and their tasks remain readable as history.',
      '',
      ...elsewhere.slice(0, limit),
    ])
  }
  if (legacy.length > 0) {
    // HISTORY, NOT A TARGET. A row without a preset predates the roster: its child ran on a
    // composition the ledger cannot name, so reusing the session would run a new brief on an
    // unknown tool set. The tasks stay under the old name; the NAME is not offered again.
    sections.push(['## Legacy roles (history only - do not reuse)', '', 'These roles predate role presets, so their child\'s tool set is unknown. Keep their tasks as history and name new work with one of the roles above; a legacy row in THIS chat is refused without forceRole.', '', ...legacy.slice(0, limit)])
  }
  return sections.map((lines) => lines.join('\n')).join('\n\n')
}

/** One catalog line: the name, its preset, what it did and whether it can be reused. */
export function agentLine(agent, preset, options = {}) {
  const count = Number.isSafeInteger(agent.taskCount) ? agent.taskCount : 0
  const generation = Number.isSafeInteger(agent.generation) && agent.generation > 1 ? `, generation ${agent.generation}` : ''
  const status = typeof agent.status === 'string' ? agent.status : 'unknown'
  // `another chat` is the honest scope marker: the session behind that row is not reachable
  // from the chat reading the catalog, however sleepable it looks.
  const scope = options?.foreign === true ? ', another chat' : ''
  const flag = agent.conflict === true ? ', NAME COLLIDES - one of two rows' : agent.legacy === true ? ', no preset - not reusable' : ''
  return `- ${agent.role}${preset === '' ? '' : ` [${preset}]`} - ${count} task${count === 1 ? '' : 's'}, ${status}${generation}${scope}${flag}`
}

/**
 * Render what a re-created specialist inherits from the role's earlier work.
 *
 * A specialist session dies with the chat that created it, so the next chat's child is a
 * stranger. The taskboard is the only thing that survives, so the brief carries the
 * outcome of the role's last tasks - and says plainly that the code must be re-read,
 * because a summary is a claim about the past, not a reading of the present.
 */
export function renderCarryForward(tasks, role, limit = 1400) {
  const rows = Array.isArray(tasks) ? tasks.filter((task) => task !== null && typeof task === 'object' && roleMatches(task.role ?? '', role)) : []
  if (rows.length === 0) return ''
  const recent = [...rows]
    .sort((a, b) => String(b.updatedAt ?? '').localeCompare(String(a.updatedAt ?? '')))
    .slice(0, 3)
  const lines = recent.map((task) => {
    const summary = typeof task.result?.summary === 'string' ? task.result.summary.trim().replace(/\s+/g, ' ') : ''
    const head = `- ${task.id} \"${(task.title ?? '').slice(0, 90)}\" (${task.status ?? 'unknown'}, ${String(task.updatedAt ?? '').slice(0, 10)})`
    return summary === '' ? head : `${head}: ${summary.slice(0, 260)}`
  })
  const text = [
    '## What this role already knows (from earlier chats)',
    '',
    'Its previous session is gone. This is what the role finished, so do not redo it and do not assume it still holds - re-read the code first.',
    '',
    ...lines,
  ].join('\n')
  return text.length <= limit ? text : `${text.slice(0, limit - 80)}\n\n[Carried context truncated; the taskboard holds the rest.]`
}

/** Whole days since an ISO timestamp, for the debt line. */
export function ageDays(value) {
  const at = Date.parse(String(value ?? ''))
  if (Number.isNaN(at)) return 'unknown'
  const days = Math.floor((Date.now() - at) / 86400000)
  return days < 1 ? 'today' : `${days}d`
}

/**
 * Render the debt a fresh chat should see before it adds work.
 *
 * WHY. Measured in ~/tasks/3d (2026-10-30): seven of twelve tasks sat in review for
 * four days because the chats that produced them ended and nobody accepted, and one
 * task was `ready` with a role and no child - a delegation that never started, with no
 * trace beyond its own creation. Nothing surfaced either to the next chat. `active` with
 * no child is NOT debt: that is a task the root is doing itself, by policy.
 */
export function renderBoardDebt(tasks, limit = 600) {
  const rows = Array.isArray(tasks) ? tasks.filter((task) => task !== null && typeof task === 'object') : []
  const review = rows.filter((task) => task.status === 'review')
  // `proposed` and `ready` were merged into `open`; the ledger maps them on read, so a row
  // written before the merge is still caught here.
  const notStarted = (task) => task.status === 'open' || task.status === 'proposed' || task.status === 'ready'
  const stalled = rows.filter((task) => notStarted(task) && typeof task.role === 'string' && task.role !== '' && (task.childSessionIds ?? []).length === 0)
  if (review.length === 0 && stalled.length === 0) return ''
  const lines = ['## Board debt', '']
  if (review.length > 0) {
    const oldest = review.map((task) => task.updatedAt ?? task.createdAt ?? '').sort()[0]
    lines.push(`- ${review.length} task${review.length === 1 ? '' : 's'} in review, oldest ${ageDays(oldest)}. Accept, reopen or cancel them before adding more: they are waiting on this workspace, not on the chat that created them.`)
  }
  if (stalled.length > 0) {
    const shown = stalled.slice(0, 4).map((task) => `${task.id} \"${String(task.title ?? '').slice(0, 50)}\"`).join(', ')
    lines.push(`- ${stalled.length} task${stalled.length === 1 ? '' : 's'} ready with a role and no child: the delegation never started. Attach it with delegate_task(taskId: ...) instead of opening a second task: ${shown}`)
  }
  const text = lines.join('\n')
  return text.length <= limit ? text : `${text.slice(0, limit - 70)}\n[More debt on the board; task_list lists it.]`
}
/**
 * Freeze a rendered prompt block until the next turn starts.
 *
 * WHY. The role catalog and the board debt are read from the live ledger, so every
 * task_create, task_update, task_close and delegate_task inside a turn changes their
 * text. The harness turns a changed section into a new system message, and a provider
 * that caches the prompt prefix re-bills everything from the first changed byte. Measured
 * on `kimi-coding` (2026-11-09, session df8c3329, 59 steps, 200-310K-token context):
 * 19 of the 20 steps that carried a changed system prompt came back with cacheRead=1792,
 * while untouched steps read 96K-313K from cache - 4.6M of that session's 5.0M fresh
 * input, and a 5-hour quota gone in eight minutes. One render per turn keeps the prefix
 * byte-identical for every step of the turn; the ledger is still re-read before the
 * next turn's first step, so a role or a review count changed a minute ago is visible
 * then.
 *
 * @param render - Reads the ledger and returns the block text.
 * @returns `text()` for the prompt section and `freeze()` to call at a turn boundary.
 */
export function freezePerTurn(render) {
  let text = null
  return {
    /** The block for this turn, rendered on first use after the last freeze. */
    text() {
      if (text === null) text = render()
      return text
    },
    /** Drop the memo so the next `text()` re-reads the ledger. */
    freeze() {
      text = null
    },
  }
}

