/*
PURPOSE
  Verify the H01 baseline measurement record: one volume, version and environment are described;
  cold and repeated launch, short and long chat are measured; stages are separated; an unobserved
  stage is null with a reason and never zero; the after-comparison method is recorded; parallel
  time is not summed; the (N-1) preparation saving is named separately; the repeat run is compared
  with the baseline; and the running deployment was not restarted or changed.
INPUTS
  reads docs/cases/h01-baseline/baseline-2026-12-16.json and repeat-2026-12-16.json, the current
  deployment on 127.0.0.1:3080 and the installed profile; writes no file except $CASE_SUMMARY.
OUTPUTS
  exit 0 when every check holds, exit 1 with the failed check names otherwise; when
  CASE_NEGATIVE_CONTROL is set the validator is run against a tampered copy and must fail.
KEYWORDS  H01, baseline record, check, cold, repeat, short chat, long chat, deployment unchanged
*/
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { join, resolve } from 'node:path'
import { hostname } from 'node:os'

const ROOT = resolve(process.cwd())
const DIR = join(ROOT, 'docs/cases/h01-baseline')
const BASE = join(DIR, 'baseline-2026-12-16.json')
const REP = join(DIR, 'repeat-2026-12-16.json')
const DSH_HOME = process.env.DSH_HOME || join(process.env.HOME || '', '.npm', 'dsh')
const sha256 = (v) => createHash('sha256').update(v).digest('hex')
const failures = []
const fail = (m) => failures.push(m)
const ok = (cond, m) => { if (!cond) fail(m) }
const num = (v) => typeof v === 'number' && Number.isFinite(v)
const at = (obj, path) => path.split('.').reduce((o, k) => (o === null || o === undefined ? undefined : o[k]), obj)

let base = null, rep = null
try { base = JSON.parse(readFileSync(BASE, 'utf8')) } catch (e) { fail('baseline record is missing or unreadable: ' + e.message) }
try { rep = JSON.parse(readFileSync(REP, 'utf8')) } catch (e) { fail('repeat record is missing or unreadable: ' + e.message) }

function validate(base, rep) {
  const out = []
  const bad = (m) => out.push(m)
  const need = (cond, m) => { if (!cond) bad(m) }
  const nn = (v) => typeof v === 'number' && Number.isFinite(v)

  need(base && rep, 'both records must exist')
  if (!base || !rep) return out
  need(base.kind === 'h01-baseline-measurement' && rep.kind === 'h01-baseline-measurement', 'records must be H01 measurements')
  need(base.taskId === 'task-mxq74937-725mb1', 'task id is missing')
  need(Array.isArray(base.requirementIds) && base.requirementIds.includes('R-H01') && base.requirementIds.includes('R-H21'), 'requirements R-H01 and R-H21 must be named')

  // one environment, version and volume
  const envKeys = ['host', 'platform', 'release', 'node', 'date', 'gitHead', 'browser']
  for (const k of envKeys) need(typeof base.environment?.[k] === 'string' && base.environment[k] !== '', `environment.${k} must be described`)
  need(nn(base.environment?.cpus) && nn(base.environment?.totalMemMB), 'machine cpu/memory facts are missing')
  need(typeof base.deployment?.dshVersion === 'string' && base.deployment.dshVersion !== '', 'dsh version is missing')
  need(typeof base.deployment?.profileSha256 === 'string' && base.deployment.profileSha256.length === 64, 'installed profile hash is missing')
  need(base.deployment?.profileMatchesRepo === true, 'the installed profile must match the repository profile')
  need(nn(base.deployment?.pid) && typeof base.deployment?.startedAt === 'string', 'deployment pid and start time are missing')
  need(nn(base.volume?.taskRecords) && nn(base.volume?.sessionsInWorkspace), 'the measured volume is not described')
  need(base.volume?.measuredSessions?.long === rep.volume?.measuredSessions?.long && base.volume?.measuredSessions?.short === rep.volume?.measuredSessions?.short, 'the measured chat list differs between baseline and repeat')
  need(base.volume?.longSessionId === base.volume?.measuredSessions?.long && base.volume?.shortSessionId === base.volume?.measuredSessions?.short, 'the measured chat ids are not the fixed list')
  need(JSON.stringify(base.volume?.measuredTaskIds) === JSON.stringify(rep.volume?.measuredTaskIds) && Array.isArray(base.volume?.measuredTaskIds), 'the measured accepted-task list differs between baseline and repeat')
  need(JSON.stringify(base.workflow?.sessions?.map((s) => s.sessionId)) === JSON.stringify(rep.workflow?.sessions?.map((s) => s.sessionId)), 'the measured session list differs between baseline and repeat')
  need(JSON.stringify(base.workflow?.completedTasks?.map((t) => t.id)) === JSON.stringify(rep.workflow?.completedTasks?.map((t) => t.id)), 'the accepted-task list differs between baseline and repeat')
  need(Array.isArray(base.volume?.measuredTaskIds), 'the measured accepted-task list is missing')
  for (const k of envKeys.filter((key) => key !== 'date')) need(base.environment?.[k] === rep.environment?.[k], `environment.${k} differs between baseline and repeat`)
  need(rep.deployment?.pid === base.deployment?.pid && rep.deployment?.startedAt === base.deployment?.startedAt, 'the deployment pid/start time changed between runs')
  need(rep.deployment?.profileSha256 === base.deployment?.profileSha256 && rep.environment?.dshVersion === base.environment?.dshVersion, 'the version or profile changed between runs')

  // cold and repeated launches with separated stages
  for (const key of ['cold', 'repeat']) {
    const l = base.launches?.[key]
    need(l, `launches.${key} is missing`)
    if (!l) continue
    for (const stage of ['first_visible_text_ms', 'list_ready_ms', 'composer_ready_ms']) {
      need(nn(l.stages?.[stage]), `launches.${key}.stages.${stage} must be a measured number`)
      need(nn(rep.launches?.[key]?.stages?.[stage]), `launches.${key}.stages.${stage} must be measured in the repeat run`)
    }
    need(nn(l.navigation?.ttfb_ms) && nn(l.navigation?.load_ms), `launches.${key}.navigation must be measured`)
    need(nn(l.rendering?.fcp_ms) && nn(l.rendering?.long_tasks_total_ms), `launches.${key}.rendering must be measured`)
    need(nn(l.network?.requests) && nn(l.network?.resources?.transfer), `launches.${key}.network must be measured`)
  }

  // short and long chat
  const short = base.chats?.short
  need(short && nn(short.ui?.history_ms) && nn(short.ui?.first_text_ms) && nn(short.ui?.input_ready_ms), 'short chat stages are missing')
  need(short?.ui?.completeness === true, 'short chat result completeness must be shown')
  need(nn(short?.stored?.requests) && short.stored.requests >= 1 && nn(short?.stored?.tokens?.billed), 'short chat model requests/tokens are missing')
  need(nn(short?.stored?.messageCounts?.assistantMessages) && short.stored.messageCounts.assistantMessages >= 1, 'short chat has no complete assistant message')
  const long = base.chats?.long
  need(long && nn(long.ui?.history_ms) && nn(long.ui?.first_text_ms) && nn(long.ui?.input_ready_ms), 'long chat stages are missing')
  need(long?.ui?.completeness === true, 'long chat result completeness must be shown')
  need(nn(long?.panel?.ready_ms), 'panel readiness is missing')
  need(nn(long?.stored?.requests) && long.stored.requests >= 1 && nn(long?.stored?.tokens?.billed), 'long chat model requests/tokens are missing')

  // missing is null with a reason, never zero; a zero is allowed only as a measured value
  const monitored = ['launches.cold.stages', 'launches.repeat.stages', 'chats.short.ui', 'chats.long.ui', 'chats.long.panel']
  const nulls = new Set()
  for (const prefix of monitored) {
    const obj = at(base, prefix)
    if (!obj) continue
    for (const [k, v] of Object.entries(obj)) if (v === null) nulls.add(`${prefix}.${k}`)
  }
  for (const path of nulls) need(Object.keys(base.missing ?? {}).includes(path), `null metric ${path} has no reason in missing`)
  need(Object.keys(base.missing ?? {}).length === 0, 'the baseline record still has unobserved stages: ' + Object.keys(base.missing ?? {}).join(', '))
  for (const [path, reason] of Object.entries(base.missing ?? {})) {
    need(typeof reason === 'string' && reason.length > 5, `missing reason for ${path} is empty`)
    const v = at(base, path)
    need(v === null || v === undefined, `a missing metric ${path} must not carry a value (zero substitution)`)
  }

  // method and comparison
  need(base.method?.id === rep.method?.id && base.method?.id === 'h01-baseline-v1', 'the method id is missing')
  need(base.method?.driverSha256 === rep.method?.driverSha256, 'the repeat run used another driver version')
  need(base.method?.parallelRule?.wallClockOnly === true && base.method?.parallelRule?.stagesSummed === false, 'parallel time must not be summed into the total')
  need(typeof base.method?.afterMethod === 'string' && base.method.afterMethod.length > 40, 'the after-comparison method is not recorded')
  need(base.method?.missingRule?.includes('null') && base.method?.missingRule?.includes('never zero'), 'the missing-measurement rule is not recorded')
  const saving = base.savings
  need(saving?.isMeasurement === false, 'potential saving must be marked as not measured')
  need(typeof saving?.formula === 'string' && saving.formula.includes('(N - 1)'), 'the (N - 1) * preparation saving formula is not named')
  need(nn(saving?.preparationMs) && nn(saving?.exampleN), 'the preparation time is not measured')
  if (nn(saving?.preparationMs) && nn(saving?.exampleN)) need(saving.potentialMs === (saving.exampleN - 1) * saving.preparationMs, 'potential saving does not follow the formula')

  // repeat run compared with the baseline
  need(rep.comparison?.sameMethod === true && rep.comparison?.sameDriver === true, 'the repeat comparison does not claim the same method and driver')
  need(rep.comparison?.environmentSame === true, 'the repeat comparison does not show the same environment')
  need(nn(rep.comparison?.metrics) === false && typeof rep.comparison?.metrics === 'object', 'the repeat comparison has no metric table')
  const comparable = Object.keys(rep.comparison?.metrics ?? {}).length
  need(comparable >= 25, `the repeat comparison has only ${comparable} metrics`)
  for (const [k, row] of Object.entries(rep.comparison?.metrics ?? {})) {
    need(nn(row?.baseline) && nn(row?.repeat) && nn(row?.delta), `comparison row ${k} is incomplete`)
  }

  // what was not measured is named
  need(Array.isArray(base.limitations) && base.limitations.length >= 3, 'the limitations (what is not measured and why) are not named')

  // workflow: accepted results, queues, duplicate builds, model calls
  const tasks = base.workflow?.completedTasks
  need(Array.isArray(tasks) && tasks.length >= 1, 'no accepted (done) task was measured')
  for (const t of tasks ?? []) {
    for (const k of ['open_to_active', 'active_to_review', 'review_to_done', 'created_to_done']) need(nn(t.stagesMs?.[k]), `task ${t.id} stage ${k} is missing`)
  }
  need(nn(base.workflow?.duplicateBuilds?.toolCallsScanned), 'duplicate build scan did not report scanned tool calls')
  need(base.workflow?.duplicateBuilds?.measured === true, 'duplicate builds were not measured')
  const sessionRows = base.workflow?.sessions ?? []
  need(sessionRows.some((s) => nn(s.requests) && s.requests > 0), 'no model requests were measured in the workflow sessions')
  for (const s of sessionRows) if (s.missing === undefined) need(nn(s.requests) && nn(s.tokens?.billed), `session ${s.sessionId} model spend is incomplete`)

  return out
}

function deploymentNow(base) {
  const out = []
  const need = (cond, m) => { if (!cond) out.push(m) }
  let pid = null, startedAt = null
  try {
    const line = execFileSync('ss', ['-ltnp'], { encoding: 'utf8' }).split('\n').find((l) => /:3080\s/.test(l))
    pid = line ? Number(/pid=(\d+)/.exec(line)?.[1]) : null
    if (pid) {
      const stat = readFileSync(`/proc/${pid}/stat`, 'utf8')
      const after = stat.slice(stat.lastIndexOf(')') + 2).trim().split(/\s+/)
      const ticks = Number(after[19])
      const btime = Number(/^btime\s+(\d+)$/m.exec(readFileSync('/proc/stat', 'utf8'))?.[1])
      startedAt = new Date((btime + ticks / 100) * 1000).toISOString()
    }
  } catch { /* reported below */ }
  need(pid === base.deployment?.pid, `the deployment pid changed: recorded ${base.deployment?.pid}, now ${pid}`)
  need(startedAt === base.deployment?.startedAt, `the deployment start time changed: recorded ${base.deployment?.startedAt}, now ${startedAt}`)
  let dshVersion = null, profileSha = null
  try { dshVersion = JSON.parse(readFileSync('/home/iustimov/.npm/node/lib/node_modules/@deepseek-ai/dsh/package.json', 'utf8')).version } catch { /* empty */ }
  try { profileSha = sha256(readFileSync(join(DSH_HOME, 'profiles/web/cordis.patch.yml'))) } catch { /* empty */ }
  need(dshVersion === base.deployment?.dshVersion, 'the harness version changed')
  need(profileSha === base.deployment?.profileSha256, 'the installed profile changed')
  return out
}

let result
if (process.env.CASE_NEGATIVE_CONTROL) {
  const tampered = rep === null ? null : JSON.parse(JSON.stringify(rep))
  if (tampered) tampered.savings.isMeasurement = true
  result = validate(base, tampered)
  if (result.length > 0) process.stdout.write('negative control caught: ' + result.join('; ') + '\n')
  else process.stdout.write('negative control NOT caught\n')
  process.exitCode = result.length > 0 ? 1 : 0
} else {
  result = validate(base, rep)
  if (base) result.push(...deploymentNow(base))
  const summary = {
    failures: result.length,
    environment_fields: base ? ['host', 'platform', 'release', 'node', 'date', 'gitHead', 'browser'].filter((k) => typeof base.environment?.[k] === 'string' && base.environment[k] !== '').length : 0,
    launches_measured: base ? ['cold', 'repeat'].filter((k) => base.launches?.[k] && ['first_visible_text_ms', 'list_ready_ms', 'composer_ready_ms'].every((s) => num(base.launches[k].stages?.[s]))).length : 0,
    chats_measured: base ? ['short', 'long'].filter((k) => base.chats?.[k]?.stored?.requests >= 1).length : 0,
    stages_measured: base ? Object.values(base.launches ?? {}).reduce((a, l) => a + Object.values(l?.stages ?? {}).filter(num).length, 0) + Object.values(base.chats?.short?.ui ?? {}).filter(num).length + Object.values(base.chats?.long?.ui ?? {}).filter(num).length : 0,
    missing_recorded_as_null: base ? Object.keys(base.missing ?? {}).length : 0,
    repeat_compared: base && rep ? Object.keys(rep.comparison?.metrics ?? {}).length : 0,
    parallel_not_summed: base?.method?.parallelRule?.wallClockOnly === true && base?.method?.parallelRule?.stagesSummed === false ? 1 : 0,
    savings_formula_separate: base?.savings?.isMeasurement === false ? 1 : 0,
    deployment_unchanged: result.some((m) => /deployment pid|deployment start time|harness version|installed profile changed/.test(m)) ? 0 : 1,
    startedAt: base?.capturedAt ?? null,
  }
  if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({
    metrics: summary,
    hashes: { baseline: base ? 'sha256:' + sha256(readFileSync(BASE)) : '', repeat: rep ? 'sha256:' + sha256(readFileSync(REP)) : '' },
    artifacts: ['docs/cases/h01-baseline/baseline-2026-12-16.json', 'docs/cases/h01-baseline/repeat-2026-12-16.json'],
    coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'],
  }, null, 2) + '\n')
  process.stdout.write(JSON.stringify({ ok: result.length === 0, failures: result, metrics: summary }, null, 2) + '\n')
  process.exitCode = result.length === 0 ? 0 : 1
}
