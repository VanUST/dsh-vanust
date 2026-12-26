import { byId, cell, planItemRows, utf8 } from './views-data.mjs'
import { planDecisions, planItemGroupsOf, planStatusCounts } from './views-plan-groups.mjs'
import { PLAN_DECISION_ROWS, PLAN_INITIATIVE_ROWS, PLAN_TASK_ROWS, PLAN_YAML_LIMIT_BYTES, PLAN_YAML_TITLE_LIMIT, idCell, planProjection, planSections, shortTitle } from './views-plan-rows.mjs'
export function renderPlanJson(initiatives = [], model = { tasks: [] }, cases = [], options = {}) {
  return `${JSON.stringify(planProjection(initiatives, model, cases, options))}\n`
}


/**
 * `plan.md`: the initiatives of the analysis records, their stage, what is confirmed, what is
 * left, and which tasks are still open - ONE LINE PER INITIATIVE plus a short list of the work in
 * flight. The aim is a new session's minute, not the archive: requirement TEXTS stay in the
 * analysis records and are not copied here; the page carries their ids and statuses, and the open
 * tasks with their title and status.
 *
 * WHY A VIEW AND NOT A HAND-WRITTEN FILE. The plan used to be docs/PROJECT-PLAN.md, which went
 * stale between edits. The order and stage of an initiative are already in its analysis record
 * (docs/analysis/<id>.json) and the task statuses are in the journal, so the page is derived from
 * both: it cannot disagree with them, and it is regenerated with every other projection.
 *
 * DETERMINISM. Work in flight first, then the stage order, then id; requirements and tasks by id;
 * no date, no wall clock and no absolute path reaches the text. One input, one byte sequence.
 */
export function renderPlan(initiatives = [], model = { tasks: [] }, cases = [], options = {}) {
  const { records, rows, inFlight, withRemaining, provenWithoutCapability, withoutProof } = planSections(initiatives, model, cases)
  const lines = [
    '# План: инициативы журнала',
    '',
    'Сгенерированный вид из docs/analysis/*.json и журнала проекта (regenerateViews). Руками не правится; тексты требований остаются в записях анализа.',
    '',
  ]
  const decisions = planDecisions(model)
  const planItems = planItemRows(model.plans ?? [], model, cases, initiatives, { events: options.events })
  const hasPlans = (Array.isArray(model.plans) ? model.plans : []).some((plan) => plan !== null && typeof plan === 'object' && typeof plan.id === 'string')
  // THE LEDGER'S PLAN ITEMS ARE THE HUMAN PLAN once the owner has written them: the generated
  // initiative rows stay only as the fallback, so the owner's plan view does not show that word.
  if (hasPlans) {
    const itemLines = [
      '# План',
      '',
      'Сгенерированный вид из журнала проекта (regenerateViews). Руками не правится; тексты, порядок и связи пунктов — в файлах state/plan/.',
      ...planItemSection(planItems),
      ...decisionSection(decisions),
    ]
    return `${itemLines.join('\n').replace(/\n+$/, '')}\n`
  }
  if (records.length === 0) {
    lines.push('Записей анализа нет.')
    lines.push(...planItemSection(planItems))
    lines.push(...decisionSection(decisions))
    return lines.join('\n') + '\n'
  }
  // TWO COUNTS, TWO NAMES. "С открытыми задачами" counts INITIATIVES whose traced tasks are still
  // open - the last column of the table - and the open work below is listed per initiative. The
  // journal's own open tasks are a different set (a task need not be traced from a record), so
  // they are counted in their own sentence and listed under their own heading: the header used to
  // say "0 open tasks" next to a list of six (2026-11-28). The first three numbers keep their
  // wording because the panel parses this line (plugins/project-state-panel/client.js).
  const tracedOpen = inFlight.reduce((total, row) => total + row.openTasks.length, 0)
  lines.push(`Инициатив: ${rows.length}; с открытыми задачами: ${inFlight.length}; с несделанными требованиями: ${withRemaining.length}.`)
  lines.push('')
  lines.push('| Инициатива | Этап | Подтверждено | Осталось | Открытые задачи |')
  lines.push('|---|---|---|---|---|')
  for (const row of rows) {
    const human = row.record.human === undefined ? '' : [row.record.human.what, row.record.human.why, row.record.human.status, row.record.human.fromYou].join(' · ') + ' — '
    lines.push(`| ${human}${row.record.id} — ${shortTitle(row.record.title)} | ${String(row.record.status ?? 'unknown')} | ${row.confirmed.length} из ${row.requirements.length} | ${idCell(row.remaining.map((requirement) => requirement.id))} | ${idCell(row.openTasks.map((task) => task.id))} |`)
  }
  const draftRows = rows.flatMap((row) => row.drafts.map((requirement) => ({ initiative: row.record.id, requirement })))
  if (draftRows.length > 0) {
    lines.push('', `## Черновики требований (${draftRows.length})`, '', 'Черновик создан из сообщения владельца и ждёт подтверждения; в план, долг и гейты он не входит.', '')
    for (const entry of draftRows) lines.push(`- ${entry.requirement.text} — ${entry.initiative}/${entry.requirement.id}`)
  }
  const archivedRows = rows.flatMap((row) => row.archived.map((requirement) => ({ initiative: row.record.id, requirement })))
  if (archivedRows.length > 0) {
    lines.push('', `## Автоархив требований (${archivedRows.length})`, '', 'Требование осталось в истории записи; причина и дата — из записи, статус не менялся.', '')
    for (const entry of archivedRows) lines.push(`- ${entry.requirement.id} — ${entry.requirement.archivedAt}: ${entry.requirement.archiveReason ?? 'без причины'}`)
  }
  // A FALLEN PROOF IS NAMED, NOT JUST COUNTED. The same requirement row comes back to "Осталось";
  // this block says which case stopped standing and when, because "0 of 5" alone does not.
  if (withoutProof.length > 0) {
    lines.push('', `## Требования без доказательства (${withoutProof.length})`, '', 'Кейс требования перестал быть verified: та же строка требования снова требует работы; запись анализа не меняется и новое требование не создаётся.', '')
    for (const entry of withoutProof) {
      const reason = entry.cases.map((item) => `${item.id} — ${item.status}${item.at === null ? '' : `, ${item.at.slice(0, 10)}`}`)
      lines.push(`- ${entry.initiative}/${entry.requirement.id}: ${reason.join('; ')}`)
    }
  }
  // A PROVEN REQUIREMENT WITHOUT A CAPABILITY IS NAMED, NOT COUNTED AS PLAN PROGRESS. The list is
  // the visible debt of the record revision; the plan item appears only after the record carries
  // the capability, and this derivation never edits the analysis record.
  if (provenWithoutCapability.length > 0) {
    lines.push('', `## Proven без возможности (capability) (${provenWithoutCapability.length})`, '', 'Требование доказано, но не несёт capability: пункт плана не создаётся, пока запись не назовёт возможность. Записи анализа не переписываются этим видом.', '')
    for (const entry of provenWithoutCapability.slice(0, 30)) lines.push(`- ${entry.initiative}/${entry.requirement.id}`)
    if (provenWithoutCapability.length > 30) lines.push(`- … ещё ${provenWithoutCapability.length - 30}`)
  }
  lines.push(...planItemSection(planItems))
  lines.push(...decisionSection(decisions))
  if (inFlight.length > 0) {
    // The heading counts what the list under it holds, so the number in the header and the list
    // below can be checked against each other by reading the file.
    lines.push('', `## Открытые задачи инициатив (${inFlight.length} инициатив, ${tracedOpen} задач)`)
    for (const row of inFlight) {
      lines.push('', `### ${row.record.id}`)
      for (const task of row.openTasks) lines.push(`- ${task.id} (${String(task.status ?? 'unknown')}): ${shortTitle(task.title)}`)
    }
  }
  lines.push('', 'Записи анализа: docs/analysis/<initiative>.json.')
  return `${lines.join('\n').replace(/\n+$/, '')}\n`
}


/** The plan items of the ledger, approved and proposed, grouped by batch in chronology order. */
export function planItemSection(items = []) {
  if (items.length === 0) return []
  const lines = ['', `## Пункты плана (${items.length})`, '', 'Пункты плана и то, что их исполняет: требования, кейсы и задачи.', '']
  for (const group of planItemGroupsOf(items)) {
    lines.push(`### ${group.batchId === '' ? 'Без партии' : group.batchId}`)
    for (const id of group.items) {
      const item = items.find((entry) => String(entry.id) === id)
      if (item === undefined) continue
      lines.push(`- ${item.id} — ${shortTitle(item.title)} (${item.status})`)
      lines.push(`  - требования: ${idCell(item.requirements.map((requirement) => requirement.reqId ?? requirement.id))}`)
      lines.push(`  - кейсы: ${idCell(item.cases.map((entry) => entry.id))}`)
      lines.push(`  - задачи: ${idCell(item.tasks.map((task) => task.id))}`)
      if (item.estimate !== null || item.timeLimit !== null || item.estimateHistory.length > 0 || item.timeLimitHistory.length > 0) {
        const estimate = item.estimate === null
          ? 'не измерено'
          : `${item.estimate.unit} ${item.estimate.value === null ? 'не измерено' : item.estimate.value} (${item.estimate.by}, ${item.estimate.at})`
        lines.push(`  - оценка: ${estimate}`)
        if (item.timeLimit !== null) {
          const parts = []
          if (item.timeLimit.limit !== undefined) parts.push(`предел ${item.timeLimit.limit}`)
          if (item.timeLimit.minimumUsefulResult !== undefined) parts.push(`минимальный полезный результат: ${item.timeLimit.minimumUsefulResult}`)
          if (item.timeLimit.demoDate !== undefined) parts.push(`дата демонстрации ${item.timeLimit.demoDate}`)
          if (item.timeLimit.returnConditions !== undefined) parts.push(`условия возврата: ${item.timeLimit.returnConditions}`)
          lines.push(`  - предел: ${parts.join('; ')}`)
        }
        lines.push(`  - факт: ${item.fact.measured ? `${item.fact.value} ${item.fact.unit}` : 'не измерено'}`)
      }
    }
  }
  return lines
}

/**
 * The plan's decisions block: one row per live DECISION, newest first, the initiative it belongs
 * to and the rule it states. The same derivation feeds `plan.yaml`, so the two views cannot
 * disagree about which rules hold. It renders even when the workspace has no analysis records
 * yet: a decision is the journal's, not the initiative's.
 */
export function decisionSection(decisions) {
  if (decisions.length === 0) return []
  const lines = ['', `## Решения (${decisions.length})`, '', 'Порядок работ и условия остановки: строка — одно решение журнала; полный текст и причина — в файле решения.', '']
  lines.push('| Решение | Статус | Инициатива | Правило |')
  lines.push('|---|---|---|---|')
  for (const decision of decisions) {
    lines.push(`| ${decision.id} | ${cell(decision.status)} | ${cell(decision.initiative) === '' ? '—' : cell(decision.initiative)} | ${shortTitle(decision.title)} |`)
  }
  lines.push('', 'Файлы решений: state/decision/<ID>.md.')
  return lines
}

/** A YAML double-quoted scalar: JSON string escaping is a valid YAML 1.2 quoted scalar. */
export const yamlString = (value) => JSON.stringify(String(value ?? ''))

/**
 * `state/plan.yaml`: the plan the state feed puts into a new session's FIRST message.
 *
 * WHY A SECOND FILE. `plan.md` is the readable view (one row per initiative, every open task);
 * it is ten kilobytes, and L1 already carries the digest and the board. This is the same plan
 * with the archive dropped: only initiatives with unfinished work, their stage, how many of
 * their requirements are confirmed, and the nearest open tasks - no requirement texts, no
 * tables. `plugins/state-feed/lib/feed.mjs` reads it as the `## Plan` section of L1 and folds
 * it into the projection hash, so a plan change is a state change, not a silent edit.
 *
 * DETERMINISM. Same inputs and the same row limits as `plan.md` (`planSections`), no clock and
 * no absolute path: two runs on unchanged state produce identical bytes. The row limits and the
 * title cut keep the file inside `PLAN_YAML_LIMIT_BYTES`; the generator never truncates mid-line,
 * because half a YAML row is worse than a shorter plan.
 *
 * @param {object[]} initiatives - the analysis records, as `loadInitiatives` returns them.
 * @param {{tasks?: object[]}} [model] - output of `buildModel`.
 * @returns {string} the YAML document, newline-terminated.
 */
export function renderPlanYaml(initiatives = [], model = { tasks: [] }, cases = []) {
  const { rows, provenWithoutCapability } = planSections(initiatives, model, cases)
  const live = rows.filter((row) => row.remaining.length > 0 || row.openTasks.length > 0)
  // WHAT IS COUNTED AND WHAT IS PRINTED, side by side. "initiativesWithOpenWork" is the total of
  // initiatives that have unfinished work; "initiativesListed" is how many rows follow in this
  // file, because the list is capped (PLAN_INITIATIVE_ROWS) and a count of 30 above ten rows read
  // as an error (2026-11-28). The journal's open tasks are NOT here: the board carries them.
  const listedInitiatives = Math.min(live.length, PLAN_INITIATIVE_ROWS)
  const allPlans = Array.isArray(model.plans) ? model.plans : []
  const hasPlans = allPlans.some((plan) => plan !== null && typeof plan === 'object' && typeof plan.id === 'string')
  const planItems = planItemRows(allPlans, model, cases, initiatives), statusCounts = planStatusCounts(allPlans)
  const planGroups = planItemGroupsOf(planItems), shownItems = planItems.slice(0, PLAN_TASK_ROWS)
  const shownIds = new Set(shownItems.map((item) => String(item.id))), shownGroups = planGroups.slice(0, PLAN_TASK_ROWS)
  const lines = [
    '# GENERATED — DO NOT EDIT. The plan summary the state feed delivers in L1,',
    '# written by regenerateViews() from docs/analysis/*.json. The full view is state/views/plan.md.',
    'schemaVersion: 1',
    `initiativesWithOpenWork: ${live.length}`,
    `initiativesListed: ${listedInitiatives}`,
    `provenWithoutCapability: ${provenWithoutCapability.length}`,
    `provenWithoutCapabilityListed: ${Math.min(provenWithoutCapability.length, PLAN_TASK_ROWS)}`,
    `planItems: ${planItems.length}`,
    `planItemsListed: ${shownItems.length}`,
    `planApproved: ${statusCounts.approved}`,
    `planProposed: ${statusCounts.proposed}`,
    `planRejected: ${statusCounts.rejected}`,
  ]
  lines.push(live.length === 0 ? 'work: []' : 'work:')
  for (const row of live.slice(0, PLAN_INITIATIVE_ROWS)) {
    lines.push(`  - id: ${yamlString(row.record.id)}`)
    lines.push(`    title: ${yamlString(shortTitle(row.record.title, PLAN_YAML_TITLE_LIMIT))}`)
    lines.push(`    stage: ${yamlString(String(row.record.status ?? 'unknown'))}`)
    lines.push(`    confirmed: ${row.confirmed.length}`)
    lines.push(`    requirements: ${row.requirements.length}`)
    lines.push(`    openTasks: [${row.openTasks.map((task) => yamlString(task.id)).join(', ')}]`)
  }
  if (live.length > PLAN_INITIATIVE_ROWS) {
    lines.push(`  # +${live.length - PLAN_INITIATIVE_ROWS} more initiatives with open work: state/views/plan.md`)
  }
  // The journal's open tasks are not plan items: board.md carries every open task, and a task
  // without a requirement must not move this summary. Only proven requirements lacking a
  // capability are named, so the record revision stays visible in the L1 plan.
  if (provenWithoutCapability.length > 0) {
    lines.push('provenWithoutCapabilityItems:')
    for (const entry of provenWithoutCapability.slice(0, PLAN_TASK_ROWS)) {
      lines.push(`  - id: ${yamlString(`${entry.initiative}/${entry.requirement.id}`)}`)
    }
    if (provenWithoutCapability.length > PLAN_TASK_ROWS) {
      lines.push(`  # +${provenWithoutCapability.length - PLAN_TASK_ROWS} more proven requirements without capability: state/views/plan.md`)
    }
  }
  // THE PLAN ITEMS AND THEIR BATCHES: the same rows and groups plan.json carries, capped.
  if (hasPlans) {
    lines.push(planItems.length === 0 ? 'items: []' : 'items:')
    for (const item of shownItems) lines.push(`  - { id: ${yamlString(item.id)}, title: ${yamlString(shortTitle(item.title, PLAN_YAML_TITLE_LIMIT))}, status: ${yamlString(item.status)}, order: ${item.order}, batchId: ${yamlString(item.batchId)}, planned: ${item.planned}, requirements: ${item.counts.requirements}, cases: ${item.counts.cases}, tasks: ${item.counts.tasks} }`)
    if (shownItems.length < planItems.length) lines.push(`  # +${planItems.length - shownItems.length} more plan items: state/views/plan.md`)
    lines.push(planGroups.length === 0 ? 'groups: []' : 'groups:')
    for (const group of shownGroups) lines.push(`  - { batchId: ${yamlString(group.batchId)}, order: ${group.order}, items: [${group.items.filter((id) => shownIds.has(id)).map(yamlString).join(', ')}] }`)
    if (shownGroups.length < planGroups.length) lines.push(`  # +${planGroups.length - shownGroups.length} more plan groups: state/views/plan.md`)
  }
  // THE DECISIONS COME BEFORE THE OPEN WORK: the order and the stop conditions are what a new
  // session has to know first. The cap is enforced here rather than hoped for, because this is
  // the one block that grows with every accepted decision: the OLDEST rows are dropped and named
  // by a marker (never a half row), while the newest decisions always make it in; `plan.md` still
  // lists all of them. One row is one line — id, initiative, short title — so four decisions cost
  // ~440 bytes instead of ~520 and the block fits beside the initiatives.
  const decisions = planDecisions(model)
  const decisionBlock = (shown) => {
    if (decisions.length === 0) return []
    const block = [`decisions: ${decisions.length}`]
    for (const decision of shown) {
      block.push(`  - { id: ${yamlString(decision.id)}, initiative: ${yamlString(decision.initiative)}, title: ${yamlString(shortTitle(decision.title, PLAN_YAML_TITLE_LIMIT))} }`)
    }
    if (shown.length < decisions.length) block.push(`  # +${decisions.length - shown.length} older decisions: state/views/plan.md`)
    return block
  }
  let shown = decisions.slice(0, PLAN_DECISION_ROWS)
  let block = decisionBlock(shown)
  const compose = () => `${[...lines, ...block].join('\n')}\n`
  while (shown.length > 0 && utf8(compose()) > PLAN_YAML_LIMIT_BYTES) {
    shown = shown.slice(0, -1)
    block = decisionBlock(shown)
  }
  // Even the count line can be one line too many: then the block leaves the file and plan.md
  // stays the only place a plan reader sees the decisions.
  if (shown.length === 0 && utf8(compose()) > PLAN_YAML_LIMIT_BYTES) block = []
  return compose()
}

/**
 * Render every projection.
 *
 * @param {object} model - output of `buildModel`.
 * @param {{lastSeq?: number, digestLimit?: number, staleIds?: Set<string>, plan?: object[], cases?: object[],
 *   debt?: object, generatedAt?: string|null, planInputs?: object, planComplete?: boolean, planProblems?: string[]}} [options]
 * @returns {{[relPath: string]: string}} files keyed by their path under `state/views/`.
 */
