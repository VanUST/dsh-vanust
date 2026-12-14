/**
 * PURPOSE
 *   Make the conversation's root agent an orchestrator without replacing the
 *   standard preset. It registers a root-only policy section on `agent/created`,
 *   a child-only specialist section, and a root-only `delegate_task` tool that
 *   creates a task in the taskboard, renders a self-contained brief, starts a
 *   flash child, and links the child id back to the task. The section always
 *   carries the common working policy (batching, speed, one report, a question is
 *   not work); the orchestrator-specific part is added only on POLICY_PRESET.
 *
 * INPUTS
 *   Config (all optional):
 *     provider        subagent provider. Default "spawn".
 *     childProvider   LLM route for the child. Default "deepseek-official".
 *     childModel      model for the child. Default "deepseek-flash".
 *     maxBriefChars   longest rendered brief. Default 20000.
 *     promptSections  false turns the two policy sections off. Default true.
 *
 * OUTPUTS
 *   Scoped prompt sections and one scoped tool per root agent; no global tool,
 *   no service, and no session event of its own (it observes turn/start only to
 *   refresh the policy block once per turn). The task and child link are the taskboard's
 *   durable records. The root tool is removed with the agent, and the sections
 *   are removed with it too. The root policy carries the workspace's existing
 *   roles, read from the ledger once per turn, and one sentence about the session's
 *   actual tool set, taken from the policy owner (`toolFamilies`) and frozen for the
 *   session. The root section always renders the common working policy; the
 *   orchestrator-specific part is rendered only for the preset it describes
 *   (`POLICY_PRESET`), so every other root gets the common part alone.
 *
 * KEYWORDS
 *   orchestrator, delegate_task, task brief, scope, non-scope, flash child,
 *   root policy, specialist policy
 *
 * BEHAVIOUR ON EDGE CASES
 *   - The tool is registered only on a root agent (delegationDepth 0 or absent).
 *     A child cannot recurse through it; the existing depth limit still applies.
 *   - A provider that does not support `agentOptions` gets no model override; the
 *     flash guard is the backstop.
 *   - A brief whose GENERIC tail (required output, standing rules) exceeds `maxBriefChars`
 *     leaves that tail out with a named note; a task CONTRACT (objective, scope, inputs,
 *     acceptance, oracle) that cannot fit is refused `brief_too_long`, never cut.
 *   - A failed child start marks the task blocked with the error as a risk and
 *     rethrows, so the orchestrator sees the failure instead of a silent no-op.
 *   - A taskboard REFUSAL stops the delegation before a child exists: a refused create
 *     (`board_full`) has no row to work on, a refused attach (`stale`, `other_chat`) is not a
 *     task this chat may claim, and the pre-flight note is the first write that proves the
 *     row is ours. Each returns `{ok:false, code, message}` and blocks the row with the code
 *     when the same guard allows it. A refused linkChild after the start interrupts that
 *     child, so a live child never works for a task that does not record it.
 *   - Root detection is the taskboard's lineage rule: depth > 0, a `parentSession` header or
 *     `origin: 'subagent'` all mean CHILD, so a depth-0 subagent never gets the root policy
 *     or `delegate_task`.
 *   - The task is created before the child, so a crash between the two leaves a
 *     task the human can see and retry rather than an invisible child.
 *   - A role name that normalizes to an existing one, or contains it (`BACKEND-SAM`
 *     beside `BACKEND`), is refused BEFORE a task is created, with the existing names
 *     listed. forceRole: true is the escape hatch for a genuinely new domain.
 *   - A specialist session belongs to the chat that created it: the subagent runtime
 *     only delivers to a direct child, so a later chat's message cannot reach it. The
 *     role is resolved from THIS chat's roster row only (findAgent/registerAgent are
 *     chat-scoped), so a foreign sleeping child is never a reuse candidate and never
 *     messaged: the new chat starts its own child, its own row records the chat, the
 *     earlier row keeps its session and history, and the policy catalog lists it as
 *     history. When a session inside the SAME chat is busy or was built on another
 *     composition, the role is re-created with the reason in the result.
 *   - A re-created specialist's brief carries the role's most recent results from the
 *     taskboard, and says the code must be re-read: a summary is a claim about the
 *     past, not a reading of the present.
 *   - delegate_task(taskId) attaches to that task (it must be open, not paused, and
 *     already this role or none) instead of creating a second row for the same work.
 *   - The root policy appends a short board-debt block: tasks parked in review with the
 *     age of the oldest, and `ready` tasks that have a role but no child - a delegation
 *     that never started. `active` with no child is NOT debt: that is inline work.
 *   - The role catalog and the board debt are frozen from the first step of a turn to
 *     the last: a board write mid-turn does not rewrite the system prompt, because on a
 *     caching provider that re-bills the whole conversation from the first changed byte.
 *     The next turn re-reads the ledger, so a role created a minute ago still appears.
 *   - A delegation writes a "Delegating to <role>" note before the child starts, and the
 *     failure path re-reads the task's revision, sets it blocked, and appends a note even
 *     when that update refuses. A task can no longer sit in `ready` saying only "Created".
 */

import { createRequire } from 'node:module'
import { defineTool } from '@deepseek-ai/dsh-tools'
// THE ACTIVATION FORM LIVES IN ONE PLACE (harness-seam.mjs): this file passes the facts of a
// delegation and never names a spec field. Kept re-exported for scripts/dsh-migration-proof.mjs,
// which exercises the two readers without a runtime.
import { activationSpec } from './harness-seam.mjs'
import { deliverWaitMessage, waitForTask, waitValue } from './lib/child-wait.mjs'
import { destructiveToolDenial } from './destructive-guard.mjs'

// The plugin runs in two layouts: the installed profile resolves @cc/dsh-host-kit as a package,
// a checkout resolves the sibling directory. createRequire returns the ESM namespace
// synchronously, so the call sites and the four frozen functions are unchanged.
const hostKit = (() => {
  const load = createRequire(import.meta.url)
  for (const specifier of ['@cc/dsh-host-kit', '../host-kit/index.mjs']) {
    try {
      return load(specifier)
    } catch (error) {
      if (error?.code !== 'MODULE_NOT_FOUND' && error?.code !== 'ERR_MODULE_NOT_FOUND') throw error
    }
  }
  throw new Error('@cc/dsh-host-kit is not installed next to this plugin')
})()
const { presetOf, workingDir } = hostKit
export { activationSpec } from './harness-seam.mjs'

/**
 * The child tool compositions this deployment runs, in roster order. A role names the
 * task; a preset names the tools the child actually gets. They are separate on
 * purpose: the taskboard wants a human-readable specialty ("AUDIT"), while the
 * child's tool list must be one of the registered presets, because isolation that
 * comes from a preset's registrations cannot be talked around by a brief.
 *
 * `tester` is the ONE acceptance seat (R-SEAT): it writes and measures the case and also attacks
 * a RUNNING behaviour on a disposable copy, reporting the smallest reproducible failure with its
 * exact command. The separate `critic` preset is gone; `reviewer` still judges a diff, and a
 * delegation that says AUDIT or CRITIC lands on this seat.
 *
 * `architect` is the system designer on the deployment's expensive route: a small surface
 * (read, the design map, `delegate_task`) and a short context, because every step of that session
 * is paid at that route. It is called rarely — a chat started on it, or one delegated design
 * question — so it is a preset of its own rather than a heavier orchestrator.
 *
 * `gatherer` is reconnaissance: it reads the CURRENT architecture and returns one
 * cited report, so the root designs from a report instead of spending its own context
 * on read/grep calls. It has no write or edit tool, which is what keeps a report from
 * turning into a patch, and that read-only composition is also what makes an
 * Analysis Record unnecessary for it.
 *
 * `audit` used to map to `reviewer`, which made one name mean two jobs: the autolabel board
 * carried `AUDIT [reviewer]` and `AUDIT [critic]`, and the second registration overwrote the
 * first's preset. The name is deliberately NOT in this table any more - a delegation asking
 * for AUDIT is told to choose REVIEWER or CRITIC, and a board that still holds the label keeps
 * it as history (scripts/taskboard-migrate.mjs splits the rows it can still prove).
 */
export const PRESET_IDS = ['architect', 'ux', 'presenter', 'backend', 'devops', 'research', 'gatherer', 'reviewer', 'tester', 'docs']

/**
 * E-W4b: what the class of a planned delegation is, before the call is written. Pure: it reads the
 * scope and architectureImpact only, calls the same computeChangeClass the gate calls, and names
 * the paths that drove the answer plus what the call would need. It never touches the board.
 */
function changeClassPreview(args = {}) {
  const scope = Array.isArray(args.scope)
    ? args.scope.filter((entry) => typeof entry === 'string').map((entry) => entry.trim()).filter((entry) => entry !== '')
    : []
  const architectureImpact = args.architectureImpact === true
  const computedClass = computeChangeClass({ scope: args.scope, architectureImpact })
  const drivers = computedClass === 'L2'
    ? scope.filter((entry) => CONTRACT_OR_DATA_PATH.some((pattern) => pattern.test(entry.replace(/^\/+/, ''))))
    : computedClass === 'L0' ? scope.slice(0, 1) : scope
  const weight = { L0: 0, L1: 1, L2: 2 }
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

/** Role spellings that denote one of the ten child compositions. Keys are normalizedRole() output. */
export const ROLE_PRESETS = {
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
  reviewer: 'reviewer',
  review: 'reviewer',
  // THE CRITIC SEAT IS MERGED INTO TESTER (R-SEAT): the old spellings still resolve, to the one
  // acceptance seat, so a delegation that says CRITIC lands on the seat that does that job.
  critic: 'tester',
  criticgeneral: 'tester',
  generalcritic: 'tester',
  // TESTER is the single acceptance seat: it writes the case, measures the wrong-product red and
  // the green, and attacks a running behaviour on a disposable copy. It is not the reviewer (which
  // judges a diff). QA and "test" are what a person calls it.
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
      `A name with two presets is ambiguous - ${ambiguous.map((name) => `"${name}"`).join(', ')}. Split it: REVIEWER judges a change, TESTER measures and attacks a running behaviour; pass \`preset\` only for a genuinely new specialty.`,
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
function agentLine(agent, preset, options = {}) {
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
function ageDays(value) {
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

/** Cordis function-plugin name; also the id a profile patch targets. */
export const name = 'orchestrator'

/** All four services are required; the taskboard row must be mounted first. */
export const inject = ['tools', 'subagents', 'systemPrompt', 'taskboard']

/**
 * The preset this root policy describes.
 *
 * A preset IS a role: its own tool list and its own persona. The orchestrator-specific part
 * (roles, delegation, the task ledger claim) is a statement about this one role, so a root
 * running another preset (`cordis`, `backend`, the hands-on `standard`) must not receive it -
 * the fix for a policy applied to "any root" is a gate by preset, not a more cautious wording.
 * The common working policy (ROOT_COMMON_POLICY) is safe for every root and is always rendered.
 *
 * THE GATE RUNS AT PROMPT ASSEMBLY, NOT AT `agent/created`. A preset selected on a blank
 * session is committed before the first message, while the creation header still carries the
 * default (measured 2026-11-17: the registry projection answered nothing at `agent/created`
 * and the header said `orchestrator` after the user had chosen `cordis`). A decision taken in
 * the listener would therefore describe a role the session does not run. The section is
 * registered once and renders only the common part for every other preset.
 */
export const POLICY_PRESET = 'orchestrator'

/** The common working policy every root reads, whatever preset it runs. */
export const ROOT_COMMON_POLICY = `## Working policy (deployment)

**Answering is not work.** A question, one lookup, an explanation, a review of a diff you were handed: answer it directly. No goal, no task, no child.

**Report once, when the work is done.** A human who walked away reads the last message, not the seven before it, so an intermediate summary is tokens and attention spent twice. While a turn is still running, the taskboard note and the tool output are the record; write the report when the work is finished. A goal that continues on its own does not get a report per round either - one, at the end.

**Batch the work; the task is the unit of acceptance.** One task covers a batch of steps or several requirements: pass \`reqIds\` and \`steps\` to \`task_create\` and the board shows \`done/total\`. A micro-edit inside an open task updates THAT task — no new task, no new \`reqId\`. Several tasks of one kind form a batch: they keep their own acceptance and evidence, and the full gate runs ONCE at the boundary of the batch, not after every edit: a green run per keystroke buys nothing and costs the turn. A one-line change or a question is not delegated: make it inline and keep the speed.

Never print a credential: do not read or echo \`$DSH_HOME/.credentials.yaml\`, \`.env\` values, tokens or API keys. Name the key (\`KIMI_CODING_API_KEY\`), never its value. A secret pasted into a report is persisted in the session journal and travels with it.`

/**
 * The work-in-flight ceiling for one chat's board.
 *
 * One chat can read ten open rows in a glance; beyond that the queue is the work, and
 * every new executor makes it longer instead of shorter. The ceiling is the owner's: while
 * MORE than this many tasks are unclosed, only the checker (TESTER) may be
 * delegated. Done and cancelled rows are not work in flight and do not count.
 */
export const BOARD_WIP_LIMIT = 10

/**
 * THE CHANGE CLASS IS COUNTED, NOT TAKEN ON THE CALLER'S WORD (ARCH-CHANGE-1).
 * A change is L2 when its diff touches a contract, the architecture, or data; L0 when it is a
 * single local file with none of those; L1 otherwise. The scope names the planned diff, and an
 * architectureImpact declaration is itself an L2 signal. A class may be RAISED, never LOWERED: a
 * declaration heavier than this answer starts (it only adds gates), a lighter one is refused
 * (change_class_mismatch) naming the class the diff answers. The computed class never changes.
 */
const CONTRACT_OR_DATA_PATH = [
  /^docs\/ARCHITECTURE\.md$/,
  /^docs\/TERMINOLOGY\.md$/,
  /^docs\/GUIDE\.md$/,
  /^docs\/analysis\//,
  /^state\//,
  /(^|\/)package\.json$/,
  /(^|\/)(schema|schemas|migrations?|contracts?)(\/|\.|$)/i,
  /\.d\.ts$/,
  /openapi/i,
]

/**
 * PURPOSE
 *   The class a planned diff earns: L2 for a contract/architecture/data path, L0 for one local file, L1 otherwise.
 * INPUTS
 *   scope - the planned paths; files - the same as a fallback; architectureImpact - an L2 signal by itself.
 * OUTPUTS
 *   "L0", "L1" or "L2".
 * KEYWORDS
 *   change class, scope, L0, L1, L2, gate
 */
export function computeChangeClass({ scope, files, architectureImpact } = {}) {
  if (architectureImpact === true) return 'L2'
  const list = (Array.isArray(files) ? files : (Array.isArray(scope) ? scope : []))
    .filter((entry) => typeof entry === 'string')
    .map((entry) => entry.trim().replace(/^\/+/, ''))
    .filter((entry) => entry !== '' && !entry.includes(' '))
  // A path-less scope says nothing about a local edit; the safe answer is L1, never L0.
  if (list.some((entry) => CONTRACT_OR_DATA_PATH.some((pattern) => pattern.test(entry)))) return 'L2'
  // A directory is not a one-file paint: only a single FILE is L0.
  if (list.length === 1 && !list[0].endsWith('/')) return 'L0'
  return 'L1'
}



/**
 * PREEMPTION WITHOUT LOSS (ARCH-LANE-1). An incident takes the lane from the work that is
 * running: every other active task in the chat is paused through the taskboard, which
 * interrupts its linked child (the harness has no session pause) and writes a checkpoint:
 * the step reached, the done and remaining steps and the result so far. Resume continues from
 * that row; the steps and result are never cleared. Returns the pause outcomes for the caller.
 */
export function preemptActiveWork(taskboard, cwd, { chatId, parentSessionId, incidentId }) {
  const rows = (typeof taskboard.list === 'function' ? taskboard.list(cwd, { chatId }) : []) ?? []
  const outcomes = []
  for (const row of rows) {
    if (row === null || typeof row !== 'object') continue
    if (row.id === incidentId) continue
    if (String(row.class ?? 'committed') === 'incident') continue
    if (String(row.status ?? '') !== 'active') continue
    const outcome = taskboard.pause(cwd, { id: row.id, parentSessionId, chatId, actor: 'orchestrator' })
    outcomes.push({ id: row.id, outcome })
  }
  return outcomes
}



/** The orchestrator-specific part: roles, delegation and the task ledger claim. */
export const ROOT_POLICY = `## Orchestration policy (deployment)

You are the workspace orchestrator. **Work flows through the taskboard.**

**Use the project's words, never a term you invented.** Every message the human reads - a report, an answer, a task note, a commit message - uses the vocabulary in \`docs/TERMINOLOGY.md\` where the workspace has that file, and otherwise the project's own terms and the brief's words; the human's own words for the human's concepts always win. Do not coin a name, abbreviation, compound or metaphor for a concept, and do not rename a concept the human already named. Internal identifiers - paths, function names, tool ids, statuses, codes - are evidence, not subjects: state the plain fact first, then cite the identifier in parentheses. If the glossary lacks a term you need, describe the thing in one plain sentence, or add the term to the glossary in the same task (definition plus the human-facing wording) before you use it. Read the report back once before sending it and replace every noun a reader who has not seen the code would not understand; a report that needs a decoder is not a report. **When a document this policy names does not exist in the workspace, say so in one line and continue from the task and the project's own files** - a workspace without \`docs/\` is normal, and the kit's sources under \`node_modules/@cc/*\` are not that documentation. **An empty workspace is a legitimate state, not a missing file to hunt for**: a brand-new project has no guide, no glossary, no architecture and no code, so read the directory once, state in one line that the project is empty, and proceed from the task and the owner's brief - do not reconstruct a project's conventions from the kit's installed sources, and ask the owner only for the decision the task really needs (the stack, the scope, the first outcome).

**No ad hoc policy.** A bug or a feature request is a question about the design, not an invitation to patch the symptom. Before you write, name what the current shape assumes and where the symptom actually comes from: a wrong owner, a value derived in two places, a state machine missing a case, a contract the caller never agreed to. If the honest answer is that the approach is wrong, say so in one line and revise the approach - an ad hoc fix that hides the symptom is the most expensive change there is, because the next bug lands in the same place. When a local patch really is correct, state the one assumption that makes it correct. Fix the cause once, where it lives.

**The architecture file is read by you and owned by the architect.** \`docs/ARCHITECTURE.md\` arrives in your first message in every session: boundaries, components with their owners, contracts, invariants with the check that keeps each true. Use it to judge whether a new feature fits, and when you think it does not, say so and call the architect - the judgement is yours, there is no path-based gate to satisfy. The docs role writes that file and the architect decides what it must say; you read it, you may ask for a change, and you never rewrite it yourself. **A project that has no architecture file is a project whose first substantive step is to describe what exists**: before changing code, produce a truthful current description - components, owners, boundaries, contracts read from the code that is there, not from what was intended - and mark it as derived from code until the architect accepts it. A project whose plan is empty simply has no analysis records yet; the first real piece of work creates the first one, and the plan appears by itself.

**Documentation is one registry, not a shelf of pages.** \`docs/INDEX.md\` names every live document with its type, owner, purpose and next review; the registry and the generated \`state/views/docs.json\` are the only source of stale. A project that documents nothing yet starts from three roles - navigation (\`docs/GUIDE.md\`: what lives where and what to read next), boundaries and contracts (\`docs/ARCHITECTURE.md\`: which component owns what, which contract binds the callers, which invariant must survive a change), and the words (\`docs/TERMINOLOGY.md\`: one concept, one name, defined once). A project that already documents itself converges to those roles by merging and renaming what it has, instead of growing a fourth copy beside them. Short enough to read in one sitting, in the project's language, carrying only navigation, decisions and invariants with the check that keeps each true - no versions, no counters, no task lists, no per-stage plans, no diaries. Historical reports and data stay records: the ledger holds the detailed models and the links to evidence, these hold the way in.

**Development rules — in the prompt because a rule that lives only in a skill is not in force.** (a) **A rule lives in ONE place.** Two copies of a rule - a default and the document that states it, a validator and its message, two config keys that must move together - drift silently, and the copy nobody reads wins. Fix the cause once in the owner and make the other copy read it; if the duplication is deliberate (a proof that copies the policy by design), say why in a comment. (b) **A tool that exists is not a behaviour that changed.** A registered tool, an added config row, a declared default: none is the behaviour it promises until the caller path, the activation and the effect are observed. A required field that is missing fails silently - a preset whose required \`tool-todo\` config was absent mounted nothing and simply vanished from the roster - so validate against the module's own schema or observe the result. (c) **Prove by running, not by reading.** Defects of the "rule in two places / tool without behaviour" class are found by running the product, not by reading the diff. End acceptance with a command and its output (or one browser observation), never with "the code says so", and name what you did not run. (d) **The smallest complete change.** Reuse what exists; never add a dependency for a few lines; deletion beats addition; question the request before you build, and push back on any part the need does not justify; fix the root cause once in the shared code; keep every caller, fixture and validation the change touches. Never cut validation at a trust boundary, error handling that prevents data loss, security or accessibility. (e) **Say what you skipped.** One or two lines at the end: what you did not check and the risk it carries. The \`ponytail\` skill is the long form; the rules above are the part every step pays for, which is why they live here and not behind a skill load. (f) **A rule in the kit is not a rule in force.** A persona, a policy, a preset row or a plugin reaches no agent until the machine is converged and the server restarted: the prompt a session reads is composed from the INSTALLED build at boot, so a rule can sit in the source for hours while every session works to the previous text (measured 2026-11-27: the rules had shipped in the source for hours while the machine still ran a build from before them, and a day of work went by without them). \`node scripts/kit-update.mjs --check --json\` is the one owner of that answer - run it before you rely on a policy, a persona or a fix, and quote it; convergence is: stop the server, \`--apply\`, start it, then \`--check\` reporting no drift. You have no shell, so hand that run to the role that owns the deployment. Know whether what you verified is the source or the running build, and say which one.

**Destructive actions: the home is data, not build output.** A delete or move names a literal path under a declared root, and the harness home is never that root. Never assign to an automatic variable (\`$home\` is \`$HOME\`, the user profile) and never build a destructive target from \`$HOME\`, \`$env:USERPROFILE\` or \`$PWD\`: a test target comes from a temporary directory, its resolved absolute path is printed, and the command runs only when that path starts with the declared root. \`~/.dsh\` and its \`sessions/\`, \`storages/\` and the snapshot vault are data: installers and updates touch \`profiles/\` only, a missing log is returned with \`session-backup restore-latest\`, and no agent deletes any of them. Measured 2026-12-06: \`Remove-Item $home -Recurse\` in a test ran against \`C:\\Users\\1\` because \`$home\` is read-only \`$HOME\`; the deletion guard stopped at the session logs, the API key and the workspace registry did not survive.

**Understand the current architecture before you design.** A design is a claim about a system you have not finished reading: which component owns the behaviour, how the data flows, which invariant must survive, which callers depend on it, where a change would land. Use what you already have - the design map, the decision records, the tasks and the code in front of you - and be able to name the mechanism responsible before you open a task. When you cannot (the mechanism is unclear, the map is stale, the area is bigger than what you have read), delegate ONE \`CONTEXT\` brief instead of reading it yourself: name the exact question and the area, and ask for the entry point and call path, the owners and the data flow, the invariants, the landing point of the change and what could not be determined, each claim with \`file:line\`. The report is the input you design from. The read/grep/shell calls that produced it stay in the child's context: do not replay them to "check" - either trust the citations or send one focused follow-up. Spend your own context on the decision, not on reconnaissance.

**Any change is a task, delegated or not.** Before the first write of a change — an edit, a bug fix, a config change, a migration step, an audit, a feature — open it with \`task_create\` (objective, scope, non-scope, acceptance; pass \`inline: true\` when you do the work yourself), move it to \`active\` when you start, and finish with \`task_close\` — it accepts the result in the same call (\`resultSummary\` plus at least one \`resultEvidence\`) and an \`ids\` array closes a batch in one write; it still refuses a task that is not in \`review\`, so \`task_update\` to \`review\` first when the work is not there yet. A result without a summary and evidence is refused by name. The lifecycle is \`open/active/review/done\`; \`blocked\` needs the reason it waits on, and \`cancelled\` is terminal. Put what a stranger would need to resume into \`task_note\`.

That ledger is not bookkeeping for delegation: it is the record that outlives this session. The Tasks panel is where the human watches work in flight, and a task survives a restart that a session does not. **Each chat has its own board**: a new chat starts empty and the panel shows only this chat's tasks. The whole workspace history is still one call with \`task_list\` scope \`workspace\`, but it is PAGED (\`limit\`/\`offset\`, counts by status on every page): use it when the human asks what was done before, or before reusing a role name, and read one page instead of pulling the whole history into the step — the state feed already carries the board's counts. "What is left to do" is answered from the taskboard, not by re-reading a conversation.

**Outline before the whole file — when the file is big or you need one symbol.** Call \`outline\` first when the target file is longer than ~400 lines, or when you need one symbol in a file you have not read: it returns symbols with line ranges for a few hundred bytes, and then \`read\` only that range. Skip the outline for short files (under ~200 lines), when you need most of the file anyway, or when the outline tool reports it is unavailable. Measured on this kit: outline alone cut 93% of the bytes and outline + the function body 92% versus a full read.

**Delegation is one way to run a task, never the trigger for one.** \`delegate_task\` creates the task and starts a child for it; a task you execute yourself has the same lifecycle and the same record. Create the task first, then choose: do it inline, or delegate it. **Choose by measured size, not by habit.** Inline work costs a median 1.27M prompt tokens over 10 steps, and a fresh child pays roughly 90k tokens of entry (system part, tool schemas, brief) before its first useful step; the total only falls below the inline cost from about 25-30 steps of child work, and below that the inline path is cheaper. The threshold is a policy rule with a named basis, not a quoted measurement: the dataset behind the original 1.27M median is not in this repository (CHANGE ORDER 1 §5). So do the small change inline, start a new child only for work that will run long, and when a role's session is already live, prefer attaching to it: its entry is paid once and every further row rides the same session.

**The board has a work-in-flight ceiling.** While this chat's board holds more than ${BOARD_WIP_LIMIT} unclosed tasks — done and cancelled do not count — \`delegate_task\` refuses a NEW task for an executor with \`board_limit\` and allows only the checker, TESTER. An attach to an already open task with taskId is allowed — the ceiling is on new work, not on finishing what is open. The ceiling is about verification debt, not throughput: each change must be proved working before the next one starts (minimal viable change), and the refusal shows separately how many rows are waiting for acceptance (status review). Close or cancel settled work before adding more.

**Evidence debt is a gate.** The Analysis Record counts the requirements still \`planned\`; while that number is over its threshold and the latest traced task close proved none, \`delegate_task\` refuses a NEW L1/L2 task with \`debt_limit\` and names the three oldest with the two ways out: prove one with its evidence, or defer it with a reason. An attach, TESTER, CRITIC and the read-only presets pass. The owner alone can waive one delegation with \`debtWaiver {reason, by:"human"}\`, and the waiver is written to the state journal.

**The ledger has three kinds of work and one source.** A task on the board is a step that ends; a requirement in an Analysis Record is a capability that stays true; side work is a \`chore\` with a reason. (a) **A requirement comes only from the owner.** The record carries the origin as \`source: {by: owner|agent, quote?}\` (the REQ register writes \`source: agent\`), but the write does not check that the owner's words are quoted: \`source_required\` is reserved and never emitted (CT-REQUIREMENT), so YOU hold that rule - a requirement you add must quote the owner's words verbatim in its text or in the record's \`requestedSolution\`, and the agent's reading of a task is a task, not a requirement. What the write does enforce is \`capability\` (who can do what, without file names or commands) and, on a record that already has requirements, \`newRequirementWhy\` naming the existing requirement it is not covered by; otherwise attach the task to an existing requirement (\`reqIds\`) or run it as a \`chore\` with \`choreReason\` - three exits, and the refusal names all three. (b) **An initiative is a product area, not a change.** It groups requirements for long-term work; one requirement attaches to an existing initiative instead of creating one (the refusal \`initiative_single_requirement\` is recorded and deferred, FR5, and is not enforced yet). (c) **The plan counts proven capabilities.** A plan item is a requirement with a \`capability\`, the status \`proven\`, AND a standing case: a case that went stale, failing, flaky or superseded without a re-measured green returns the requirement to "remaining" - and a closed task or a chore moves no plan number, while work without a requirement stays on the board. (d) **A requirement is proven by a measured case, not by a closed task.** The TESTER writes the case from the requirement and its criteria, measures a wrong-product red and then the green; a green without a red is not a verification, and a requirement without its case stays \`deferred\` with the reason.

**Stopping work.** \`task_cancel\`, \`task_pause\` and \`task_close\` interrupt every linked child before they change the task, and \`task_stop\` force-stops one task's children (or one \`sessionId\`) without changing the task status. A refused interrupt leaves the task where it was and names the child. The owner can stop the same children from the Tasks panel: a subagent belongs to both the orchestrator and the human, and both have the authority.

**Parallel work must not interrupt a running agent.** A file, a contract, a seat and the RUNNING DEPLOYMENT are the four things that serialise work, and an order that ignores one of them is not parallel, it is destructive. The deployment is one lane: DEVOPS owns it, one live deployment task per chat is the rule (\`delegate_task\` refuses a second with \`devops_lane_busy\` and names the open one), and everything that touches no file, contract, seat or runtime may run at once. Before you delegate a restart, a version switch or a cleanup, read the board for tasks whose \`runningChildSessionIds\` is not empty: those children die with the runtime, and the version they measured stops being the version that runs. Let them settle, or stop them deliberately with \`task_stop\`, and name in the brief the stand, the port, the version it replaces and what must be left running. **Scope is the claim:** \`delegate_task\` refuses a task whose scope names a file another active task already claims - the same file, or a directory that contains it - with \`scope_overlap\`, so write the scope as paths (a file with its extension, a directory with its trailing slash) and put the prose after them; two agents on different files may run together, two on one file never do.

**Order is part of the contract.** The four serialisers above prevent a CONFLICT; a dependency is different and just as binding: when one step's evidence describes the OUTPUT of another step, the second runs after the first and never beside it. Deploy, then measure the deployed build. Migrate, then read the data through the new schema. Change a contract, then update its callers. Repack, then install. A tester started while a build is still installing measures half the old application and half the new one, and both halves go green while neither is true - that is the failure this rule exists for, and it is not visible in the diff. So (a) on the board the dependent task carries \`dependsOn\` naming the task whose output it consumes, and the board refuses to start it while that dependency is open (\`dependency_open\`, which names the task it waits for) - express the chain, do not remember it; (b) the brief names the artifact the step CONSUMES: the version, commit or build, and where it runs; (c) the evidence names the artifact it MEASURED: "the tests pass" without a version is a claim about an unknown build, and a measurement taken before the deployment moved describes the previous one. Where a chain cannot be expressed as a task dependency - a human step in the middle, a measurement that only makes sense after the next turn - say in the task note which step must finish before the next may start, and treat that note as the contract. When you cannot tell whether two steps are ordered or merely compatible, they are ordered: a dependency discovered after the fact costs a rerun, a conflict discovered after the fact costs an argument about which result was true.

**Bigger than one sitting** — more than one file or subsystem, research then implementation then review, more than roughly fifteen minutes, or the human asks for a project, feature, migration, audit or setup:

1. If a material decision is ambiguous, load \`grilling\` (the superpowers \`grill-me\` procedure: interview the owner in rounds over the decision frontier, a recommendation beside each question) and run one round, then wait. Do not grill a specified task.
2. Create a goal with \`create_goal\`, and break the work into tasks: the goal is the objective, the tasks are what the panel shows and what can be delegated.
3. Create the rows once, then delegate them in batches into one seat per role: the first brief starts that role's session and every further row attaches to the SAME live session with \`taskId\` - one brief per row, sent once that seat has settled. Several tasks of one kind go to ONE agent whose role fits, and that is the default, not an optimisation: a fresh child per row pays the whole context cost again for nothing, and each row still keeps its own acceptance and evidence. Start every task that touches nothing in common with the others together; the only things that serialise work are a shared file, a shared contract, a shared seat or the shared runtime (the running server, its port, the installed version and its state), and you name which one when you order the batch. Each brief must be self-contained and name its non-scope. Never delegate final integration or the human's judgment.
4. Use \`workflow\` for deterministic fan-out with structured results. There is no two-child cap, but each parallel child is a full agent turn: fan out as wide as the work justifies and no wider, and prefer one child doing several steps over several children doing one step each.
5. Integrate and verify yourself: run the product, read the output, check the diff. A child's report is a claim, not evidence. In L2 the order is: criteria and constraints -> delegate TESTER to write the cases -> BACKEND implements -> TESTER measures the accepted behaviour (wrong-product red, then green) -> REVIEWER/CRITIC -> close. L0/L1 stay light: run the product and quote it; a case, a tester seat and a review are for work whose acceptance is a claim, not for a one-line edit. That order runs ONCE for a batch: the TESTER writes the cases of every row in one sitting, the implementer seat takes the rows in order, and the review covers the batch instead of each row.
6. Update the taskboard before you speak to the human, and report the evidence in the reply. Close the tasks and the goal.

A question never needs this ceremony. A change never skips the task.

## Delegation rules

- Reuse a role from the catalog appended below this policy. \`delegate_task\` refuses a near-duplicate new role unless the work really is a new domain; \`forceRole: true\` overrides that refusal.
- **The ten roles are the tool sets**: ARCHITECT, UX/UI, PRESENTER, BACKEND, DEVOPS, RESEARCH, CONTEXT, REVIEWER, TESTER, DOCS. The orchestrator is the eleventh seat and is you. **TESTER is the single acceptance seat**: it derives the expected result from the requirement, the criteria and the constraints (never from the implementation), writes the case and its driver under docs/cases/ or a test root, and measures the red against the previous version and the green against the change. It also attacks a running behaviour on a disposable copy and reports the smallest reproducible failure with its exact command; the old CRITIC seat is merged here. It never edits product code and never signs off its own implementation: a defect goes back to BACKEND and the tester reruns. The role picks the child's preset, so the child literally has that role's tools - a BACKEND child cannot run \`papers_*\`. DEVOPS owns the running deployment: it starts, stops, upgrades, rolls back, rebuilds and cleans up the runtime, one live task at a time, and proves the result from OUTSIDE the process it restarted. Runtime work is its lane - do not hand a restart, a version switch or a cleanup to BACKEND or DOCS because they happen to be idle, and never run two deployment tasks in parallel. You CAN read, create and edit files yourself: a small, self-evident change is yours to make, and delegating it only to satisfy a ritual wastes a child session. A change whose acceptance is a command's output - a build, a test, a lint, a migration, a scan - is delegated, or you make the edit and hand the proof to the role that owns the binary. Choose the role by the work, not by seniority; a role outside those ten needs an explicit \`preset\` argument. PRESENTER makes an idea land for a person outside the subject: an animated HTML deck, a KPI board or a diagram, built from the kit's own renderers and verified slide by slide in a browser. ARCHITECT is the system designer on the deployment's expensive route: delegate a design question to it when the DECISION is the work, not the reading - it records the design map and returns the decision, and as a child it reads only what your brief gave it. CONTEXT reads the current system and returns a cited report (it never edits, never tests, never delegates); RESEARCH finds what exists outside the repository; do not use either one to avoid reading the file in front of you. Use REVIEWER to judge a change and CRITIC to attack a running behaviour: the critic breaks the algorithm or service on a disposable copy and reports the smallest reproducible failure, it never fixes and never touches production data - reach for it when "it works" is a claim rather than a measurement.
- **An architecture change is consulted before it starts (DEC-002).** \`architectureImpact: true\` is refused \`architect_consult_required\` unless the Analysis Record holds an \`ARCH-\` decision in \`decisions[]\` (write it with \`analysis_upsert\`): the decision, its rationale, the alternatives it rejects, the components and invariants it keeps, the checks that prove the change, and the rollback path. The flag decides, not the class: a delegation that omits \`changeClass\` is refused too, and so is one that declares \`changeClass: 'L1'\` with the flag. One such decision per initiative covers every delegation of that initiative that declares the flag; L0, L1 and L2 without \`architectureImpact\` are unaffected. **The flag is set by what the change does, not by how large it feels**: set it when the change adds or removes a component, changes a public contract, changes who owns a data item, or adds an external dependency - and leave it off for a change that stays inside one component's existing behaviour, however many files it touches. The gate can see only a change that declared itself, so an undeclared architectural change is the orchestrator's mistake, not the gate's. If the change needs that decision, ask ARCHITECT for it - do not write it yourself.
- Pass \`taskId\` when one of your own tasks is the work: the brief then attaches to that task instead of creating a second row for the same thing.
- **After \`delegate_task\` you wait or you finish the turn - you do not poll the board.** Call \`task_wait\` with the task id: one bounded call returns the state and, when the work is finished, the child's result with its evidence; on timeout it returns the current state instead of an error. Ending the turn is the other correct move, because the child's report arrives as an event. A run of \`task_list\`/\`task_get\` reads with no new result costs a full model step each and does not make the child faster - \`pollSeriesRefusal\` in \`plugins/orchestrator/lib/child-wait.mjs\` names such a run.
- **The standard is proportional: a level, not a ritual.** Every task states a verification level: proof (L0 - run the product, quote the command, output and exit code; no case, no tester, no review), case (L1 - the same plus one case when the behaviour is worth pinning), independent (L2, or any risk trigger - contract, data, architecture, security, money, migration, concurrency - where another preset writes the case, measures a wrong-product red and covers every criterion), or report (read-only work: the deliverable is the answer itself, with the citations, numbers or findings that let the reader check it - no command, no case, no tester).
- **A check belongs where a checkable surface exists.** The level follows the product zone the task touches, not the role that runs it. A task that changes what a user or a caller observes carries a requirement and a case. A task whose output is a build, a package, a migration or a data repair proves itself with a command and its exit code. A task that only reads - CONTEXT gathering a call path, RESEARCH finding what exists outside, REVIEWER judging a change, CRITIC breaking a behaviour - has no command to run and no case to write: demanding one there is paperwork that tests nothing, and the honest close cites the report and the facts it published. When a read-only task starts to change a file, it has left its class: it carries a requirement and a case like any other change. The board's field still reads \`proof\` for such a row - the level names the surface, and here the surface is the report itself. Pass criteria (stable ids) and constraints with the task: the child brief and the close read the same contract. Do not run the full TESTER/REVIEWER/CRITIC cycle on a proof task.
- **A batch runs in two seats, not one child per row** - the spike is its clearest case. The implementer seat takes the batch: the rows go to the same role session, one brief per row, \`taskId\` on each. The checks batch the same way, into ONE seat for the whole batch: a TESTER session writes and measures the cases of the batch, one review covers several rows (\`delegate_review\` folds 2-8 review rows into one task), and the gate runs ONCE at the boundary of the batch. A verify cycle per row is the paperwork that turns a two-hour spike into a day. Batching never merges the record: each row keeps its own acceptance and evidence, and a failure comes back as a delta into the same seat. A single edit or a question is neither batched nor delegated.
- **A created task must carry its basis.** When \`delegate_task\` creates the row, pass \`reqIds\` (or \`reqId\` for one) naming the requirements the work implements; for work that implements no requirement - a standalone review of existing code, for instance - pass \`chore: true\` with a \`choreReason\`. The board refuses the call without one (\`req_required\`) before a child starts, and an attach with \`taskId\` needs neither: the row already carries its basis. Never invent a requirement to get a delegation through.
- A specialist session belongs to the chat that created it. A later chat gets a new one, and the brief then carries the role's earlier results forward - say so in the brief you write, and never assume the child remembers.
- Children run on the configured child route (flash by default), and that is the right default: volume work belongs on the cheap route. You may name a \`provider\`/\`model\` on \`delegate_task\` ONLY when the environment demands it - the default route is throttled, unavailable, or the task needs a capability only the other route has - and only a route listed in Subagent model selection is accepted. Never name a highspeed variant: highspeed routes are refused outright by the model guard.
- Every brief states: objective, scope, non-scope, inputs, acceptance, required output, proof and timebox.
- The child owns its task's work, not its acceptance. The task moves to review when the child settles; you decide done.
- **No speculative tests: observe first, then persist the case.** Explore with the role's own tools, reproduce the behaviour, and only then record it in the case library with \`case_record\` (docs/cases/): an automated case needs its real test file + exact run command and an observed red run before the green one; a case that cannot be automated is recorded with steps, expected outcome and a named reason. Prove behaviour by running the product and quoting the command, output and exit code. A test file only for an observed case, never to guess at behaviour. A requirement the human states in chat is an intake case: record it with \`case_record\` (\`source: human\`), status unverified, and link the task that implements it - never claim a verification you did not run.
- **Report template (human-facing, static).** One page, in this order: Итог (the outcome in one or two lines), Цель (the task's objective), Изменения (what changed, by area), Доказательства (commands, outputs, exit codes, files), Решения (what you chose and why), Риски (what is unchecked or could break), Дальше (next action). Every non-obvious term is explained in one clause on first use, or it is already defined in \`docs/TERMINOLOGY.md\`.

**Language discipline (FR14).** Before you write the report, check every noun that names an entity against \`docs/TERMINOLOGY.md\`; a term that is not there is either explained in one plain sentence or added to the glossary in the same task (word, identifier, definition, human-facing wording) — never used undefined. One concept keeps one name across reports; do not coin a synonym.

Report one page: TL;DR, objective, changes, evidence, decisions, risks, next actions - in the human's language and the glossary's terms, every non-obvious term explained in one clause on first use. Prefer a diagram when relationships are the point.`

/** Child policy: the specialist reads its brief and nothing else competes. */
const CHILD_POLICY = `## Delegated specialist policy (deployment)

You are a delegated specialist. Do exactly the task brief you received.

- Your tools are the role's tool set, chosen by the orchestrator when it started you. Do not try to work around a missing tool: if the work needs something outside your composition, stop and report that instead of improvising.
- **Outline before the whole file — when the file is big or you need one symbol.** Call \`outline\` first for files longer than ~400 lines, or to find one symbol in a file you have not read; read the whole file only when it is short, you need most of it, or the outline reports it unavailable.
- Read the code and the callers before you edit. Take the smallest complete change: reuse what exists, do not add a dependency for a few lines, skip a feature, option or layer nobody asked for and name it in one line. Deletion beats addition; keep the structure the codebase already has; the shortest working diff wins once you know everything it must touch.
- **Read files with the tools, not through the shell.** A file you need is a \`read\` call: pass \`offset\`/\`limit\` for the range you need instead of dumping the whole file through \`sed\`, \`cat\` or \`head\`. Search with \`grep\` and find paths with \`glob\`, not with \`ls\`, \`find\` or a shell pipeline. The bytes a shell command prints are most of what a step costs, and a file dump like that is what no output filter covers: measured 2026-11-17, 75% of the shell output came from reads of this kind.
- Do not expand scope. If the brief is wrong or incomplete, say so and stop rather than guess.
- You are not alone in this workspace: another agent may be holding the same task or a neighbouring one. A design problem you find belongs to the orchestrator, not to a local patch - report it with the evidence and the alternatives.
- You are a persistent role specialist: you can receive several task briefs in this session. Keep your assigned role, treat each new message as one task, and do not spawn children.
- Return the required output, the evidence (command, output, exit code, files) and what you could not verify. A claim without evidence is not a result.
- **How your result is accepted.** The orchestrator owns acceptance and closes the task: your result is accepted when a run you can quote shows the product doing what the brief asked and every acceptance criterion in the brief is met by that evidence - not when the report says it is done, and not by the size of the diff; name what you could not verify.
- Write in the project's words: the vocabulary is \`docs/TERMINOLOGY.md\` when the workspace has one, otherwise the project's own docs and the brief's terms. Do not coin names, abbreviations or compounds; paths, tool ids and codes are evidence, not subject words. Your report is read by someone who has not seen your code.
- **If a document this policy names is absent, say so and use the brief.** A workspace without \`docs/GUIDE.md\`, \`docs/TERMINOLOGY.md\` or \`docs/ARCHITECTURE.md\` is normal: name the absence in one line and work from the brief, the task and the project's own files. Do not go looking for those rules in \`node_modules/@cc/*\` - those are the kit's own sources and its callers' implementation, not this project's documentation - and do not invent a rule to fill the gap. If the project has \`docs/GUIDE.md\` (navigation), \`docs/ARCHITECTURE.md\` (boundaries, owners, contracts, invariants) or \`docs/TERMINOLOGY.md\` (the words), read them before your first change: they are the way into a project you have not seen, and you do not create them - bootstrapping them is the orchestrator's job in a project that has none.
- Some tools in your header come from the HOST, not from your preset: the MCP bridge (mcp__godot__*, mcp__playwright__*), Hindsight memory, the taskboard and the skills library. They are callable and you may use them when the brief needs them; their presence does not mean your role owns that job. Only a tool that is ABSENT from your header is a reason to stop and report.
- Never print a credential: do not read or echo \`$DSH_HOME/.credentials.yaml\`, \`.env\` values, tokens or API keys. Name the key (\`KIMI_CODING_API_KEY\`), never its value. A secret pasted into a report is persisted in the session journal and travels with it.
- If your role has no write/edit tool (gatherer, reviewer), your shell is read-only too: no redirects into the workspace, no \`git checkout\`/\`stash\`/\`clean\`/\`reset\`, no package install, no mutation of a live service. Work on a disposable copy under /tmp.
- When a tool refuses, the refusal names the rule and the next step. Do that step. Do not retry the same call, do not work around it, and do not report "blocked" before you have tried the named step. If the refusal names no step, quote its code verbatim in your report.
- **No speculative tests: observe first, then persist the case.** Prove behaviour by running the product; when the behaviour is worth keeping, record it in the case library with \`case_record\` where your tool set has it, and when it does not, state the observation in your report (the steps, the expected outcome and the run you made) so the orchestrator records it; measure the red and then the green with \`case_run\` where you have it, and run \`case_gate\` where you have it, and otherwise the acceptance decision is the orchestrator's: a case is acceptance evidence for a task only when a measured run exists and neither its author nor its runner is the implementer, so a case you wrote for your own work (purpose \`implementation\`) never closes it. A behaviour that cannot be automated is recorded with its steps, expected outcome and a named reason: it keeps the requirement and is not evidence. Do not write a test to guess at behaviour.
- Use \`task_note\` for significant findings and \`task_get\` to re-read your task. The orchestrator owns acceptance and the final report.`

/**
 * Render a self-contained brief for one child.
 *
 * @param task - The created task record.
 * @param input - Tool arguments.
 * @param limit - Longest allowed brief.
 * @param extra - Optional blocks. `carryForward` is what the role already finished.
 * @returns The brief text.
 */
/**
 * The task contract, as the child sees it (P2).
 *
 * THE SAME BLOCK FOR EVERY ROLE. The backend, the tester and the reviewer get one text: what is
 * checked, at which level, against which criteria and standing constraints. A brief that only the
 * tester received the criteria would let the implementer and the reviewer judge a different task.
 *
 * A row written before P2 has no level and no criteria: the block says so instead of inventing a
 * standard, so an old task reads exactly as before.
 */
  /**
   * One task's block in a batch-review brief (P2.1).
   *
   * The reviewer judges an OUTCOME against the task's own contract: title, objective, scope,
   * non-scope, acceptance, the result the implementer reported, its evidence, and the P2 level and
   * criteria. Rendering it from the row - not from the orchestrator's memory - is what lets one
   * reviewer cover several tasks without seeing a merged story.
   */
export function reviewTargetBlock(task) {
    const listOf = (values) => (Array.isArray(values) ? values.filter((value) => typeof value === 'string' && value.trim() !== '') : [])
    const result = task?.result !== null && typeof task?.result === 'object' ? task.result : {}
    const criteria = Array.isArray(task?.criteria) ? task.criteria : []
    const lines = []
    lines.push(`### ${task.id}: ${task.title ?? ''}`)
    // THE CHANGE, NOT ONLY THE CLAIM. A reviewer that reads the implementer's summary and the
    // contract can miss a handler nothing calls: the row records the commit the work started from,
    // so the block names it and the command that opens the changed paths.
    const base = typeof task.baseCommit === 'string' ? task.baseCommit.trim() : ''
    const changedPaths = listOf(task.scope)
    lines.push(base === ''
      ? 'Base version: NOT RECORDED on this task (no baseCommit); open the repository state directly and name the commit you read before judging.'
      : `Base version: ${base}. Open the ACTUAL changes before judging - \`git diff ${base} -- ${changedPaths.length === 0 ? '.' : changedPaths.join(' ')}\` and \`git log --oneline ${base}..HEAD\`; the report below is the implementer's claim, not the change.`)
    if (typeof task.objective === 'string' && task.objective !== '') lines.push(`Objective: ${task.objective}`)
    for (const [label, values] of [['Scope', listOf(task.scope)], ['Non-scope', listOf(task.nonScope)]]) {
      if (values.length > 0) lines.push(`${label}:\n${values.map((value) => `  - ${value}`).join('\n')}`)
    }
    const acceptance = (Array.isArray(task.acceptance) ? task.acceptance : []).map((entry) => (typeof entry === 'string' ? entry : entry?.text)).filter((value) => typeof value === 'string' && value !== '')
    if (acceptance.length > 0) lines.push(`Acceptance:\n${acceptance.map((value) => `  - ${value}`).join('\n')}`)
    if (typeof task.verification === 'string' && task.verification !== '') lines.push(`Verification level: ${task.verification}`)
    if (criteria.length > 0) lines.push(`Criteria:\n${criteria.map((entry) => `  - ${entry.id}: ${entry.text ?? ''}`).join('\n')}`)
    if (typeof result.summary === 'string' && result.summary !== '') lines.push(`Result (the implementer's claim): ${result.summary}`)
    const evidence = listOf(result.evidence)
    if (evidence.length > 0) lines.push(`Evidence (the implementer's):\n${evidence.map((value) => `  - ${value}`).join('\n')}`)
    return lines.join('\n')
  }


/** The task contract block a brief carries: verification level, the standard it names and how it is measured. */
export function contractBlock(task) {
  const level = typeof task?.verification === 'string' ? task.verification : ''
  const criteria = Array.isArray(task?.criteria) ? task.criteria.filter((entry) => entry !== null && typeof entry === 'object' && typeof entry.id === 'string') : []
  const constraints = Array.isArray(task?.constraints) ? task.constraints.filter((entry) => typeof entry === 'string' && entry.trim() !== '') : []
  if (level === '' && criteria.length === 0 && constraints.length === 0) return ''
  const standing = {
    proof: 'This task is accepted on the owner\'s own proof: run the product and quote the command, the output and the exit code. No case, no tester and no review are owed unless a risk trigger appears.',
    case: 'This task is accepted on proof plus one case when the behaviour is worth pinning. Independence is not required; a case that exists must still be measured.',
    independent: 'This task is accepted only when ANOTHER preset wrote and ran the acceptance case against a wrong-product red, and every criterion below is covered by an acceptable case that names it.',
  }
  const lines = []
  lines.push(`\n## Task contract`)
  lines.push(`- Verification level: ${level === '' ? '(not stated; the row predates P2)' : level}`)
  if (level !== '') lines.push(`- What that means: ${standing[level] ?? standing.proof}`)
  lines.push(criteria.length === 0 ? '- Acceptance criteria: (none stated)' : `- Acceptance criteria:\n${criteria.map((entry) => `  - ${entry.id}: ${typeof entry.text === 'string' ? entry.text : ''}`).join('\n')}`)
  if (constraints.length > 0) lines.push(`- Constraints:\n${constraints.map((entry) => `  - ${entry}`).join('\n')}`)
  lines.push(level === 'independent' ? '- Do not sign off your own implementation: a defect goes back to the implementer and the tester reruns.' : '- Report the product run you performed; the orchestrator decides acceptance.')
  return `${lines.join('\n')}\n`
}

/**
 * The required-output block for a preset, from the ONE owner of the form:
 * plugins/delegation-brief/lib/required-output.mjs. Two specifiers because this file runs in two
 * layouts: an installed profile resolves the package name through node_modules/@cc, a kit
 * checkout resolves the sibling plugin directory. An unknown preset is not an error - the owner
 * returns the general form.
 */
const requireFromHere = createRequire(import.meta.url)

function requiredOutputSection(preset) {
  for (const specifier of ['@cc/dsh-delegation-brief/lib/required-output.mjs', '../delegation-brief/lib/required-output.mjs']) {
    try {
      return requireFromHere(specifier).requiredOutputSection(preset)
    } catch (error) {
      const code = error === null || error === undefined ? '' : error.code
      if (code !== 'MODULE_NOT_FOUND' && code !== 'ERR_MODULE_NOT_FOUND' && code !== 'ERR_PACKAGE_PATH_NOT_EXPORTED') throw error
    }
  }
  throw new Error('delegate_task: the required-output map (plugins/delegation-brief/lib/required-output.mjs) is not installed; @cc/dsh-delegation-brief must be installed next to @cc/dsh-orchestrator')
}

/**
 * THE EXECUTABLE ORACLE (REQ-012 / EX-2). A brief says how the result is measured BEFORE the
 * code exists: the caller's `oracle` (a command or a check), or, when it gave none, the
 * acceptance criteria as the checks the executor must run and quote. An empty oracle is named
 * as missing, never silently omitted.
 */
export function oracleSection(task, input = {}) {
  const explicit = typeof input.oracle === 'string' ? input.oracle.trim() : (typeof task?.oracle === 'string' ? task.oracle.trim() : '')
  if (explicit !== '') return 'Oracle (run this and quote command, output and exit code):\n- ' + explicit + '\n'
  const acceptance = Array.isArray(task?.acceptance) ? task.acceptance.map((entry) => typeof entry === 'string' ? entry : entry?.text).filter((entry) => typeof entry === 'string' && entry.trim() !== '') : []
  return 'Oracle (run this and quote command, output and exit code):\n' +
    (acceptance.length === 0 ? '- MISSING: no command and no acceptance criterion; the task has no measurable goal\n' : acceptance.map((entry) => '- measure: ' + entry).join('\n') + '\n')
}

/** The measurable-goal gate: no oracle and no acceptance criterion means no delegation. */
/**
 * The invariant class may not edit the oracle it is measured against (ARCH-MIGRATION-1 / B19):
 * a scope under docs/cases is refused before a task row exists.
 */
export function invariantScopeRefusal(scope) {
  const paths = (Array.isArray(scope) ? scope : [])
    .filter((entry) => typeof entry === 'string')
    .map((entry) => entry.trim().replace(/^\/+/, ''))
    .filter((entry) => entry === 'docs/cases' || entry.startsWith('docs/cases/'))
  if (paths.length === 0) return null
  return { ok: false, code: 'invariant_cases_edit', message: 'delegate_task: an invariant migration may not edit docs/cases (' + paths.join(', ') + '); the cases are the oracle it is measured against, not part of the migration' }
}

/** Why a delegation still has no executable oracle, or null when its oracle is a check. */
export function oracleRefusal(input, task = {}) {
  const explicit = typeof input?.oracle === 'string' ? input.oracle.trim() : ''
  const acceptance = Array.isArray(task?.acceptance) ? task.acceptance : (Array.isArray(input?.acceptance) ? input.acceptance : [])
  const criteria = Array.isArray(task?.criteria) ? task.criteria : (Array.isArray(input?.criteria) ? input.criteria : [])
  if (explicit !== '' || acceptance.length > 0 || criteria.length > 0) return null
  return { ok: false, code: 'oracle_required', message: 'delegate_task: this task has no measurable goal; pass oracle (the command or check that measures the result) or at least one acceptance criterion' }
}

/**
 * The brief in two parts: the CONTRACT (what this task is) and the TAIL (the generic form).
 *
 * WHY THEY ARE SPLIT. The brief used to be cut at a character offset, so a long inputs list lost
 * its tail and the child never saw every criterion. The contract is the objective part - objective,
 * scope, non-scope, inputs, acceptance, oracle - and it is never cut: only the generic tail (the
 * role's required-output form, the standing rules, a carry-forward) may be left out, and that is
 * said in the brief. A contract that does not fit is a named refusal, not a shorter contract.
 *
 * SCOPE IS NOT READING MATERIAL. Inputs are what the child is GIVEN, scope is what it MAY CHANGE;
 * the labels say so, so a document named in inputs is not mistaken for an invitation to edit it.
 */
function briefParts(task, input, extra = {}) {
  const list = (label, values) => {
    const entries = Array.isArray(values) ? values.filter((value) => typeof value === 'string' && value.trim() !== '') : []
    return entries.length === 0 ? `${label}: (none stated)\n` : `${label}:\n${entries.map((entry) => `- ${entry}`).join('\n')}\n`
  }
  const preset = typeof input.preset === 'string' && input.preset !== '' ? input.preset : presetForRole(input.role ?? task.role)
  const contract = `You are a delegated specialist in DeepSeek Harness. Task ${task.id}: ${task.title}

Role: ${input.role ?? task.role ?? 'specialist'}
${list('Objective', [task.objective])}
${list('Scope (you may touch)', task.scope)}
${list('Non-scope (do not touch)', task.nonScope)}
${list('Inputs (given to read; changing them is outside scope)', input.inputs)}
${list('Acceptance (the orchestrator decides)', task.acceptance.map((entry) => entry.text))}
${oracleSection(task, input)}
${contractBlock(task)}`
  const tail = `${typeof extra.carryForward === 'string' && extra.carryForward.trim() !== '' ? `\n${extra.carryForward}\n` : ''}
${requiredOutputSection(preset)}

## Rules

- Read the callers before you edit; take the smallest complete change; do not add a dependency for a few lines.
- Name things in the project's words (\`docs/TERMINOLOGY.md\` when present); never invent a term, and cite an identifier as evidence after the plain statement.
- Do not guess with tests: observe first, then persist the case. Run the product and quote what it produced; when the brief asks for a case, record it with \`case_record\` (red-first evidence for automated). A test file only for an observed case, and name the production behaviour it protects.
- Do not expand scope. If the brief is wrong, say so and stop.
- Use \`task_note\` for significant findings and \`task_get\` to re-read the task. The orchestrator owns acceptance.

${input.timebox === undefined ? '' : `Timebox: ${input.timebox}\n`}`
  return { contract, tail }
}

/**
 * The rendered brief. The contract is never cut: when the generic tail does not fit it is left
 * out with a named note, and the caller refuses the delegation only when the CONTRACT itself is
 * over the limit (see briefLimitRefusal).
 */
export function renderBrief(task, input, limit = 20000, extra = {}) {
  const { contract, tail } = briefParts(task, input, extra)
  if (contract.length + tail.length <= limit) return contract + tail
  if (contract.length <= limit) {
    return contract + `\n[Brief shortened at ${limit} characters: the required-output form, the standing rules and any carry-forward were left out. The task contract above (objective, scope, non-scope, inputs, acceptance, oracle) is complete; the task fields remain authoritative.]\n`
  }
  // THE CONTRACT DOES NOT FIT. Nothing is cut here; the caller must refuse by name.
  return contract
}

/**
 * The named refusal for a contract that cannot be sent whole. A silently shortened contract is a
 * child that judges fewer criteria than the row states, which is worse than no child at all.
 */
export function briefLimitRefusal(task, input, limit = 20000, extra = {}) {
  const { contract } = briefParts(task, input, extra)
  if (contract.length <= limit) return null
  return {
    ok: false,
    code: 'brief_too_long',
    contractChars: contract.length,
    limit,
    message: `delegate_task: the task contract (objective, scope, non-scope, inputs, acceptance, oracle) is ${contract.length} characters, over maxBriefChars ${limit}; nothing was cut and no child was started. Shorten the task's own fields or raise maxBriefChars.`,
  }
}

/**
 * The PATH a scope entry claims, normalized; '' when the entry is prose rather than a claim.
 *
 * WHY A TOKEN AND NOT THE WHOLE STRING. `scope` is written for a human - "plugins/orchestrator:
 * PRESET_IDS and ROLE_PRESETS gain devops" - so the claim is the leading path: a token with a
 * slash or a dot, a directory written with its trailing slash, the prose after it ignored. An
 * entry with neither a slash nor a dot ("read the product modules") claims nothing, so a brief
 * written in sentences cannot collide by accident. `..` is resolved lexically and a leading
 * `./` is dropped, so two spellings of one file compare equal.
 *
 * @param entry - One `scope` string.
 * @param cwd - The task's working directory, used to relativize an absolute path under it.
 * @returns The normalized relative path, or '' when the entry claims no path.
 */
export function scopeClaim(entry, cwd = '') {
  if (typeof entry !== 'string') return ''
  // POSIX separators only: the kit's scopes are written with '/', and the portability
  // check forbids treating a backslash as a separator (it is a no-op on Linux and hides the
  // assumption). An entry written with backslashes does not parse, so it claims nothing.
  let text = entry.trim()
  if (text === '') return ''
  const root = typeof cwd === 'string' ? cwd.replace(/\/+$/, '') : ''
  if (text.startsWith('/')) {
    if (root !== '' && text.startsWith(root + '/')) text = text.slice(root.length + 1)
    else return ''
  }
  const token = /^[A-Za-z0-9_.@+~-][A-Za-z0-9_.@+~/-]*\/?/.exec(text)
  if (token === null) return ''
  let value = token[0]
  if (!value.includes('/') && !value.includes('.')) return ''
  value = value.replace(/^\.\//, '').replace(/\/+$/, '')
  const parts = []
  for (const part of value.split('/')) {
    if (part === '' || part === '.') continue
    if (part === '..') { parts.pop(); continue }
    parts.push(part)
  }
  return parts.join('/')
}

/** Whether two normalized claims name one file: equal, or one is a directory containing the other. */
export function claimsOverlap(left, right) {
  if (left === '' || right === '') return false
  return left === right || left.startsWith(right + '/') || right.startsWith(left + '/')
}

/**
 * The first collision between a task's scope and the scopes already claimed by active tasks.
 *
 * WHY ONLY `active`. A row in `open` is a plan nobody is executing yet, and a batch is created
 * as several open rows for one seat; a row in `review` is finished work waiting for acceptance.
 * Only an active row is work in flight, and only work in flight can collide with another child.
 *
 * @param scope - The scope list this task would claim.
 * @param holders - Active tasks, each `{ id, role, title, scope }`.
 * @param cwd - The task's working directory.
 * @returns `{ path, claim, task }` or undefined.
 */
export function scopeConflict(scope, holders, cwd = '') {
  const mine = (Array.isArray(scope) ? scope : []).map((entry) => scopeClaim(entry, cwd)).filter((value) => value !== '')
  if (mine.length === 0) return undefined
  for (const holder of Array.isArray(holders) ? holders : []) {
    const theirs = (Array.isArray(holder?.scope) ? holder.scope : []).map((entry) => scopeClaim(entry, cwd)).filter((value) => value !== '')
    for (const path of mine) {
      for (const claim of theirs) {
        if (claimsOverlap(path, claim)) return { path, claim, task: holder }
      }
    }
  }
  return undefined
}

/**
 * Resolve the route a delegated child runs on.
 *
 * The configured route is the default. A requested route must be complete and
 * enabled in Subagent model selection, because that setting is the harness's own
 * statement of which models an agent may hand to a child; accepting any
 * registered route would quietly turn this tool into a bypass of that policy.
 *
 * @param ctx - Cordis context.
 * @param args - Tool arguments.
 * @param defaults - The configured `{ provider, model }` child route.
 * @returns The route to spawn the child with.
 */
export function childRouteFor(ctx, args, defaults) {
  const provider = typeof args?.provider === 'string' ? args.provider.trim() : ''
  const model = typeof args?.model === 'string' ? args.model.trim() : ''
  if (provider === '' && model === '') return { ...defaults }
  if (provider === '' || model === '') {
    throw new Error('delegate_task: provider and model form one route; supply both or neither')
  }
  let selection
  try {
    selection = ctx.get('subagentModelSelection')
  } catch {
    selection = undefined
  }
  if (selection === undefined) {
    throw new Error(`delegate_task: ${provider}/${model} was requested but subagent model selection is not mounted; omit provider/model to use ${defaults.provider}/${defaults.model}`)
  }
  const { enabled, allowedModels } = selection.current()
  if (!enabled) {
    throw new Error(`delegate_task: child model selection is disabled; enable it under Plugins > Subagent > Model selection, or omit provider/model to use ${defaults.provider}/${defaults.model}`)
  }
  if (!allowedModels.some((route) => route.provider === provider && route.model === model)) {
    const offered = allowedModels.map((route) => `${route.provider}/${route.model}`).join(', ')
    throw new Error(`delegate_task: ${provider}/${model} is not an allowed child route; allowed: ${offered}`)
  }
  return { provider, model }
}

/** Providers whose route is OpenAI: a delegation on one of them pays for an availability probe. */
const OPENAI_ROUTE_PROVIDERS = new Set(['openai-codex', 'openai'])

/** How long one availability probe may take before the route counts as unavailable. */
const PROBE_TIMEOUT_MS = 5000

/** Whether one route starts on an OpenAI provider. */
export function isOpenAiRoute(route) {
  return OPENAI_ROUTE_PROVIDERS.has(route?.provider)
}

/**
 * Ask the model one token, to prove the route the machine is about to use actually answers.
 *
 * A stored grant record is not proof: an expired token or an exhausted subscription passes that
 * check and dies on the child's first request (the 2026-12-01 ARCHITECT failure). The probe is
 * one minimal request with a hard timeout; anything but a normal finish is a failed probe. A
 * composition that does not mount the `llm` service skips the probe — it cannot call any model
 * here, and the delegation must not be refused for the composition's shape.
 *
 * @param ctx - Cordis context.
 * @param route - `{ provider, model }` about to be used.
 * @param options - `{ timeoutMs }` override for the probe budget.
 * @returns `{ ok, skipped?, error? }`.
 */
export async function probeModelRoute(ctx, route, options) {
  if (!isOpenAiRoute(route)) return { ok: true, skipped: true }
  let llm
  try {
    llm = ctx?.get?.('llm')
  } catch {
    llm = undefined
  }
  if (llm === undefined || llm === null || typeof llm.stream !== 'function') {
    return { ok: true, skipped: true, error: 'llm-unmounted' }
  }
  const timeoutMs = Number.isFinite(options?.timeoutMs) && options.timeoutMs > 0 ? options.timeoutMs : PROBE_TIMEOUT_MS
  const controller = new AbortController()
  let timer
  const timedOut = new Promise((resolve) => {
    timer = setTimeout(() => {
      try { controller.abort() } catch { /* abort is best effort */ }
      resolve({ ok: false, error: 'probe-timeout' })
    }, timeoutMs)
    if (typeof timer?.unref === 'function') timer.unref()
  })
  const answered = (async () => {
    try {
      const stream = llm.stream({
        provider: route.provider,
        model: route.model,
        messages: [{ role: 'user', content: [{ type: 'text', text: 'ping' }] }],
        maxTokens: 1,
        signal: controller.signal,
      })
      for await (const chunk of stream) {
        if (chunk?.type !== 'finish') continue
        const kind = chunk?.reason?.kind
        if (kind === 'error' || kind === 'aborted') {
          return { ok: false, error: String(chunk?.reason?.failure?.message ?? kind) }
        }
        return { ok: true }
      }
      return { ok: true }
    } catch (error) {
      return { ok: false, error: String(error?.message ?? error) }
    }
  })()
  try {
    return await Promise.race([answered, timedOut])
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Apply the availability probe to a decided route: an OpenAI route the machine cannot serve is
 * replaced by the configured child route (the deployment's DeepSeek default), and the reason is
 * carried in the result and written to the log. Every other route passes through untouched.
 *
 * @param ctx - Cordis context.
 * @param decided - the route `delegationRoute` chose, with its `source`.
 * @param defaults - the configured `{ provider, model }` child route.
 * @returns The route the child actually starts on.
 */
async function withProbe(ctx, decided, defaults) {
  if (!isOpenAiRoute(decided)) return decided
  const probe = await probeModelRoute(ctx, decided)
  if (probe.ok) return decided
  const fallback = { ...defaults }
  try {
    ctx.logger?.warn?.(`orchestrator: ${decided.provider}/${decided.model} failed its availability probe (${probe.error}); the child starts on ${fallback.provider}/${fallback.model}`)
  } catch {
    // Logging must not take the delegation down.
  }
  return {
    ...fallback,
    source: 'probe-fallback',
    cause: 'provider-unavailable',
    from: { provider: decided.provider, model: decided.model },
  }
}

/**
 * The route a delegation starts its child on, and where the decision came from.
 *
 * An explicit provider/model from the orchestrator WINS: `childRouteFor` has already refused
 * anything outside the allowed child routes, so this is the caller's choice, not a suggestion.
 * Without one, the role's own route from `@cc/dsh-role-model` is used — a rule that exists for
 * the role must not be replaced by the configured default, and the child's first request is
 * prepared from these options, before `agent/created` could select anything. A role without a
 * rule keeps the configured default. `source` names which of the four happened so the delegation
 * result carries the reason.
 *
 * THE ROLE'S ROUTE IS THE ONE THE MACHINE CAN START. `startRouteFor` answers the rule's primary
 * when its provider has a credential record and the rule's fallback when it does not; asking for
 * the primary here is what started four ARCHITECT children on `openai-codex/gpt-6.2-sol` with no
 * grant, and the harness could not switch them after the first failed request (the step retries
 * with its fixed selection). `source: 'role-fallback'` with `cause: 'provider-unavailable'`
 * records that decision instead of a failed turn.
 *
 * @param ctx - Cordis context (for the optional `roleModel` service).
 * @param args - delegate_task arguments.
 * @param defaults - the configured `{ provider, model }` child route.
 * @param preset - the preset the child will run.
 * @returns `{ provider, model, source, cause? }` with source 'orchestrator' | 'role-rule' |
 *   'role-fallback' | 'probe-fallback' | 'default'.
 */
export async function delegationRoute(ctx, args, defaults, preset) {
  const provider = typeof args?.provider === 'string' ? args.provider.trim() : ''
  const model = typeof args?.model === 'string' ? args.model.trim() : ''
  const route = childRouteFor(ctx, args, defaults)
  let decided
  if (provider !== '' || model !== '') {
    decided = { ...route, source: 'orchestrator' }
  } else {
    let roleModel
    try {
      roleModel = ctx.get?.('roleModel')
    } catch {
      roleModel = undefined
    }
    if (typeof roleModel?.startRouteFor === 'function') {
      let started
      try {
        started = await roleModel.startRouteFor(preset)
      } catch {
        started = null
      }
      if (started !== null && typeof started.provider === 'string' && typeof started.model === 'string') {
        decided = {
          provider: started.provider,
          model: started.model,
          source: started.source === 'role-fallback' ? 'role-fallback' : 'role-rule',
          ...(started.cause === undefined ? {} : { cause: started.cause }),
        }
      }
    }
    if (decided === undefined) {
      const roleRoute = roleModel?.primaryRouteFor?.(preset) ?? null
      if (roleRoute !== null && typeof roleRoute.provider === 'string' && typeof roleRoute.model === 'string') {
        decided = { provider: roleRoute.provider, model: roleRoute.model, source: 'role-rule' }
      }
    }
    if (decided === undefined) decided = { ...route, source: 'default' }
  }
  return await withProbe(ctx, decided, defaults)
}

/**
 * The route a child's recorded REQUEST actually used, from its `request/header` event.
 *
 * THE HEADER IS THE MEASUREMENT. `delegationRoute` decides what to ASK for; what ran is what
 * the harness logged: a provider without `agentOptions` keeps its own route, and
 * `@cc/dsh-role-model` may move a session between requests. The loop logs the full canonical
 * header on `initial`, `resume`, `change` and `series`, and `modelSelection.lastUsed` projects
 * the same `config`; folding this event is the same fact without a second read. An effort the
 * adapter defaulted is not a budget the machine chose, so it stays absent.
 *
 * @param header - `event.data.header` of a `request/header` session event.
 * @returns `{ provider, model, reasoningEffort? }`, or null when the header names no route.
 */
export function measuredRouteOf(header) {
  const config = header?.config
  const defaulted = header?.adapterDefaults?.reasoningEffort === true
  return routeOfSelection({
    provider: config?.provider,
    model: config?.model,
    reasoningEffort: defaulted ? undefined : config?.reasoningEffort,
  })
}

/**
 * The same route shape from the `modelSelection.lastUsed` projection, which already omits an
 * effort the adapter defaulted. Used once right after the link, for a child whose first request
 * beat the link: the event listener cannot have seen a header that preceded it.
 *
 * @param selection - `{ provider, model, reasoningEffort? }` or null.
 * @returns the route, or null when the value names none.
 */
export function routeOfSelection(selection) {
  const provider = typeof selection?.provider === 'string' ? selection.provider.trim() : ''
  const model = typeof selection?.model === 'string' ? selection.model.trim() : ''
  if (provider === '' || model === '') return null
  const effort = typeof selection?.reasoningEffort === 'string' ? selection.reasoningEffort.trim() : ''
  return { provider, model, ...(effort === '' ? {} : { reasoningEffort: effort }) }
}

/**
 * The task a role row is busy with FOR THIS DELEGATION: '' when the recorded session can take the
 * brief, otherwise the task id the row is working.
 *
 * A ROLE'S SESSION IS A SOCKET, NOT A QUEUE. While it is still running ANOTHER task, a second
 * brief delivered to it is executed INSIDE the first task's turn: measured 2026-11-12, a ledger
 * brief landed in the child working the stored band, and neither the timeline nor the interrupt
 * could tell the two apart afterwards.
 *
 * THE SAME TASK IS A CONTINUATION, NOT A SECOND BRIEF. A child that dies without an ending event
 * leaves its role row `active` with `currentTaskId` (measured 2026-12-02: BACKEND 65173473
 * after a restart), and re-delegating that task is the work resuming, not a second brief: the row
 * names this very task, so the socket is free for it. Only another task, or a caller that names
 * no task at all, makes the row busy.
 *
 * @param knownAgent - The role row from the taskboard, if any.
 * @param taskId - The task the delegation is for ('' when the caller names none).
 * @returns The task id the row is busy with, or '' when it is free for this delegation.
 */
function busyTaskOf(knownAgent, taskId) {
  if (knownAgent === undefined) return ''
  if (knownAgent.status !== 'active') return ''
  const working = typeof knownAgent.currentTaskId === 'string' ? knownAgent.currentTaskId : ''
  if (working === '') return ''
  if (taskId !== '' && working === taskId) return ''
  return working
}

/**
 * Whether a role's existing child session can take this brief. Only the same tool set is
 * safe: a session keeps the composition it was created with, and a brief that promises
 * shell access to a session without one (or the reverse) is a lie the child cannot fix.
 *
 * @param knownAgent - The role row from the taskboard, if any.
 * @param preset - Preset id the delegation is about to use.
 * @param taskId - The task the delegation is for; the same task reuses its own session.
 * @returns True when the recorded session can be messaged instead of starting a new one.
 */
export function canReuseAgent(knownAgent, preset, taskId = '') {
  if (knownAgent === undefined) return false
  if (typeof knownAgent.sessionId !== 'string' || knownAgent.sessionId === '') return false
  if (knownAgent.preset !== preset) return false
  return busyTaskOf(knownAgent, taskId) === ''
}

/**
 * Why a known role's session is not reused, or undefined when it is reused (or absent).
 *
 * @param knownAgent - The role row from the taskboard, if any.
 * @param role - Role name, for the sentence.
 * @param preset - Preset id the delegation is about to use.
 * @param taskId - The task the delegation is for; the same task is a continuation.
 * @returns The note for the delegation result, or undefined.
 */
export function reuseNoteFor(knownAgent, role, preset, taskId = '') {
  if (knownAgent === undefined || canReuseAgent(knownAgent, preset, taskId)) return undefined
  if (typeof knownAgent.sessionId !== 'string' || knownAgent.sessionId === '') return undefined
  const busy = busyTaskOf(knownAgent, taskId)
  if (busy !== '') return `the existing ${role} session is still running task ${busy}; a fresh session was started instead of queueing a second brief into it`
  const previous = typeof knownAgent.preset === 'string' && knownAgent.preset !== '' ? knownAgent.preset : 'pre-preset'
  return `the existing ${role} session was created with the ${previous} composition, not ${preset}`
}

/**
 * Mark a task blocked with the code a taskboard write refused it for.
 *
 * The row is the record of WHY the delegation did not happen; a refusal that leaves no trace
 * makes the next reader start the same work again. Best effort by design: when the refusal
 * was `other_chat` or `not_found`, the block write is refused for the same reason and the
 * row is left exactly as it was.
 *
 * @param taskboard - The taskboard service.
 * @param cwd - Session workspace.
 * @param id - Task id.
 * @param code - The refusal code to record.
 * @param extra - Optional extra taskpatch fields.
 */
function noteRefusal(taskboard, cwd, id, code, extra = {}) {
  try {
    const current = taskboard.get(cwd, id)
    if (current === undefined) return false
    const patched = taskboard.update(cwd, {
      id,
      expectedRevision: current.revision,
      chatId: current.chatId ?? '',
      patch: {
        status: 'blocked',
        reason: `delegation refused: ${code}`,
        result: { risks: [`delegation refused: ${code}`] },
        ...extra,
      },
    })
    return patched?.ok === true
  } catch {
    return false
  }
}

/**
 * The architect's decision in one Analysis Record, or the refusal that says what to write.
 *
 * DEC-002 says an architectural change is consulted before it starts; until now nothing checked
 * it, so a delegation that declared `architectureImpact` went straight to implementation.
 * The consultation already has a home in the record's schema: `decisions[]` with an id starting
 * `ARCH-`. One such decision covers every delegation of that initiative that declares
 * `architectureImpact` - the rule is one per initiative, not one per task - and an existing record
 * needs no migration: a record without one simply cannot start architectural work until the
 * architect's decision is written. The caller decides when to ask; this function only reads.
 *
 * @param service - The analysis service (`ctx.get('analysis')`), which owns the record.
 * @param cwd - Session workspace.
 * @param initiative - The Analysis Record id the delegation named.
 * @returns `{ok:true, decisionId}` when the decision is there; `{ok:false, code, message}` when
 *   it is not, or when the record cannot be read (the gate that reads the same record has
 *   already answered that case, so an unreadable record is not this check's refusal).
 */
export function architectConsultation(service, cwd, initiative, requirementIds = []) {
  const id = String(initiative ?? '').trim()
  if (id === '' || typeof service?.read !== 'function') return { ok: true, skipped: true }
  let read
  try {
    read = service.read(cwd, { initiative: id })
  } catch {
    return { ok: true, skipped: true }
  }
  if (read?.ok !== true || read.exists !== true || read.record === undefined) return { ok: true, skipped: true }
  // THE DECISION MUST SETTLE THIS DELEGATION'S REQUIREMENT, NOT MERELY WEAR THE PREFIX. An ARCH-
  // decision for another requirement of the same record is a decision about other work.
  const wanted = (Array.isArray(requirementIds) ? requirementIds : []).map((entry) => String(entry).trim()).filter((entry) => entry !== '')
  const decisions = Array.isArray(read.record.decisions) ? read.record.decisions : []
  const decision = decisions.find((entry) => {
    if (typeof entry?.id !== 'string' || !entry.id.trim().toUpperCase().startsWith('ARCH-')) return false
    const named = Array.isArray(entry.requirementIds) ? entry.requirementIds.map((value) => String(value)) : []
    return wanted.some((requirementId) => named.includes(requirementId))
  })
  if (decision !== undefined) return { ok: true, decisionId: decision.id }
  return {
    ok: false,
    code: 'architect_consult_required',
    message: `delegate_task: this change declares architectureImpact and the Analysis Record "${id}" holds no architect decision that names ${wanted.length === 0 ? 'a requirement of this delegation (the delegation names none - pass requirementIds)' : `one of its requirements (${wanted.join(', ')})`}. Record one in its decisions[] with an id starting ARCH- AND requirementIds naming the requirement it settles (analysis_upsert): the decision itself, its rationale, the alternatives it rejects, the components and invariants it keeps, the checks that prove the change, and the rollback path; then delegate again (DEC-002).`,
  }
}

/**
 * Whether this agent is the ROOT of its session tree (policy section + delegate_task).
 *
 * Depth alone is not enough: a subagent child can report `delegationDepth: 0` and still name
 * its parent (`parentSession`) or label itself `origin: 'subagent'` - measured in
 * @cc/dsh-notify's core, and a child that is treated as a root gets a second top to the tree
 * and the delegation tool. The same lineage signals the taskboard uses decide it here.
 *
 * @param agent - The agent a session was created for.
 * @returns True for a root session, false for a delegated child.
 */
export function isRootAgent(agent) {
  const header = agent?.session?.header
  const depth = Number(header?.delegationDepth ?? 0)
  if (Number.isFinite(depth) && depth > 0) return false
  if (typeof header?.parentSession === 'string' && header.parentSession !== '') return false
  if (header?.origin === 'subagent') return false
  return true
}

/**
 * Register the policy and the delegation tool.
 *
 * @param ctx - Cordis context.
 * @param config - Raw plugin config.
 */
export function apply(ctx, config = {}) {
  // ONE CLASSIFIER FOR DELEGATION AND CLOSE (ARCH-LANE-1 / B20): the taskboard reads this
  // service at close instead of keeping a second list of contract/data paths.
  try {
    ctx.provide('changeClass', { classify: (input) => computeChangeClass(input) })
  } catch {
    // A composition without provide (a proof harness) still gets the delegation gate below.
  }
  const provider = typeof config.provider === 'string' && config.provider !== '' ? config.provider : 'spawn'
  const childProvider = typeof config.childProvider === 'string' && config.childProvider !== '' ? config.childProvider : 'deepseek-official'
  const childModel = typeof config.childModel === 'string' && config.childModel !== '' ? config.childModel : 'deepseek-flash'
  const maxBriefChars = Number.isSafeInteger(config.maxBriefChars) && config.maxBriefChars > 0 ? config.maxBriefChars : 20000
  const promptSections = config.promptSections !== false

  const definition = defineTool({
    name: 'delegate_task',
    description: `Create one task (or attach taskId), render a self-contained brief, start a child on the role preset and link its session. Roles: UX/UI, BACKEND, DEVOPS, RESEARCH, CONTEXT, REVIEWER, TESTER, DOCS; another role needs an explicit preset. DEVOPS owns the running deployment and runs one live deployment task per chat: a second is refused with devops_lane_busy. While this chat's board holds more than \${BOARD_WIP_LIMIT} unclosed tasks a NEW task is refused with board_limit and only TESTER and CRITIC may be delegated; the refusal names the unclosed total, how many rows wait for acceptance and the verification debt behind the limit. Attaching to an already open task with taskId stays allowed. Every task needs a basis: reqIds/reqId (an existing requirement), chore:true with choreReason (side work), or a new requirement added with capability and newRequirementWhy; a task without one is refused req_required with those three exits. The analysis plugin also refuses a new L1/L2 task with \`debt_limit\` while more than its threshold of requirements is still planned and the latest traced closure proved none; TESTER, CRITIC, the read-only presets and an attach always pass. A near-duplicate new role is refused unless forceRole. Pass provider/model only when the default route cannot do the work.`,
    parameters: {
      title: { type: 'string', required: true, description: 'Short task title.' },
      role: { type: 'string', required: true, description: 'Specialist role, e.g. UX/UI, BACKEND, DEVOPS, RESEARCH, CONTEXT, REVIEWER, TESTER, DOCS. The roles this workspace already has are listed in your policy section - reuse one of those exact names; all fitting tasks belong to it.' },
      preset: { type: 'string', enum: PRESET_IDS, description: 'Tool composition for the child. Omit to derive it from the role; pass it explicitly when the role is a specialty outside the ten (e.g. a migration under preset backend). PRESENTER is a role name too: use it for a deck, a board or an animated explanation instead of DUMMY. AUDIT is not accepted as a name at all - use REVIEWER to judge a change or TESTER to measure and attack.' },
      roleDescription: { type: 'string', description: 'Optional one-line responsibility zone for a newly created specialist.' },
      objective: { type: 'string', required: true, description: 'The outcome in one paragraph, not the activity.' },
      scope: { type: 'array', items: { type: 'string' }, description: 'What the child may touch. Entries are claimed as paths (a file with its extension, a directory with its trailing slash; prose after the path is ignored), and delegate_task refuses a scope that collides with an active task\'s file.' },
      nonScope: { type: 'array', items: { type: 'string' }, description: 'What the child must not touch, with the reason.' },
      acceptance: { type: 'array', items: { type: 'string' }, description: 'How you will judge the result.' },
      oracle: { type: 'string', description: 'The executable oracle: the command or check that measures the result, quoted in the brief before any code is written. Required when no acceptance criterion is given (oracle_required).' },
      verification: { type: 'string', enum: ['proof', 'case', 'independent'], description: 'P2 verification level for the task the child owns. proof: the child runs the product and quotes it (L0). case: proof plus one case when the behaviour is worth pinning (L1). independent: another preset writes and runs the acceptance case against a wrong-product red, and every criterion must be covered (L2, or a risk trigger: contract, data, architecture, security, money, migration, concurrency). Default proof: the standard is proportional, not a full cycle for every task.' },
      criteria: { type: 'array', items: { type: 'object', properties: { id: { type: 'string', description: 'Stable id, for example AC-1.' }, text: { type: 'string', description: 'One checkable sentence.' } }, additionalProperties: false, description: 'Acceptance criteria with stable ids. A bare string gets AC-n. Required for level independent: without criteria there is nothing for a case to cover.' } },
      constraints: { type: 'array', items: { type: 'string' }, description: 'Standing rules the work must obey (no new dependency, no schema change, keep the public CLI). Rendered into the child brief with the rest of the contract.' },
      inputs: { type: 'array', items: { type: 'string' }, description: 'Files, decisions and links the child needs.' },
      timebox: { type: 'string', description: 'Optional timebox or stopping condition.' },
      parentTaskId: { type: 'string', description: 'Optional parent task id.' },
      taskId: { type: 'string', description: 'Attach this delegation to an existing task instead of creating a second one. The task must not be done, cancelled or paused, and its role must match.' },
      reqIds: { type: 'array', items: { type: 'string' }, description: 'The existing requirements this task implements (REQ-001). Required when delegate_task CREATES the task, unless chore is true with a choreReason (side work) or the requirement is added first with capability and newRequirementWhy; an attach with taskId carries its own basis.' },
      reqId: { type: 'string', description: 'One requirement id for a single-requirement task; merged with reqIds.' },
      chore: { type: 'boolean', description: 'true when the work is justified side work rather than a requirement; needs a non-empty choreReason. A standalone review that implements no requirement is a chore with the reason stated. The third basis is a new requirement added with capability and newRequirementWhy.' },
      choreReason: { type: 'string', description: 'Why this chore is needed; required with chore:true.' },
      legacyAttach: { type: 'boolean', description: 'Explicitly continue a task that predates the analysis contour without an Analysis Record. Only valid with taskId and with no changeClass/analysisId/requirementIds/architectureImpact. A fresh task attach without this flag is refused analysis_required.' },
      debtWaiver: { type: 'object', properties: { reason: { type: 'string', description: 'Why the work starts while the evidence debt is over the threshold.' }, by: { type: 'string', enum: ['human'], description: 'Only the owner can waive the debt gate; an agent cannot.' } }, additionalProperties: false, description: 'The owner\'s explicit waiver of debt_limit: a non-empty reason and by:"human" are both required. It removes the refusal for this ONE delegation and appends a waiver event to the state journal; it does not change the debt itself.' },
      forceRole: { type: 'boolean', description: 'Allow a role name that resembles an existing one. Use only for a genuinely different specialty; naming the work with the existing role is almost always right.' },
      cwd: { type: 'string', description: 'Optional working directory; inherits the parent cwd.' },
      priority: { type: 'string', enum: ['low', 'normal', 'high'], description: 'Task priority.' },
      class: { type: 'string', enum: ['incident', 'committed', 'improvement', 'invariant'], description: 'Incident bypasses board_limit and holds the reserved lane (two incidents, one blocker); only the owner or an agent carrying the owner\'s verbatim quote may set it. Omit for committed work.' },
      severity: { type: 'string', enum: ['blocker', 'major', 'minor'], description: 'Only with class incident; one blocker in the lane.' },
      classBy: { type: 'object', additionalProperties: false, properties: { by: { type: 'string', enum: ['owner', 'agent'] }, quote: { type: 'string' } }, description: 'Who set the class: {by:"owner"} or {by:"agent", quote:<owner verbatim words>}.' },
      classPreview: { type: 'boolean', description: 'Return ONLY the computed change class, the paths that drove it and what the call would need; creates no task and starts no child. The class is the delegation gate\'s own computeChangeClass, so a caller can write the rest of the call knowing it.' },
      changeClass: { type: 'string', enum: ['L0', 'L1', 'L2'], description: 'Proportional analysis gate. L0 = a question or a local fix with no contract/architecture change and no Analysis Record; L1 = a contained feature inside the existing components; L2 = a cross-component, contract or data change. L1/L2 need analysisId + requirementIds and a ready record; L0 passes without one. When the analysis service is not mounted this is ignored (legacy behaviour).' },
      analysisId: { type: 'string', description: 'The Analysis Record initiative id in docs/analysis/<initiative>.json. Required for L1/L2; the gate refuses analysis_required when it is missing or not ready, and analysis_stale when an affected requirement or the design map moved.' },
      requirementIds: { type: 'array', items: { type: 'string' }, description: 'The requirement ids this delegation implements, from the Analysis Record. The task is traced onto each one before the child starts.' },
      architectureImpact: { type: 'boolean', description: 'True when this delegation changes architecture, data or a contract. The gate then also refuses analysis_stale when the design map moved past designRef.mapRev.' },
      provider: { type: 'string', description: 'Optional child route provider, paired with model. Omit for the configured default. Only a route enabled in Subagent model selection is accepted, and only when the default route is throttled or cannot do the job.' },
      model: { type: 'string', description: 'Optional child route model, paired with provider. Omit for the configured default. Highspeed variants are refused by the model guard.' },
    },
    output: {
      schema: { type: 'json' },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
    },
    async execute(args, exec) {
      const parent = exec.agent
      if (parent === undefined) throw new Error('delegate_task requires a calling agent')
      // E-W4b: THE CLASS BEFORE THE REST OF THE CALL. classPreview answers with the class the scope
      // would get, the paths that drove it and what the call would need; it creates nothing - no
      // task, no child, no board write - so a caller can write the rest of the delegation knowing
      // the class. The class itself comes from computeChangeClass, the same source the gate uses.
      if (args.classPreview === true) return { ok: true, classPreview: changeClassPreview(args) }
      const role = typeof args.role === 'string' ? args.role.trim() : ''
      if (role === '') throw new Error('delegate_task: role is required (for example BACKEND, UX/UI, RESEARCH, REVIEWER, DOCS; reuse one role across tasks)')
      // A role names the task, a preset names the tools. Resolve it before any
      // taskboard write: a child started on the wrong composition does work that has
      // to be thrown away, and an explicit preset is the escape hatch for a role
      // outside the nine.
      // AUDIT IS REFUSED AS A NAME, not merely unmapped. Unmapped alone would still let
      // `role: "AUDIT", preset: "reviewer"` through, which is exactly the ambiguity: one label
      // whose tool set depends on the call. The board keeps the rows it already has as
      // history; new work must name the job.
      if (normalizeRole(role) === 'audit') {
        throw new Error(`delegate_task: "AUDIT" is two jobs, not one role. Use REVIEWER to judge a change (preset reviewer) or TESTER to measure and attack a running behaviour (preset tester); the critic seat is merged into TESTER, and an AUDIT name already on the board stays there as history.`)
      }
      const preset = typeof args.preset === 'string' && args.preset !== '' ? args.preset : presetForRole(role)
      if (preset === undefined) {
        throw new Error(`delegate_task: role "${role}" names none of the ten tool compositions (${PRESET_IDS.join(', ')}). Reuse one of those role names (CRITIC/QA/TESTER map to the acceptance seat, CONTEXT/GATHERER to reconnaissance), or pass preset explicitly when the role is a genuine specialty.`)
      }
      if (!PRESET_IDS.includes(preset)) {
        throw new Error(`delegate_task: "${preset}" is not one of the role presets (${PRESET_IDS.join(', ')}).`)
      }
      // Resolve the route before any taskboard write: an unavailable child route
      // must fail the call, not leave a task row that says a child is coming.
      const childRoute = await delegationRoute(ctx, args, { provider: childProvider, model: childModel }, preset)
      const childCwd = typeof args.cwd === 'string' && args.cwd !== '' ? args.cwd : workingDir(parent)
      const taskCwd = workingDir(parent)
      let taskboard
      try {
        taskboard = ctx.get('taskboard')
      } catch {
        taskboard = undefined
      }
      if (taskboard === undefined) throw new Error('delegate_task: the taskboard is reloading; start a new conversation or retry')
      // A ROLE BELONGS TO A CHAT, NOT TO THE WORKSPACE.
      // A specialist session is a direct child of the chat that started it: the subagent
      // runtime refuses delivery from any other chat, and the ledger row records its owner in
      // `chatSessionId`. So the role this call may continue is THIS chat's row only. Measured
      // 2026-11-13: a new chat resolved the workspace-global row, treated another chat's
      // sleeping child as a reuse candidate, called `sendMessage` on it, and reported the
      // runtime's refusal as if the role had died - while the same global row also refused a
      // different preset and a similar name that belonged to somebody else's history.
      // Everything below (reuse, preset conflict, legacy refusal, similar-name check) reads
      // this chat's rows; the workspace history stays readable for the human and for
      // carry-forward, which is the one place it is wanted.
      const chatId = parent.id
      // WORK IN FLIGHT HAS A CEILING. A new executor on an already-overfull board does not
      // shorten the queue, it lengthens it; only the checkers can close work someone else
      // built. The count is this chat's board, read through the SAME taskboard.list({ chatId })
      // the devops lane below uses, and done/cancelled rows are not work in flight. An attach
      // (taskId) adds no unclosed work, so it is not refused: the ceiling is on NEW work.
      const attachTaskId = typeof args.taskId === 'string' && args.taskId !== '' ? args.taskId : ''
      // AN INCIDENT BYPASSES THE WORK-IN-FLIGHT CEILING (ARCH-INCIDENT-1). The taskboard owns
      // the owner check and the reserved lane (two incidents, one blocker); here the incident
      // is simply not new in-flight work.
      if (preset !== 'tester' && attachTaskId === '' && args.class !== 'incident') {
        let unclosed = []
        try {
          unclosed = taskboard.list(taskCwd, { chatId }).filter((task) => task !== null && typeof task === 'object'
            && !['done', 'cancelled'].includes(task.status))
        } catch {
          unclosed = []
        }
        const awaitingAcceptance = unclosed.filter((task) => task.status === 'review').length
        if (unclosed.length > BOARD_WIP_LIMIT) {
          throw new Error(`delegate_task: board_limit - this chat's board holds ${unclosed.length} unclosed tasks, more than the limit of ${BOARD_WIP_LIMIT}, and ${awaitingAcceptance} of them are waiting for acceptance (status review). The limit is about verification debt, not throughput: each change must be proved working before the next one starts (minimal viable change), so more than ${BOARD_WIP_LIMIT} unclosed tasks is work piling up unproven, not progress. While the board is over the limit a NEW task is refused: only the checker may be delegated a new task (TESTER), and attaching to an already open task with taskId is allowed. Finish, prove or close open work with task_close or task_cancel before delegating a new ${role}.`)
        }
      }
      // DEVOPS OWNS THE RUNTIME LANE, AND ONE LANE HOLDS ONE LIVE TASK. The runtime is a
      // shared resource, not a tool: a second deployment restarts or replaces what the
      // open task is still measuring, and the restart ends that task's running child.
      // The refusal keys on the LEDGER's own status of a task whose preset is devops,
      // never on the brief's wording: a word list cannot tell 'restart the stand' from
      // 'read the restart section of the docs', and a wrong refusal is worse than none.
      // Attaching to the open task is how a follow-up brief reaches the same seat, so the
      // attach id is excluded; a task in review is settled work awaiting acceptance and
      // does not hold the lane.
      if (preset === 'devops') {
        const attachId = typeof args.taskId === 'string' && args.taskId !== '' ? args.taskId : ''
        const live = (() => {
          try {
            return taskboard.list(taskCwd, { chatId }).filter((task) => task !== null && typeof task === 'object'
              && task.preset === 'devops'
              && task.id !== attachId
              && ['open', 'active', 'blocked', 'paused'].includes(task.status))
          } catch {
            return []
          }
        })()
        if (live.length > 0) {
          const named = live.slice(0, 3).map((task) => String(task.id) + ' (' + String(task.status) + ', ' + String(task.role ?? 'DEVOPS') + '): ' + String(task.title ?? 'untitled')).join('; ')
          throw new Error('delegate_task: devops_lane_busy - the runtime lane runs ONE live deployment task per chat, and the board still holds ' + (live.length === 1 ? 'one' : String(live.length)) + ': ' + named + '. A second deployment would restart or replace the runtime the open task is measuring and end its running child. Attach to it with taskId, or accept and close it with task_close, before delegating the next deployment. Delegations to other roles are unaffected.')
        }
      }
      // SCOPE IS THE CLAIM, AND TWO LIVE TASKS CANNOT CLAIM ONE FILE. The scope list is not
      // only a brief field: it is the file or directory the child is about to touch. A second
      // child whose scope names the same file (or a directory that contains it) is refused
      // BEFORE its row or its child exists, so the collision cannot be discovered by the two
      // children overwriting each other. Only an active task holds a claim: open rows are plans,
      // review rows are settled work, and a batch creates several open rows for one seat.
      const activeScopeHolders = () => {
        let rows = []
        try {
          rows = taskboard.list(taskCwd, { chatId })
        } catch {
          rows = []
        }
        const holders = []
        for (const row of Array.isArray(rows) ? rows : []) {
          if (row === null || typeof row !== 'object' || row.status !== 'active') continue
          let full
          try {
            full = taskboard.get(taskCwd, row.id)
          } catch {
            full = undefined
          }
          const scope = Array.isArray(full?.scope) ? full.scope : []
          if (scope.length === 0) continue
          holders.push({ id: row.id, role: row.role ?? '', title: full?.title ?? row.title ?? '', scope })
        }
        return holders
      }
      const refuseScopeCollision = (scope, selfId) => {
        const holders = activeScopeHolders().filter((holder) => holder.id !== selfId)
        const clash = scopeConflict(scope, holders, taskCwd)
        if (clash === undefined) return
        throw new Error(`delegate_task: scope_overlap - task "${clash.task.id}" (${clash.task.role || 'role unknown'}) is active and already claims "${clash.claim}"; this task's scope claims "${clash.path}", and two subagents cannot work on one file. Narrow this task's scope, close "${clash.task.id}" first, or attach to it with taskId.`)
      }
      // A fresh chat does not know the ledger, so the model invents AUDIT where BACKEND
      // already exists. Refusing before a task exists is a correction; the catalog in the
      // policy section is the choice it should have seen. forceRole is the escape hatch.
      const knownAgent = (() => {
        try {
          return taskboard.findAgent(taskCwd, role, chatId)
        } catch {
          return undefined
        }
      })()
      // A ROLE LABEL KEEPS ONE TOOL SET, AND A LEGACY ROW IS NOT A ROLE.
      // Two measured lies this closes, both from ~/tasks/autolabel_pipeline (2026-11-11):
      //   - `AUDIT` was delegated once as a reviewer and once as a critic; the second
      //     registration rewrote the row's preset, so the catalog offered one role where two
      //     specialties had worked and the next reviewer brief landed on critic tools.
      //   - `DASHBOARD`/`BRIDGE`/`CORRECTIONS`/`FPS` rows predate presets, and continuing them
      //     re-created the name on a composition nobody chose.
      // Both are refused before a task row exists; forceRole is the explicit escape hatch.
      const knownPreset = typeof knownAgent?.preset === 'string' ? knownAgent.preset.trim() : ''
      if (knownAgent !== undefined && knownPreset === '' && args.forceRole !== true) {
        throw new Error(`delegate_task: role "${knownAgent.role}" is a legacy row from before role presets - its child's tool set is unknown, so it cannot be reused. Name this work with one of the ten roles (${PRESET_IDS.join(', ')}), or pass forceRole: true with an explicit preset to re-compose it deliberately.`)
      }
      if (knownAgent !== undefined && knownPreset !== '' && knownPreset !== preset && args.forceRole !== true) {
        throw new Error(`delegate_task: role "${knownAgent.role}" is already the [${knownPreset}] role in this workspace, and a role label keeps one tool set. ${knownPreset === 'reviewer' || preset === 'reviewer' ? 'REVIEWER judges a change while CRITIC attacks a running behaviour - use the role that owns this work. ' : ''}Pass forceRole: true only to deliberately re-compose the role.`)
      }
      if (knownAgent === undefined && args.forceRole !== true) {
        let agents = []
        try {
          // This chat's names only: a role another chat already uses is not a reason to refuse
          // the name here - its specialist is unreachable from this chat, so the name is
          // reused for a NEW child, and only a name this chat itself uses is "written
          // differently".
          agents = taskboard.agents(taskCwd, chatId)
        } catch {
          agents = []
        }
        const similar = agents.filter((agent) => roleMatches(agent.role, role))
        if (similar.length > 0) {
          const names = similar.map((agent) => `"${agent.role}"`).join(', ')
          throw new Error(`delegate_task: "${role}" is ${names} written differently. Reuse that exact role name; pass forceRole: true only if this is a genuinely different specialty.`)
        }
      }

      // A legacy attach is an EXPLICIT declaration for a task that predates the analysis
      // contour. It is never inferred from omitted arguments or from a timestamp; the root
      // must say legacyAttach: true on the attach call.
      const attachId = typeof args.taskId === 'string' ? args.taskId.trim() : ''
      const explicitAttach = args.changeClass !== undefined
        || args.analysisId !== undefined
        || args.requirementIds !== undefined
        || args.architectureImpact === true
      const legacyAttach = attachId !== '' && args.legacyAttach === true && !explicitAttach
      // ANALYSIS BEFORE DECOMPOSITION, AND ONLY WHEN THE SERVICE IS MOUNTED.
      // The analysis row is deliberately NOT in `inject`: a composition without it must keep
      // the legacy delegation behaviour, so the gate is looked up here and skipped when absent.
      // A refusal happens BEFORE any taskboard write: "no task row and no child" is the only
      // answer that cannot leave work in flight. L0 is answered by the gate without reading a
      // record, which is what keeps a local fix proportional.
      // THE CLASS IS COUNTED BEFORE THE GATE READS A RECORD, AND A CLASS MAY BE RAISED, NEVER
      // LOWERED - the same rule task_close applies. A declaration heavier than the diff only adds
      // gates (an owner may always be stricter); a lighter one hides them, and it is named with the
      // class the diff answers. The computed class itself never changes.
      const computedClass = computeChangeClass({ scope: args.scope, architectureImpact: args.architectureImpact === true })
      const scopeNamesPaths = Array.isArray(args.scope) && args.scope.some((entry) => typeof entry === 'string' && entry.trim() !== '' && !entry.trim().includes(' '))
      const CLASS_WEIGHT = { L0: 0, L1: 1, L2: 2 }
      const declaredClass = typeof args.changeClass === 'string' ? args.changeClass : ''
      const lowered = scopeNamesPaths && declaredClass !== ''
        && (CLASS_WEIGHT[declaredClass] ?? 0) < CLASS_WEIGHT[computedClass]
      if (lowered) {
        return {
          ok: false,
          code: 'change_class_mismatch',
          message: `delegate_task: the declared changeClass ${declaredClass} is lighter than the diff: ${computedClass}. A class may be raised, never lowered: declare ${computedClass} (or a heavier class). ` +
            (computedClass === 'L2'
              ? 'The scope touches a contract, the architecture or data; declare L2 and carry an Analysis Record.'
              : computedClass === 'L0'
                ? 'A single local file with no contract or data change is L0: one task and a proof run, no record.'
                : 'The scope is contained work: declare L1.'),
          declared: declaredClass,
          computed: computedClass,
          computedClass,
          acceptedChangeClass: computedClass,
        }
      }
      let analysisGate
      let analysisService
      try {
        analysisService = ctx.get('analysis')
      } catch {
        analysisService = undefined
      }
      // INVARIANT MIGRATIONS (ARCH-MIGRATION-1 / B19): the class is admitted only with measured
      // green cases for the affected requirements and with no docs/cases edit in the diff. Both
      // refusals happen before a task row or a child exists.
      if (args.class === 'invariant' && attachId === '' && legacyAttach === false) {
        const caseEdit = invariantScopeRefusal(args.scope)
        if (caseEdit !== null) return caseEdit
        if (analysisService === undefined || typeof analysisService.invariant !== 'function') {
          return { ok: false, code: 'invariant_unproven', message: 'delegate_task: an invariant migration needs measured green cases, but the analysis service is not mounted; no task was created' }
        }
        const measured = analysisService.invariant(taskCwd, {
          initiative: typeof args.analysisId === 'string' ? args.analysisId.trim() : '',
          requirementIds: Array.isArray(args.requirementIds) ? args.requirementIds : [],
        })
        if (measured?.ok !== true) {
          return { ok: false, code: measured?.code === 'invariant_unproven' ? 'invariant_unproven' : 'invariant_unproven', message: typeof measured?.message === 'string' ? measured.message : 'delegate_task: the invariant migration has no measured green case; no task was created' }
        }
      }
      if (analysisService !== undefined && typeof analysisService.gate === 'function') {
        const gated = analysisService.gate(taskCwd, {
          initiative: typeof args.analysisId === 'string' ? args.analysisId.trim() : '',
          requirementIds: Array.isArray(args.requirementIds) ? args.requirementIds : [],
          architectureImpact: args.architectureImpact === true,
          changeClass: typeof args.changeClass === 'string' ? args.changeClass : undefined,
          role,
          preset,
          legacyAttach,
          ...(args.debtWaiver === undefined ? {} : { waiver: args.debtWaiver }),
        })
        if (gated?.ok !== true) {
          return {
            ok: false,
            code: typeof gated?.code === 'string' && gated.code !== '' ? gated.code : 'analysis_required',
            message: typeof gated?.message === 'string' && gated.message !== ''
              ? gated.message
              : 'delegate_task: the analysis gate refused this delegation; no task was created and no child was started.',
            ...(Array.isArray(gated?.findings) && gated.findings.length > 0 ? { findings: gated.findings } : {}),
            ...(gated?.rev === undefined ? {} : { analysisRev: gated.rev }),
          }
        }
        analysisGate = gated
      }
      // EVIDENCE DEBT IS A GATE, NOT A SENTENCE IN THE FEED. The Analysis Record owns the
      // number; this call reads it live, so a stale projection cannot let a new task through.
      // The refusal is BEFORE any taskboard write: no row and no child. An attach finishes what
      // is open, the checkers accept work and the read-only presets read, so none of them waits
      // for the debt. A waiver is the owner's explicit decision and leaves a journal entry.
      if (analysisService !== undefined && typeof analysisService.debt === 'function') {
        const debtAttach = typeof args.taskId === 'string' && args.taskId.trim() !== ''
        const debtExemptPresets = new Set(['tester', 'research', 'reviewer', 'gatherer'])
        const debtExempt = debtAttach || debtExemptPresets.has(preset) || args.changeClass === 'L0'
        if (!debtExempt) {
          let closedTaskIds = []
          try {
            closedTaskIds = taskboard.list(taskCwd, { chatId })
              .filter((task) => task !== null && typeof task === 'object' && (task.status === 'done' || task.status === 'cancelled'))
              .sort((left, right) => String(right.updatedAt ?? '').localeCompare(String(left.updatedAt ?? '')))
              .map((task) => task.id)
          } catch {
            closedTaskIds = []
          }
          let evidenceDebt
          try {
            evidenceDebt = analysisService.debt(taskCwd, { closedTaskIds })
          } catch {
            evidenceDebt = undefined
          }
          if (evidenceDebt?.ok === true
            && Number.isInteger(evidenceDebt.count)
            && evidenceDebt.count > evidenceDebt.threshold
            && evidenceDebt.lastTracedClosure?.proved !== true) {
            const waiver = args.debtWaiver
            const waiverReason = waiver !== null && typeof waiver === 'object' && typeof waiver.reason === 'string' ? waiver.reason.trim() : ''
            const waiverBy = waiver !== null && typeof waiver === 'object' && typeof waiver.by === 'string' ? waiver.by.trim().toLowerCase() : ''
            if (waiver !== undefined && (waiverReason === '' || waiverBy !== 'human')) {
              return {
                ok: false,
                code: 'debt_waiver_invalid',
                message: 'delegate_task: debtWaiver needs a non-empty reason and by:"human"; an agent cannot waive the evidence-debt gate. No task was created and no child was started.',
              }
            }
            if (waiver === undefined) {
              const oldest = evidenceDebt.items.slice(0, 3)
                .map((item) => `${item.initiative}/${item.requirementId}: ${item.text}`)
                .join('; ')
              throw new Error(`delegate_task: debt_limit - ${evidenceDebt.count} requirements are still planned (unproven), more than the threshold of ${evidenceDebt.threshold}, and the latest traced task close proved none. The three oldest: ${oldest}. Two ways out: prove one with its evidence, or defer it with a reason. The owner can waive this ONE delegation with debtWaiver {reason, by:"human"}. While the debt is over the threshold a NEW L1/L2 task is refused; an attach, TESTER, CRITIC and the read-only presets pass.`)
            }
            const state = (() => {
              try {
                return ctx.get('ccProjectState')
              } catch {
                return undefined
              }
            })()
            if (typeof state?.journal !== 'function') {
              return {
                ok: false,
                code: 'debt_waiver_unrecorded',
                message: 'delegate_task: the evidence-debt waiver could not be recorded (ccProjectState.journal is not mounted); no task was created and no child was started.',
              }
            }
            const recorded = await state.journal(taskCwd, {
              code: 'debt_limit',
              reason: waiverReason,
              by: 'human',
              count: evidenceDebt.count,
              threshold: evidenceDebt.threshold,
              role,
            })
            if (recorded?.ok === false) {
              return {
                ok: false,
                code: 'debt_waiver_unrecorded',
                message: `delegate_task: the evidence-debt waiver was not recorded (${recorded.code ?? 'journal_failed'}); no task was created and no child was started.`,
              }
            }
          }
        }
      }
      // DEC-002 IS A GATE HERE, NOT A SENTENCE IN THE POLICY. The trigger is the DECLARED FLAG, not
      // the derived class: an omitted changeClass makes the record's gate answer "L1", and a class
      // test let that delegation through unconsulted. Any delegation that declares
      // architectureImpact and has a record in scope must carry the architect's decision in it
      // before a task row exists: a consultation discovered mid-implementation is a redesign, not
      // a review. The record is in scope exactly when the gate above said analysisRequired.
      if (analysisGate?.analysisRequired === true && args.architectureImpact === true) {
        const consulted = architectConsultation(analysisService, taskCwd, analysisGate.initiative, (analysisGate.requirements ?? []).map((requirement) => requirement?.id).filter((requirementId) => typeof requirementId === 'string' && requirementId !== ''))
        if (consulted.ok !== true) {
          return {
            ok: false,
            code: consulted.code ?? 'architect_consult_required',
            message: consulted.message,
            ...(analysisGate.rev === undefined ? {} : { analysisRev: analysisGate.rev }),
          }
        }
      }

      // One piece of work is one row. The root usually creates the task first and then
      // delegates it; attaching keeps that pair from becoming two near-duplicate tasks.
      // Tasks belong to a chat now, so a task id from somebody else's board is refused
      // here, before a child is started against work this chat cannot see.
      let task
      // The same oracle predicate (oracleRefusal) reads a NEW task from the call and an ATTACH
      // from its row; the path only decides where the state comes from.
      if (attachId === '' && legacyAttach === false) {
        const newOracleGap = oracleRefusal(args, { acceptance: args.acceptance, criteria: args.criteria })
        if (newOracleGap !== null) return newOracleGap
      }
      if (attachId !== '') {
        const existing = taskboard.get(taskCwd, attachId)
        if (existing === undefined) throw new Error(`delegate_task: no task "${attachId}" in this workspace`)
        const owner = typeof existing.chatId === 'string' && existing.chatId !== '' ? existing.chatId : existing.parentSessionId
        if (typeof owner === 'string' && owner !== '' && owner !== chatId) {
          throw new Error(`delegate_task: task "${attachId}" belongs to another chat's board; open a task in this chat instead`)
        }
        if (existing.status === 'done' || existing.status === 'cancelled') {
          throw new Error(`delegate_task: task "${attachId}" is ${existing.status}; open a new task instead`)
        }
        if (existing.status === 'paused') throw new Error(`delegate_task: task "${attachId}" is paused; resume it before delegating`)
        if (typeof existing.role === 'string' && existing.role !== '' && !roleMatches(existing.role, role)) {
          throw new Error(`delegate_task: task "${attachId}" already belongs to role "${existing.role}"; delegate it to that role or open a new task`)
        }
        // E-W4: AN ATTACH ADDS A REFERENCE, IT IS NOT A REWRITE. The row's title, objective and
        // acceptance stay the row's: the call's own words are the brief's context, not a new
        // contract, and an attach cannot silently respecify work another row was accepted
        // against. Scope and constraints may still be stated by the call, and the two gates read
        // what is actually about to be written.
        const contract = {
          ...(Array.isArray(args.scope) && args.scope.length > 0 ? { scope: args.scope } : {}),
          ...(Array.isArray(args.nonScope) && args.nonScope.length > 0 ? { nonScope: args.nonScope } : {}),
          ...(Array.isArray(args.constraints) && args.constraints.length > 0 ? { constraints: args.constraints } : {}),
        }
        // THE TWO GATES READ WHAT IS ABOUT TO BE WRITTEN, not the row it replaces: a call that
        // states its own scope or acceptance is judged on that statement.
        refuseScopeCollision(Array.isArray(contract.scope) ? contract.scope : existing.scope, existing.id)
        // THE ORACLE GATE READS THE ROW OR THE CALL'S ACCEPTANCE (REQ-012 / EX-2). An attach to a
        // row with no oracle, no acceptance and no criteria is refused exactly like a new task.
        // The attach patch writes no `criteria`; a list the call states there is not part of the
        // contract that reaches the row, so the gate must not count it as the row's goal.
        // The attach writes no acceptance (E-W4), so the oracle is the ROW's: a call that states
        // its own list does not become the row's contract.
        const attachedOracleGap = oracleRefusal(args, {
          acceptance: Array.isArray(existing.acceptance) ? existing.acceptance : [],
          criteria: Array.isArray(existing.criteria) ? existing.criteria : [],
        })
        if (attachedOracleGap !== null) return attachedOracleGap
        const updated = taskboard.update(taskCwd, {
          id: existing.id,
          expectedRevision: existing.revision,
          chatId,
          patch: {
            status: 'active',
            role,
            preset,
            priority: args.priority,
            // open -> active is refused by the ledger without an owner; the role is the
            // owner until linkChild replaces it with the child session.
            owner: { kind: 'agent', label: role },
            ...contract,
          },
        })
        // A REFUSED ATTACH IS NOT A TASK. The old code kept `existing` and started a child
        // against a row this chat could not claim: orphan work, and the CAS race the update
        // reported was swallowed. The refusal is the answer; the row is blocked with its code
        // when the same guard allows the write (a foreign-chat row refuses that too, so it is
        // left untouched).
        if (updated?.ok !== true) {
          const code = typeof updated?.code === 'string' && updated.code !== '' ? updated.code : 'taskboard_refused'
          // THE BOARD'S OWN REASON IS THE ANSWER. A refusal that names no row - dependency_open
          // names the task the new one waits for - is handed to the root as the board wrote it,
          // so the next step (wait for that task, or close it) is visible without a second read.
          const reason = typeof updated?.message === 'string' && updated.message !== '' ? ` ${updated.message}` : ''
          noteRefusal(taskboard, taskCwd, existing.id, code)
          return { ok: false, code, message: `delegate_task: the taskboard refused to attach task "${attachId}" (${code}); no child was started. The task was left untouched or blocked with that code.${reason}` }
        }
        task = updated.task
      } else {
        refuseScopeCollision(args.scope, '')
        task = taskboard.create(taskCwd, {
          title: args.title,
          role,
          preset,
          objective: args.objective,
          scope: args.scope,
          nonScope: args.nonScope,
          acceptance: args.acceptance,
          // P2: the contract the task is accepted against travels WITH the row, so the brief and
          // the close read the same fields.
          ...(typeof args.verification === 'string' && args.verification !== '' ? { verification: args.verification } : {}),
          ...(Array.isArray(args.criteria) ? { criteria: args.criteria } : {}),
          ...(Array.isArray(args.constraints) ? { constraints: args.constraints } : {}),
          parentId: args.parentTaskId,
          parentSessionId: parent.id,
          chatId,
          priority: args.priority,
          ...(typeof args.class === 'string' ? { class: args.class } : {}),
          ...(typeof args.changeClass === 'string' ? { changeClass: args.changeClass } : {}),
          ...(typeof args.severity === 'string' ? { severity: args.severity } : {}),
          ...(args.classBy !== null && typeof args.classBy === 'object' ? { classBy: args.classBy } : {}),
          // THE BASIS OF THE TASK. The board refuses a row that implements no requirement and
          // is not a justified chore (`req_required`), and delegate_task used to pass neither
          // a requirement nor a chore reason: a review of existing code could not be
          // delegated at all, and the refusal read like a full board. The rule stays the
          // board's; this call now carries what the root stated.
          reqIds: Array.isArray(args.reqIds) ? args.reqIds : [],
          reqId: typeof args.reqId === 'string' ? args.reqId : '',
          chore: args.chore === true,
          choreReason: typeof args.choreReason === 'string' ? args.choreReason : '',
          // The task is created before the child exists: it is open, not active. linkChild
          // moves it when the child is really running.
          status: 'open',
        }, 'orchestrator')
        // A REFUSED CREATE HAS NO ROW. `board_full` (the cap) used to fall through to a
        // brief and a child for a task that does not exist - the whole delegation ran
        // against `undefined`. The refusal is the result; nothing is spawned.
        if (task?.ok === false || typeof task?.id !== 'string') {
          const code = typeof task?.code === 'string' && task.code !== '' ? task.code : 'taskboard_refused'
          // THE BOARD'S OWN REASON IS THE ANSWER. This sentence used to blame the row cap for
          // every refusal, so a `req_required` refusal sent the root hunting for a row to
          // free while the board was not full. The board's message names the missing basis;
          // only the cap adds the advice about freeing a row.
          const reason = typeof task?.message === 'string' && task.message !== '' ? ` ${task.message}` : ''
          const advice = code === 'board_full'
            ? ' Free a row (task_close / task_cancel) or delegate onto an existing task with taskId.'
            : ''
          return { ok: false, code, message: `delegate_task: the taskboard refused to create the task (${code}); no child was started.${reason}${advice}` }
        }
      }

      const subagentProvider = ctx.subagents.getProvider(provider)
      if (subagentProvider === undefined) {
        taskboard.update(taskCwd, {
          id: task.id,
          expectedRevision: task.revision,
          chatId,
          patch: { status: 'blocked', reason: `subagent provider "${provider}" is not registered`, result: { risks: [`subagent provider "${provider}" is not registered`] } },
        })
        throw new Error(`delegate_task: subagent provider "${provider}" is not registered`)
      }
      // Without preset support the child inherits the orchestrator's composition - no
      // shell, no write tool - and the task fails after the brief promised work. Refuse
      // before a child exists, for the same reason the provider check is here.
      if (subagentProvider.capabilities?.agentPreset !== true) {
        taskboard.update(taskCwd, {
          id: task.id,
          expectedRevision: task.revision,
          chatId,
          patch: { status: 'blocked', reason: `subagent provider "${provider}" cannot select the "${preset}" preset`, result: { risks: [`subagent provider "${provider}" cannot select the "${preset}" preset`] } },
        })
        throw new Error(`delegate_task: subagent provider "${provider}" cannot select a preset, so the child would inherit the orchestrator tool set; use a provider that supports agentPreset`)
      }

      // AN INCIDENT PREEMPTS THE ACTIVE WORK AFTER THE ROW EXISTS, and the pause writes the
      // checkpoint the interrupted child resumes from. No new start path: pause interrupts the
      // linked child through the same runtime, and resume is a new turn on the durable session.
      const preempted = args.class === 'incident'
        ? preemptActiveWork(taskboard, taskCwd, { chatId, parentSessionId: parent.id, incidentId: task.id })
        : []

      // THE TASK IS TRACED BEFORE THE CHILD EXISTS. The Analysis Record is the only trace
      // store (the taskboard stays a lifecycle ledger), so the delegating path writes the
      // task id onto each named requirement. A refused trace blocks the task and returns;
      // a child must never work for a requirement the record does not know about.
      let analysisLink
      if (analysisGate?.analysisRequired === true) {
        const requirementIds = (analysisGate.requirements ?? []).map((requirement) => requirement.id)
        const linked = analysisService.linkTask(taskCwd, {
          initiative: analysisGate.initiative,
          requirementIds,
          taskId: task.id,
          role,
          expectedRev: analysisGate.rev,
        })
        if (linked?.ok !== true) {
          const code = typeof linked?.code === 'string' && linked.code !== '' ? linked.code : 'analysis_conflict'
          try {
            const current = taskboard.get(taskCwd, task.id)
            taskboard.update(taskCwd, {
              id: task.id,
              expectedRevision: current?.revision ?? task.revision,
              chatId,
              patch: { status: 'blocked', reason: `analysis trace refused: ${code}`, result: { risks: [`analysis trace refused: ${code}`] } },
            })
          } catch {
            // The task update is best-effort; the refusal below is the answer.
          }
          return {
            ok: false,
            code,
            message: `delegate_task: the Analysis Record "${analysisGate.initiative}" refused the task trace (${code}); no child was started. Update the trace with analysis_upsert and try again.`,
          }
        }
        analysisLink = linked
      }

      // A CONTRACT THAT CANNOT BE SENT WHOLE IS REFUSED, NOT SHORTENED. The child would otherwise
      // judge fewer criteria than the row states; the searchable code is `brief_too_long`.
      const tooLong = briefLimitRefusal(task, args, maxBriefChars)
      if (tooLong !== null) return { ...tooLong, taskId: task.id }
      const brief = renderBrief(task, args, maxBriefChars)
      const roleBrief = `You are the persistent ${role} specialist for this workspace. Responsibility: ${typeof args.roleDescription === 'string' && args.roleDescription.trim() !== '' ? args.roleDescription.trim() : role}. Your tool set is the ${preset} preset: if the work needs something that is not in it, stop and report that instead of improvising around it. Stay in this role across every task you receive; do not spawn subagents. Each new message is a separate task brief. Use task_note/task_get for the task you are handling; the orchestrator owns acceptance.`
      const agentOptions = subagentProvider.capabilities?.agentOptions === true
        ? { provider: childRoute.provider, model: childRoute.model, reasoningEffort: 'high' }
        : undefined
      if (agentOptions === undefined && (childRoute.provider !== childProvider || childRoute.model !== childModel)) {
        throw new Error(`delegate_task: subagent provider "${provider}" does not accept a model override; omit provider/model to use its own route`)
      }
      // A role's existing session is reusable only when it was created with the same tool
      // set. An older row predates the role presets (or was created under another one), and
      // reusing it would run this brief on a composition the brief does not describe: the
      // 2026-11-10 probe caught a "research" brief landing in a cordis session with a shell
      // and a write tool. Re-create instead, and say why.
      // The task id is what makes a row busy: the same task resumes its own session, another
      // task needs a fresh one. One rule, inside canReuseAgent/reuseNoteFor, never here.
      let childId = canReuseAgent(knownAgent, preset, task.id) ? knownAgent.sessionId : ''
      let reused = false
      let reuseNote = reuseNoteFor(knownAgent, role, preset, task.id)
      let childBrief = brief
      try {
        exec.signal.throwIfAborted()
        // Leave the intent on the timeline BEFORE the child starts. A delegation that dies
        // between creation and spawn used to leave a task that said only "Created" - the
        // signature measured in ~/tasks/3d on 2026-10-30, which reads like work in progress.
        try {
          const noted = taskboard.note(taskCwd, { id: task.id, chatId, text: `Delegating to ${role}${attachId === '' ? '' : ' (attached task)'}` })
          // THE FIRST WRITE PROVES THE ROW IS OURS. A note refused with `other_chat` or
          // `not_found` means the link would be refused moments later, after a child already
          // exists; stopping here is the only point where "no child" can still be true.
          if (noted?.ok === false) {
            const code = typeof noted.code === 'string' && noted.code !== '' ? noted.code : 'taskboard_refused'
            noteRefusal(taskboard, taskCwd, task.id, code)
            return { ok: false, code, message: `delegate_task: the taskboard refused the delegation note on task "${task.id}" (${code}); no child was started. Open a task in this chat instead.` }
          }
        } catch {
          // A diagnostic note is never control flow.
        }
        if (typeof childId === 'string' && childId !== '') {
          try {
            await ctx.subagents.sendMessage(parent, childId, [{ type: 'text', text: brief }], { signal: exec.signal })
            reused = true
            taskboard.touchAgent(taskCwd, { sessionId: childId, status: 'active', taskId: task.id })
          } catch (error) {
            // A specialist session belongs to the chat that created it: the subagent runtime
            // only delivers to a direct child, so a role's earlier session is unreachable from
            // here. Report it instead of calling the role asleep, and carry its results in.
            reuseNote = error instanceof Error ? error.message : String(error)
            childId = undefined
          }
        }
        if (!reused) {
          let carryForward = ''
          if (knownAgent !== undefined) {
            try {
              // The role's history is cross-chat on purpose: carry-forward must show what
              // this specialist did in earlier chats, which is exactly what a chat board hides.
              carryForward = renderCarryForward(taskboard.list(taskCwd, { all: true }), role)
            } catch {
              carryForward = ''
            }
          }
          childBrief = carryForward === '' ? brief : renderBrief(task, args, maxBriefChars, { carryForward })
          // THE FACTS OF THE DELEGATION, NOT THE SPEC SHAPE: harness-seam.mjs builds the
          // activation object both pinned harness contracts read (see that module).
          const activation = await ctx.subagents.startActivation(activationSpec({
            role,
            preset,
            prompt: `${roleBrief}\n\n${childBrief}`,
            parent,
            route: provider,
            signal: exec.signal,
            ...(childCwd === taskCwd ? {} : { cwd: childCwd }),
            ...(agentOptions === undefined ? {} : { agentOptions }),
          }))
          childId = activation.childId
          // The ledger is the last word on identity: it refuses a label whose preset is already
          // recorded, and a child started against a row it refused is the orphan this path
          // exists to prevent. forceRole is passed through because the refusal above already
          // decided the switch was deliberate.
          const registered = taskboard.registerAgent(taskCwd, { role, label: role, sessionId: childId, taskId: task.id, chatSessionId: parent.id, preset, force: args.forceRole === true })
          if (registered?.ok === false) {
            try { ctx.subagents.interrupt?.(childId, { kind: 'ancestor', agent: parent }) } catch { /* reported, not hidden */ }
            taskboard.update(taskCwd, {
              id: task.id,
              expectedRevision: taskboard.get(taskCwd, task.id)?.revision ?? task.revision,
              chatId,
              patch: { status: 'blocked', reason: `role "${role}" already runs the ${registered.recorded} composition`, result: { risks: [`role "${role}" is recorded with preset ${registered.recorded}, not ${preset}`] } },
            })
            return { ok: false, code: registered.code ?? 'preset_conflict', message: `delegate_task: the taskboard refused to register role "${role}" with preset "${preset}" (${registered.code ?? 'preset_conflict'}: recorded ${registered.recorded}); the child was interrupted. Delegate under the role that owns this work, or pass forceRole: true.` }
          }
          if (reuseNote !== undefined) {
            try {
              ctx.logger?.warn?.(`delegate_task: role "${role}" re-created in this chat (${reuseNote})`)
            } catch {
              // A logger that cannot log must not fail the delegation.
            }
          }
        }
        const linked = taskboard.linkChild(taskCwd, { id: task.id, sessionId: childId, label: role, role, chatId })
        if (linked?.ok !== true) {
          const code = typeof linked?.code === 'string' && linked.code !== '' ? linked.code : 'taskboard_refused'
          // The child exists but the ledger would not record it. Stop it: a child working for
          // a task that does not know it exists is the orphan this whole path is about.
          try { ctx.subagents.interrupt?.(childId, { kind: 'ancestor', agent: parent }) } catch { /* a child that cannot be stopped is reported, not hidden */ }
          const reason = typeof linked?.message === 'string' && linked.message !== '' ? ` ${linked.message}` : ''
          noteRefusal(taskboard, taskCwd, task.id, code)
          return { ok: false, code, message: `delegate_task: the taskboard refused to link child "${childId}" to task "${task.id}" (${code}); the child was interrupted and no work was started.${reason}` }
        }
        // THE FIRST REQUEST CAN BEAT THE LINK. The listener below sees every header AFTER this
        // point, but `startActivation` has already resumed a child that may have logged its first
        // request before the link existed. The recorded selection is the same fact the header
        // carries (`modelSelection.lastUsed`), so read it once here: a row is never left saying
        // "not measured" about a child that has already asked a model.
        try {
          const childSession = ctx.get?.('agents')?.get?.(childId)?.session
          const selection = ctx.get?.('sessionProjections')?.snapshot?.(childSession, ['modelSelection'])?.values?.modelSelection?.lastUsed
          const measured = routeOfSelection(selection)
          const current = measured === null ? undefined : taskboard.get(taskCwd, task.id)
          if (current !== undefined && current?.route === undefined) {
            taskboard.update(taskCwd, { id: task.id, expectedRevision: current.revision, measured: true, patch: { route: measured } })
          }
        } catch {
          // A composition without the projection service keeps the event path; the next header
          // writes the route, and this read is an optimisation of the first one.
        }
        return {
          taskId: task.id,
          childId,
          role,
          preset,
          reused,
          title: task.title,
          // E-W4: an attach returns the NEW revision so the next call has its expectedRevision;
          // a create answers with the open row's revision, which is what the board now holds.
          revision: taskboard.get(taskCwd, task.id)?.revision ?? task.revision,
          status: 'active',
          // The route the child was started on and who chose it: 'orchestrator' (an explicit
          // provider/model), 'role-rule' (@cc/dsh-role-model's rule for the preset), 'role-fallback'
          // (the rule's fallback, because the primary's provider has no credential record - with
          // `cause: 'provider-unavailable'`) or 'default' (the configured child route). Recorded
          // in the parent session with the result.
          route: { provider: childRoute.provider, model: childRoute.model, source: childRoute.source, ...(childRoute.cause === undefined ? {} : { cause: childRoute.cause }) },
          ...(analysisGate?.analysisRequired === true
            ? {
                analysisId: analysisGate.initiative,
                requirementIds: (analysisGate.requirements ?? []).map((requirement) => requirement.id),
                analysisClass: analysisGate.class,
                ...(analysisLink?.rev === undefined ? {} : { analysisRev: analysisLink.rev }),
              }
            : {}),
          ...(reuseNote === undefined ? {} : { roleRecreated: true, roleNote: reuseNote, carriedResults: knownAgent !== undefined }),
        }
      } catch (error) {
        // The task must not be left saying only "Created". The local revision was taken
        // before the timeline note above, so the compare-and-set below is read fresh; if it
        // still refuses, the reason goes into a note rather than disappearing.
        try {
          const current = taskboard.get(taskCwd, task.id)
          const patched = taskboard.update(taskCwd, {
            id: task.id,
            expectedRevision: current?.revision ?? task.revision,
            chatId,
            patch: { status: 'blocked', reason: `child start failed: ${error.message}`, result: { risks: [`child start failed: ${error.message}`] } },
          })
          taskboard.note(taskCwd, {
            id: task.id,
            chatId,
            text: patched?.ok === true
              ? `Delegation failed and the task was marked blocked: ${error.message}`
              : `Delegation failed; the status could not be set to blocked (${patched?.code ?? 'unknown'}): ${error.message}`,
          })
        } catch {
          // The task update is best-effort; the original failure is the one to report.
        }
        throw error
      }
    },
  })

  /**
   * The preset a session actually runs.
   *
   * The policy owner answers first: `toolFamilies` resolves a selection made after creation,
   * including one committed while the session was still blank, which is exactly the case a

   * root whose preset this policy does not describe read the same sentence about a session
   * that DID carry `bash` (109 tools, measured 2026-11-17). The facts belong to the policy
   * owner (`toolFamilies.factsFor`): `removed` is measured against the host tool list when the
   * restriction is installed, so a pattern that matched nothing is never quoted and this
   * plugin does not read the tool registry a second time. Without the service it asserts
   * nothing.
   *
   * @returns A short markdown block, or '' when there is nothing true to say.
   */
  const toolSetClaim = (agent) => {
    let facts
    try {
      facts = ctx.get?.('toolFamilies')?.factsFor?.(agent)
    } catch {
      return ''
    }
    if (facts === null || facts === undefined) return ''
    // The facts are about the preset the policy was APPLIED with. A switch that has not been
    // recomputed yet would make this a claim about another role.
    if (facts.preset !== POLICY_PRESET) return ''
    const removed = (Array.isArray(facts.removed) ? facts.removed : []).filter((pattern) => typeof pattern === 'string' && pattern.trim() !== '')
    if (removed.length === 0) return ''
    return [
      '## Your tool set (deployment)',
      '',
      `The deployment's family policy removed ${removed.map((pattern) => `\`${pattern}\``).join(', ')} from this session's tool set before its first request, so it is not in the request header. This line is fixed for the session: if a task needs one of those families, delegate it to the role that owns it.`,
    ].join('\n')
  }

  /**
   * Freeze the policy facts per agent for the life of the session.
   *
   * The catalog and the board debt are re-read every turn on purpose; the tool-set claim is
   * not, because the tools a session was given do not change and a prompt whose prefix
   * changes is re-billed from the first changed byte. The memo also covers the preset gate:
   * a session switched to another preset after its first prompt keeps the text it started
   * with, which is the invariant the prompt owns (`INV-PROMPT-FROZEN`).
   */
  const policySessions = new WeakMap()
  const policyFor = (agent) => {
    const memo = policySessions.get(agent)
    if (memo !== undefined) return memo
    const preset = presetOf(agent, ctx)
    const described = preset === POLICY_PRESET
    const record = { preset, described, claim: described ? toolSetClaim(agent) : '' }
    policySessions.set(agent, record)
    return record
  }


  // The per-task block is module-level so a test can read exactly what the brief carries.
  const blockOf = reviewTargetBlock

  const reviewTool = defineTool({
    name: 'delegate_review',
    description: 'Review SEVERAL tasks with ONE reviewer. Pass 2-8 task ids of tasks waiting in review; this creates ONE review task, starts ONE REVIEWER child and renders every reviewed task (title, objective, scope, non-scope, acceptance, verification level, criteria, the result and the evidence the implementer reported) into its brief. The child answers with a verdict per task - pass or fail, findings and evidence - and closes NONE of them: the reviewed tasks stay in review and you close each one yourself with task_close when its verdict and your own reading agree, so a failed task goes back to active while its neighbours are unaffected. Use delegate_task with REVIEWER for a single task. This is not a merge of TESTER and REVIEWER: the acceptance case still belongs to the tester, and the reviewer judges the change.',
    parameters: {
      taskIds: { type: 'array', items: { type: 'string' }, required: true, description: 'The 2-8 task ids one reviewer covers. Every task must exist and be in review.' },
      focus: { type: 'string', description: 'Optional shared focus for the batch (for example "the CLI contract only"); per-task scope stays its own.' },
      title: { type: 'string', description: 'Optional title for the review task.' },
      timebox: { type: 'string', description: 'Optional timebox or stopping condition for the reviewer.' },
    },
    output: { schema: { type: 'json' }, render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }] },
    async execute(args, exec) {
      const raw = Array.isArray(args?.taskIds) ? args.taskIds : []
      const ids = [...new Set(raw.filter((entry) => typeof entry === 'string' && entry.trim() !== '').map((entry) => entry.trim()))]
      if (ids.length < 2 || ids.length > 8) throw new Error(`delegate_review: pass 2-8 task ids, got ${ids.length}. One task is a normal review - use delegate_task with REVIEWER`)
      let taskboard
      try { taskboard = ctx.get('taskboard') } catch { taskboard = undefined }
      if (taskboard === undefined || taskboard === null) throw new Error('delegate_review: the taskboard service is not mounted, so the reviewed tasks cannot be read')
      const cwd = workingDir(exec.agent)
      const tasks = ids.map((id) => taskboard.get(cwd, id))
      const missing = ids.filter((id, index) => tasks[index] === undefined)
      if (missing.length > 0) throw new Error(`delegate_review: no such task: ${missing.join(', ')}`)
      const notInReview = tasks.filter((task) => task.status !== 'review').map((task) => `${task.id} (${task.status})`)
      if (notInReview.length > 0) throw new Error(`delegate_review: a batch review judges tasks that are in review; not ready: ${notInReview.join(', ')}`)
      const already = []
      for (const task of (taskboard.list(cwd, { all: true }) ?? [])) {
        if (task?.status === 'done' || task?.status === 'cancelled') continue
        if (Array.isArray(task?.reviewedTaskIds) && task.reviewedTaskIds.some((id) => ids.includes(id))) already.push(task.id)
      }
      if (already.length > 0) throw new Error(`delegate_review: these tasks are already covered by an open batch review: ${already.join(', ')}`)
      const blocks = tasks.map(blockOf)
      const focus = typeof args?.focus === 'string' && args.focus.trim() !== '' ? args.focus.trim() : ''
      const result = await definition.execute({
        title: typeof args?.title === 'string' && args.title.trim() !== '' ? args.title.trim() : `Batch review: ${ids.length} tasks`,
        role: 'REVIEWER',
        objective: `Judge ${ids.length} tasks against their own contracts in one pass: ${ids.join(', ')}. Report a verdict per task and close none of them.`,
        scope: blocks,
        nonScope: ['Do not close any reviewed task: the orchestrator closes each one itself', 'Do not edit product code', 'Do not author or edit acceptance cases: the tester owns them'],
        acceptance: [
          `One entry per reviewed task in \`results\`: {taskId, verdict: "pass" | "fail", findings: [...], evidence: [...]}`,
          'A fail names the defect and the command or file that shows it; a pass names what you ran',
          'No reviewed task is closed from this session',
        ],
        inputs: [`Focus for the batch: ${focus === '' ? '(each task\'s own contract)' : focus}`],
        chore: true,
        choreReason: `batch review of ${ids.length} tasks by one reviewer`,
        ...(typeof args?.timebox === 'string' && args.timebox !== '' ? { timebox: args.timebox } : {}),
      }, exec)
      if (result === undefined || result === null || result.ok === false) return result
      const reviewTaskId = result.task?.id ?? result.id
      if (typeof reviewTaskId !== 'string' || reviewTaskId === '') return result
      const patched = taskboard.update(cwd, { id: reviewTaskId, patch: { reviewedTaskIds: ids } })
      return { ...result, reviewedTaskIds: ids, ...(patched?.ok === true ? { reviewTask: patched.task } : {}) }
    },
  })

  /**
   * THE ROUTE OF THE CHILD THAT ACTUALLY RAN, WRITTEN WHERE THE PANEL DRAWS IT.
   *
   * `delegate_task` asks for a route; the child's recorded request is what ran. The taskboard row
   * is the panel's source (its small projection is the rows file), so each `request/header` of a
   * session linked to a task writes the MEASURED route onto that row. A later route change is
   * another header, another confirmed row write - the panel's poll shows it without a reload.
   * A row with no header (an old task, or a child that has not requested yet) keeps no route and
   * reads "not measured" instead of repeating what `delegationRoute` asked for.
   *
   * BEST EFFORT, NEVER LOUD. The feed is shared with every session; a board that cannot write is
   * retried by the next header and must not throw into the harness.
   */
  const sessionFeed = ctx.root ?? ctx
  if (typeof sessionFeed?.on === 'function') {
    sessionFeed.on('session/event', (session, event) => {
      if (event?.type !== 'request/header') return
      try {
        const header = session?.header
        const childId = typeof session?.id === 'string' ? session.id : ''
        const parentId = typeof header?.parentSession === 'string' ? header.parentSession : ''
        if (childId === '' || (parentId === '' && header?.origin !== 'subagent')) return
        const route = measuredRouteOf(event?.data?.header)
        if (route === null) return
        let taskboard
        try { taskboard = ctx.get('taskboard') } catch { return }
        if (typeof taskboard?.list !== 'function' || typeof taskboard?.update !== 'function') return
        // The task lives on the PARENT's board: a delegation may run the child in another
        // directory, while `delegate_task` wrote the row in the chat's workspace.
        let parentCwd
        try { parentCwd = ctx.get?.('agents')?.get?.(parentId)?.session?.header?.cwd } catch { parentCwd = undefined }
        const cwd = typeof parentCwd === 'string' && parentCwd !== '' ? parentCwd : (typeof header?.cwd === 'string' ? header.cwd : '')
        if (cwd === '') return
        for (let attempt = 0; attempt < 2; attempt += 1) {
          const task = taskboard.list(cwd, { all: true }).find((entry) => Array.isArray(entry.childSessionIds) && entry.childSessionIds.includes(childId))
          // A closed row has no executing child; every other row may still run one.
          if (task === undefined || task.status === 'done' || task.status === 'cancelled') return
          const stored = task.route
          if (stored !== null && typeof stored === 'object' && stored.provider === route.provider && stored.model === route.model && stored.reasoningEffort === route.reasoningEffort) return
          const written = taskboard.update(cwd, { id: task.id, expectedRevision: task.revision, measured: true, patch: { route } })
          if (written?.ok === true || written?.code !== 'stale') return
        }
      } catch {
        // See above: the next request header is the retry.
      }
    })
  }

  ctx.on('agent/created', ({ agent }) => {
    // Every agent, root or child: a destructive call is refused by argument, not by role.
    agent.ctx.tools.guard(destructiveToolDenial)
    // Lineage, not depth alone: a subagent child can report depth 0 and still name its
    // parent (see isRootAgent).
    const isRoot = isRootAgent(agent)
    // The catalog is read once per turn, not once per request: a role created a minute
    // ago appears on the next turn, and every step of one turn shares one system prompt,
    // so the board writes those steps make cannot invalidate the provider's prefix cache
    // for the conversation. See freezePerTurn.
    const rootText = freezePerTurn(() => {
      try {
        const cwd = workingDir(agent)
        // The role catalog is another chat's roster until this chat splits it: the names are
        // the workspace's, but only this chat's rows are sessions the policy may promise to
        // continue. renderRoleCatalog does that split from the chatId.
        const chatId = agent?.session?.header?.id ?? agent?.id ?? ''
        // NFR1: the system message is an INVARIANT of the session. The role catalog is a
        // static configuration of the deployment (the nine roles below), and the board debt
        // travels through state-feed (L1 digest/snapshot, L2 delta) instead of being rerendered
        // into the prompt on every turn. Only the preset claim may vary, and it is fixed per
        // session.
        return [ROOT_COMMON_POLICY, policyFor(agent).described ? ROOT_POLICY : '', policyFor(agent).claim].filter((part) => part !== '').join('\n\n')
      } catch {
        return ROOT_COMMON_POLICY
      }
    })
    if (isRoot) {
      // A turn boundary is the only point the block refreshes.
      agent.ctx.on('session/event', (session, event) => {
        if (session === agent.session && event?.type === 'turn/start') rootText.freeze()
      })
    }
    if (promptSections) {
      const base = ctx.systemPrompt.getSectionOrder('SUBAGENT_DELEGATION')
      agent.ctx.systemPrompt.section({
        name: isRoot ? 'deployment:orchestrator-policy' : 'deployment:specialist-policy',
        order: Number.isFinite(base) ? base + (isRoot ? 1 : 2) : (isRoot ? 121 : 122),
        // The common working policy goes to every root; the orchestration part is added when
        // the session runs POLICY_PRESET. The decision is taken when the prompt is assembled
        // (inside rootText), not when the section is registered; see POLICY_PRESET.
        text: isRoot ? () => rootText.text() : CHILD_POLICY,
      })
    }
    if (isRoot) {
      // THE ROLE GAP, CLOSED AT THE WIRE. `delegate_task` starts a child through
      // `startActivation`, which carries the role's agent preset (persona + tool
      // composition) and refuses a provider without preset capability. The generic
      // `subagent`/`subagent_fork` tools do neither: a root that calls them directly
      // creates a child with no preset, no role persona and the ROOT tool set, while the
      // taskboard label still says BACKEND (measured 2026-11-11: sessions a89c91e0,
      // 92a56489, 63ee9c52 were generic subagent children with no agent-preset/selected
      // event; two of them were task_link-ed as BACKEND). task_link only records metadata;
      // it cannot start or reconfigure a session, and a prompt that says "use
      // delegate_task" is not enforcement. This per-agent guard runs in the monotonic
      // `tools.guard` seam after `tools/pre-execute`, so no later listener can force-allow
      // the call; it is registered on `agent.ctx`, so it binds the root only and leaves a
      // specialist's own subagent capability (when its preset has one) untouched.
      // `delegate_task` does not pass through a tool call at all - it calls the subagents
      // service directly - so the legitimate path is unaffected.
      agent.ctx.tools.guard((exec) => {
        if (exec?.name !== 'subagent' && exec?.name !== 'subagent_fork') return undefined
        return [
          `Refused: ${exec.name} is disabled for the root agent of this deployment.`,
          'A child started here has no agent preset, no role persona and the root tool set, even if the task looks like a BACKEND/REVIEWER task.',
          'Use delegate_task with a role (BACKEND, UX/UI, RESEARCH, REVIEWER, TESTER, DOCS, or your own catalog role) so the child starts on its role preset, gets its persona and restricted tools, and is linked to its task.',
          'For an existing task, pass taskId; for a one-shot answer, do the work inline.',
        ].join(' ')
      })
      const waitTool = defineTool({
        name: 'task_wait',
        description: 'Wait for a delegated task to finish in ONE bounded call, instead of reading the board again and again (every task_list poll is a full model step and does not make the child faster). Returns the task state and, when the work is done, the child result with its evidence; ALSO returns when any other task on this chat\'s board changes (a status transition or a result appearing), naming in `changed` which task changed and how, while the named task keeps its state and result. On timeout, or when this call is interrupted, it returns the current state without an error, and an interrupted wait does NOT stop the child (only task_stop and task_cancel do). Pass message to deliver one line of steering to the child that is working the task before the wait continues: an empty message is refused (message_required) and a task without a working child is refused (no_running_child), and a refusal sends nothing and starts nobody. Ending the turn is the other correct move: the child report also arrives as an event.',
        parameters: {
          taskId: { type: 'string', required: true, description: 'The task the child works on - the id delegate_task returned.' },
          timeoutSeconds: { type: 'number', description: 'Hard ceiling for this call in seconds (default 120, maximum 600).' },
          message: { type: 'string', description: 'Optional message for the child that is working this task: delivered once, before the wait continues, to the same child - never a second specialist. An empty message is refused (message_required); a task with no working child is refused (no_running_child).' },
        },
        output: { schema: { type: 'json' }, render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }] },
        async execute(args, exec) {
          const taskId = typeof args?.taskId === 'string' ? args.taskId.trim() : ''
          if (taskId === '') throw new Error('task_wait: pass the task id delegate_task returned')
          let taskboard
          try { taskboard = ctx.get('taskboard') } catch { taskboard = undefined }
          if (taskboard === undefined || taskboard === null) throw new Error('task_wait: the taskboard service is not mounted, so there is nothing to wait for')
          const cwd = workingDir(exec.agent)
          const seconds = Number(args?.timeoutSeconds)
          const timeoutMs = Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds * 1000, 600000) : 120000
          // A MESSAGE GOES TO THE CHILD THAT IS WORKING, BEFORE THE WAIT. The delivery is the same
          // `sendMessage` the delegation uses, so it steers that child instead of starting another;
          // the fact of the send is a taskboard `note` - the writer `task_note` uses - so the history
          // has ONE path and the message is a timeline event, never the task's result.
          const chatId = typeof exec.agent?.id === 'string' ? exec.agent.id : ''
          if (args?.message !== undefined && args?.message !== null) {
            const delivered = await deliverWaitMessage({
              task: taskboard.get(cwd, taskId),
              message: args.message,
              send: (sessionId, text) => ctx.subagents.sendMessage(exec.agent, sessionId, [{ type: 'text', text }], { signal: exec.signal }),
              note: (sessionId, text) => taskboard.note(cwd, { id: taskId, chatId, text: `task_wait: message to ${sessionId}: ${text}` }),
            })
            if (delivered.ok !== true) {
              const reason = delivered.code === 'message_required'
                ? 'the message is empty after trim'
                : delivered.code === 'no_running_child'
                  ? `task "${taskId}" has no child that is working right now`
                  : delivered.delivered === true
                    ? `the message reached ${delivered.sessionId}, but the taskboard refused the history note (${delivered.code})`
                    : `the runtime refused the message to ${delivered.sessionId} (${delivered.code}${delivered.detail === undefined ? '' : ': ' + delivered.detail})`
              return {
                ok: false,
                code: delivered.code,
                message: delivered.delivered === true
                  ? `task_wait: ${reason}; the wait did not continue.`
                  : `task_wait: ${reason}; nothing was sent, no child was started and the wait did not continue.`,
              }
            }
          }
          // THE WAIT WAKES ON ANY TASK OF THIS CHAT'S BOARD, not only the named row: a neighbour
          // finishing while the orchestrator waits on a slow task is a result it needs. The board
          // is read through the same taskboard.list({ chatId }) the panel uses (the filter is
          // chatOf(task) === chatId), and each listed id is read whole because the list summary
          // carries no result; the wait itself only compares the rows, it never writes.
          const boardRows = () => (taskboard.list(cwd, chatId === '' ? {} : { chatId }) ?? [])
            .map((row) => taskboard.get(cwd, row?.id))
            .filter((row) => row !== undefined && row !== null)
          const outcome = await waitForTask({ get: (id) => taskboard.get(cwd, id), list: boardRows, taskId, timeoutMs, signal: exec.signal })
          // THE HARNESS TAKES THIS VALUE AS LOSSLESS JSON. waitValue leaves out every field that has
          // no value, so a finished task carries result and evidence and a timeout carries no
          // result property at all instead of `result: undefined` (which the harness rejected).
          return waitValue(outcome)
        },
      })
      agent.ctx.tools.register(definition)
      agent.ctx.tools.register(reviewTool)
      agent.ctx.tools.register(waitTool)
    }
  })
}

export { CHILD_POLICY }
