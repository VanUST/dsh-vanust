import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import { presetForRole } from './orch-roles.mjs'
import { scopeBudgetLines } from './orch-scope-budget.mjs'
/** The task contract block a brief carries (P2); a pre-P2 row with no level and no criteria renders none. */
  /**
   * One task's block in a batch-review brief (P2.1).
   *
   * The architect judges an OUTCOME against the task's own contract: title, objective, scope,
   * non-scope, acceptance, the result the implementer reported, its evidence, and the P2 level and
   * criteria. Rendering it from the row - not from the orchestrator's memory - is what lets one
   * architect cover several tasks without seeing a merged story.
   */
export function reviewTargetBlock(task) {
    const listOf = (values) => (Array.isArray(values) ? values.filter((value) => typeof value === 'string' && value.trim() !== '') : [])
    const result = task?.result !== null && typeof task?.result === 'object' ? task.result : {}
    const criteria = Array.isArray(task?.criteria) ? task.criteria : []
    const lines = []
    lines.push(`### ${task.id}: ${task.title ?? ''}`)
    // THE CHANGE, NOT ONLY THE CLAIM. An architect that reads the implementer's summary and the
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
    if (typeof task.causeId === 'string' && task.causeId !== '') lines.push(`Confirmed environment cause: ${task.causeId}. This is one investigation shared with the affected case measurements; do not start a second one or treat it as a routine incident.`)
    if (criteria.length > 0) lines.push(`Criteria:\n${criteria.map((entry) => `  - ${entry.id}: ${entry.text ?? ''}`).join('\n')}`)
    // R-H09: the reviewer must see the task's critical constraints, not only its acceptance.
    const constraints = [...listOf(task?.constraints), ...listOf(task?.stopReasons)]
    if (constraints.length > 0) lines.push(`Critical constraints (the task's own mandatory limits):\n${constraints.map((value) => `  - ${value}`).join('\n')}`)
    lines.push('If a rule is duplicated, name the file and line of the duplicate rule (файл и строку дубликата) so the owner can remove it.')
    lines.push('Назови стоимость следующего похожего изменения: какие новые сущности и зависимости появятся и что удалить.')
    lines.push('Дели работу на небольшие независимо проверяемые обратимые изменения.')
    lines.push('Сначала сформируй мнение по требованиям и результату, затем читай объяснение исполнителя.')
    if (typeof result.summary === 'string' && result.summary !== '') lines.push(`Result (the implementer's claim): ${result.summary}`)
    const evidence = listOf(result.evidence)
    if (evidence.length > 0) lines.push(`Evidence (the implementer's):\n${evidence.map((value) => `  - ${value}`).join('\n')}`)
    const budget = scopeBudgetLines(task, true); if (budget !== '') lines.push(`Scope budget:\n${budget}`)
    return lines.join('\n')
  }

/** The task contract block a brief carries: verification level, the standard it names and how it is measured. */
export function contractBlock(task) {
  const level = typeof task?.verification === 'string' ? task.verification : ''
  const criteria = Array.isArray(task?.criteria) ? task.criteria.filter((entry) => entry !== null && typeof entry === 'object' && typeof entry.id === 'string') : []
  const constraints = Array.isArray(task?.constraints) ? task.constraints.filter((entry) => typeof entry === 'string' && entry.trim() !== '') : []
  const budget = scopeBudgetLines(task)
  if (level === '' && criteria.length === 0 && constraints.length === 0 && budget === '') return ''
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
  if (budget !== '') lines.push(`- Scope budget:\n${budget}`)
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
export const requireFromHere = createRequire(import.meta.url)

/** A module of @cc/dsh-delegation-brief in either layout: installed package or sibling checkout. */
function delegationBriefModule(path) {
  for (const specifier of ['@cc/dsh-delegation-brief/' + path, '../../delegation-brief/' + path]) {
    try {
      return requireFromHere(specifier)
    } catch (error) {
      const code = error === null || error === undefined ? '' : error.code
      if (code !== 'MODULE_NOT_FOUND' && code !== 'ERR_MODULE_NOT_FOUND' && code !== 'ERR_PACKAGE_PATH_NOT_EXPORTED') throw error
    }
  }
  return null
}

function testCasesModule(path) {
  for (const specifier of ['@cc/dsh-test-cases/lib/' + path, '../../test-cases/lib/' + path]) {
    try {
      return requireFromHere(specifier)
    } catch (error) {
      const code = error === null || error === undefined ? '' : error.code
      if (code !== 'MODULE_NOT_FOUND' && code !== 'ERR_MODULE_NOT_FOUND' && code !== 'ERR_PACKAGE_PATH_NOT_EXPORTED') throw error
    }
  }
  return null
}

/**
 * R-H43 / AC-2: the orchestrator's pre-work promise check. The rule itself lives in the test-cases
 * library (plugins/test-cases/lib/promise-audit.mjs); this is the one call a delegation or
 * acceptance gate uses before dependent work starts.
 */
export function promiseReviewOf(input = {}) {
  const owner = testCasesModule('promise-audit.mjs')
  if (owner === null || typeof owner.auditPromise !== 'function') {
    return { ok: false, code: 'promise_audit_unavailable', missing: [], beforeImplementation: true, message: 'the promise audit library is not available' }
  }
  return owner.auditPromise(input)
}

export function requiredOutputSection(preset) {
  const owner = delegationBriefModule('lib/required-output.mjs')
  if (owner !== null) return owner.requiredOutputSection(preset)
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
export function briefParts(task, input, extra = {}) {
  const list = (label, values) => {
    const entries = Array.isArray(values) ? values.filter((value) => typeof value === 'string' && value.trim() !== '') : []
    return entries.length === 0 ? `${label}: (none stated)\n` : `${label}:\n${entries.map((entry) => `- ${entry}`).join('\n')}\n`
  }
  const preset = typeof input.preset === 'string' && input.preset !== '' ? input.preset : presetForRole(input.role ?? task.role)
  const promiseCheck = preset === 'tester'
    ? '\n## Promise before explanation\nBefore the executor explains anything, recover the promised sections from the agreed primary sources and compare them with the requirement list, the plan and this brief through `plugins/test-cases/lib/promise-audit.mjs` (`auditPromise`, `readinessOf`). A new idea in a note is not consent; a section missing from the brief blocks readiness even when the listed checks passed.\n'
    : ''
  const risky = [
    ['Rule owner', task.ruleOwner],
    ['Free decision bounds', task.freeDecisionBounds],
    ['Do not duplicate', task.doNotDuplicate],
    ['Formally working unacceptable example', task.negativeExample],
  ].filter(([, value]) => typeof value === 'string' && value.trim() !== '')
  const riskyCheck = risky.length === 0 ? '' : '\n## Risky change\n' + risky.map(([label, value]) => `- ${label}: ${value.trim()}`).join('\n') + '\n'
  const contract = `You are a delegated specialist in DeepSeek Harness. Task ${task.id}: ${task.title}

Role: ${input.role ?? task.role ?? 'specialist'}
${list('Objective', [task.objective])}
${list('Scope (you may touch)', task.scope)}
${list('Non-scope (do not touch)', task.nonScope)}
${list('Inputs (given to read; changing them is outside scope)', input.inputs)}
${list('Acceptance (the orchestrator decides)', task.acceptance.map((entry) => entry.text))}
${oracleSection(task, input)}
${contractBlock(task)}${riskyCheck}${promiseCheck}`
  const excerpt = ruleExcerptSection(task?.scope)
  const tail = `${typeof extra.carryForward === 'string' && extra.carryForward.trim() !== '' ? `\n${extra.carryForward}\n` : ''}
${requiredOutputSection(preset)}

## Rules

- Read the callers before you edit; take the smallest complete change; do not add a dependency for a few lines.
- Name things in the project's words (\`docs/TERMINOLOGY.md\` when present); never invent a term, and cite an identifier as evidence after the plain statement.
- Do not guess with tests: observe first, then persist the case. Run the product and quote what it produced; when the brief asks for a case, record it with \`case_record\` (red-first evidence for automated). A test file only for an observed case, and name the production behaviour it protects.
- Do not expand scope. If the brief is wrong, say so and stop.
- Use \`task_note\` for significant findings and \`task_get\` to re-read the task. The orchestrator owns acceptance.

${input.timebox === undefined ? '' : `Timebox: ${input.timebox}\n`}`
  return { contract, excerpt, tail }
}

/**
 * The rendered brief. The contract is never cut: when the generic tail does not fit it is left
 * out with a named note, and the caller refuses the delegation only when the CONTRACT itself is
 * over the limit (see briefLimitRefusal).
 */
export function renderBrief(task, input, limit = 20000, extra = {}) {
  const { contract, excerpt, tail } = briefParts(task, input, extra)
  // THE RULE EXCERPT GOES FIRST: it is derived from the scope alone, while the contract says what is judged.
  if (contract.length + excerpt.length + tail.length <= limit) return contract + excerpt + tail
  if (contract.length + tail.length <= limit) return contract + tail + `\n[Brief shortened at ${limit} characters: the scope rule excerpt was left out first. The task contract above (objective, scope, non-scope, inputs, acceptance, oracle) is complete; the task fields remain authoritative.]\n`
  if (contract.length <= limit) return contract + `\n[Brief shortened at ${limit} characters: the scope rule excerpt was left out first, followed by the required-output form, the standing rules and any carry-forward. The task contract above (objective, scope, non-scope, inputs, acceptance, oracle) is complete; the task fields remain authoritative.]\n`
  // THE CONTRACT DOES NOT FIT. Nothing is cut here; the caller must refuse by name.
  return contract
}

/**
 * The named refusal for a contract that cannot be sent whole. A silently shortened contract is a
 * child that judges fewer criteria than the row states, which is worse than no child at all.
 */
export function briefLimitRefusal(task, input, limit = 20000, extra = {}) {
  for (const [field, cap] of [['scope', 50], ['nonScope', 50], ['acceptance', 50], ['criteria', 40], ['constraints', 50]]) {
    const values = Array.isArray(task?.[field]) ? task[field] : []
    if (values.length > cap) {
      return {
        ok: false,
        code: 'brief_too_many_items',
        field,
        size: values.length,
        limit: cap,
        message: `delegate_task: ${field} has ${values.length} items, over the limit ${cap}; nothing was cut and no child was started. Shorten ${field} or split the task.`,
      }
    }
  }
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

/** The scope rule excerpt from its ONE owner, plugins/delegation-brief/lib/rule-excerpt.mjs. */
export function ruleExcerptSection(scope) {
  const paths = (Array.isArray(scope) ? scope : []).map((entry) => scopeClaim(entry)).filter((value) => value !== '')
  if (paths.length === 0) return ''
  const owner = delegationBriefModule('lib/rule-excerpt.mjs')
  return owner === null ? '' : owner.ruleExcerpt(paths)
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
 * R-H42 / ARCH-H-18: the orchestrator's own check of the plan's premises before a task is issued.
 *
 * This is NOT the tester's reconstruction of the promise (R-H43): here the orchestrator confirms
 * the six facts a premise rests on and refuses a premise whose named location cannot be found.
 * An unrelated defect is recorded in its own list and is never touched here.
 */
export function premiseReviewOf(premises, cwd = '') {
  if (!Array.isArray(premises)) return null
  const rows = premises.filter((entry) => entry !== null && typeof entry === 'object' && !Array.isArray(entry))
  if (rows.length === 0) return null
  const listOf = (value) => {
    if (Array.isArray(value)) return value.filter((entry) => typeof entry === 'string' && entry.trim() !== '').map((entry) => entry.trim())
    return typeof value === 'string' && value.trim() !== '' ? [value.trim()] : []
  }
  const joined = (key) => [...new Set(rows.flatMap((row) => listOf(row[key])))].join('; ')
  const defects = rows.flatMap((row) => listOf(row.defects))
  const location = joined('location')
  const owner = joined('owner')
  const code = joined('code')
  const conflict = joined('conflict')
  const cost = joined('cost')
  const review = {
    claim: joined('claim'),
    location, owner, code,
    defects: defects.length === 0 ? 'none recorded' : defects.join('; '),
    conflict, cost,
    unrelatedDefects: defects,
  }
  const missing = [['location', location], ['owner', owner], ['code', code], ['conflict', conflict], ['cost', cost]]
    .filter(([, value]) => value === '').map(([key]) => key)
  if (missing.length > 0) {
    return { ok: false, code: 'premise_refuted', returnTo: 'ARCHITECT', premiseReview: review, message: `delegate_task: the premise omits ${missing.join(', ')}; return the premise to the architect before dependent work` }
  }
  for (const row of rows) {
    for (const named of listOf(row.location)) {
      const colon = named.lastIndexOf(':')
      const suffix = colon > 0 ? named.slice(colon + 1) : ''
      const path = /^\d+(?::\d+)?$/.test(suffix) ? named.slice(0, colon) : named
      if (path === '') continue
      const resolved = isAbsolute(path) ? path : join(cwd, path)
      if (!existsSync(resolved)) {
        return { ok: false, code: 'premise_refuted', returnTo: 'ARCHITECT', premiseReview: review, location: named, message: `delegate_task: the premise names location "${named}" that does not exist; return the premise to the architect before dependent work` }
      }
    }
  }
  return { ok: true, premiseReview: review }
}

