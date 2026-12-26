/**
 * PURPOSE
 *   Remove dangling requirement references from taskboard rows and report them without touching valid references.
 * INPUTS
 *   node scripts/ledger/taskboard/service.mjs --dry-run (default) or --apply; the workspace taskboard ledger, docs/analysis/*.json and the requirement mirrors in state/req/.
 * OUTPUTS
 *   One JSON report on stdout; with --apply the board is written through the taskboard service and a timestamped backup is kept under .dsh/backups/.
 * KEYWORDS
 *   taskboard, repair, reqIds, requirement reference, leftover
 * ACCEPTS: NONE
 * PROOF: node scripts/ledger/taskboard/service.mjs --dry-run
 *
 * A task row's reqIds can name an analysis requirement (R-*) or a requirement record (REQ-*).
 * A reference is valid when the id appears in the requirements[] of a record under
 * docs/analysis/*.json or names a current record under state/req/. Every other R-* or REQ-*
 * id is dangling: it is removed, valid ids in the same array stay, and the row gets a
 * timeline note naming what was removed.
 * The write goes through the taskboard service so the journal, snapshot, export and panel
 * projection stay one written record; the export is never edited by hand.
 * Two rows with the same broken id are independent; a second run finds nothing to change.
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

export function runRepairRefs({ createService, readBoard, argv = process.argv.slice(2), cwd = resolve(process.env.DSH_PROJECT_ROOT || process.cwd()) }) {
  const boardPath = join(cwd, '.dsh', 'taskboard.json')
  const analysisDir = join(cwd, 'docs', 'analysis')
  const requirementDir = join(cwd, 'state', 'req')
  const apply = argv.includes('--apply')
  const dryRun = argv.includes('--dry-run')
  if (apply && dryRun) {
    console.error('taskboard reqIds repair: use either --dry-run or --apply, not both')
    return 1
  }
  if (!existsSync(boardPath)) {
    console.error('taskboard reqIds repair: no board at ' + boardPath)
    return 1
  }

  /** The requirement ids a taskboard reference may name: analysis requirements and current mirrors. */
  const validIds = new Set()
  const analysisFiles = readdirSync(analysisDir).filter((name) => name.endsWith('.json')).sort()
  for (const name of analysisFiles) {
    const record = JSON.parse(readFileSync(join(analysisDir, name), 'utf8'))
    for (const requirement of Array.isArray(record?.requirements) ? record.requirements : []) {
      if (typeof requirement?.id === 'string' && requirement.id !== '') validIds.add(requirement.id)
    }
  }
  const validAnalysisIds = new Set(validIds)
  const mirrorFiles = existsSync(requirementDir) ? readdirSync(requirementDir).filter((name) => name.endsWith('.md')).sort() : []
  for (const name of mirrorFiles) validIds.add(name.slice(0, -3))
  const isRequirementRef = (id) => typeof id === 'string' && (id.startsWith('R-') || id.startsWith('REQ-'))
  const isBroken = (id) => isRequirementRef(id) && !validIds.has(id)

  /** Every row that carries a dangling reference, with the ids to remove and keep. */
  function planOf(board) {
    const rows = []
    const broken = new Set()
    for (const task of Array.isArray(board?.tasks) ? board.tasks : []) {
      const ids = Array.isArray(task?.reqIds) ? task.reqIds : []
      const removed = ids.filter(isBroken)
      if (removed.length === 0) continue
      for (const id of removed) broken.add(id)
      rows.push({ id: task.id, removed, kept: ids.filter((id) => !removed.includes(id)) })
    }
    const brokenIds = [...broken].sort()
    return {
      rows,
      brokenIds,
      brokenAnalysisIds: brokenIds.filter((id) => id.startsWith('R-')),
      brokenRequirementRecordIds: brokenIds.filter((id) => id.startsWith('REQ-')),
      refsRemoved: rows.reduce((n, row) => n + row.removed.length, 0),
      rowsKeepingValidIds: rows.filter((row) => row.kept.length > 0).length,
    }
  }

  /** The cancellation facts the ledger holds; no reason is guessed or written. */
  function cancellationReport(board) {
    const cancelled = (Array.isArray(board?.tasks) ? board.tasks : []).filter((task) => task.status === 'cancelled')
    const withReasonField = cancelled.filter((task) => typeof task.reason === 'string' && task.reason.trim() !== '')
    const withCancellationNote = cancelled.filter((task) => (Array.isArray(task.timeline) ? task.timeline : []).some((entry) => entry?.kind === 'cancelled' && typeof entry.text === 'string' && /^Cancelled: \S/.test(entry.text)))
    return {
      cancelled: cancelled.length,
      cancelledWithoutReasonField: cancelled.length - withReasonField.length,
      cancelledWithCancellationNote: withCancellationNote.length,
      cancelledWithoutCancellationNote: cancelled.length - withCancellationNote.length,
    }
  }

  const board = readBoard(boardPath)
  const plan = planOf(board)
  const report = {
    mode: apply ? 'apply' : 'dry-run',
    board: boardPath,
    analysisRecords: analysisFiles.length,
    validAnalysisRequirementIds: validAnalysisIds.size,
    requirementMirrorRecords: mirrorFiles.length,
    validRequirementIds: validIds.size,
    brokenIds: plan.brokenIds,
    brokenAnalysisIds: plan.brokenAnalysisIds,
    brokenRequirementRecordIds: plan.brokenRequirementRecordIds,
    rowsChanged: plan.rows.length,
    refsRemoved: plan.refsRemoved,
    rowsKeepingValidIds: plan.rowsKeepingValidIds,
    revisionBefore: board.revision,
    cancellations: cancellationReport(board),
  }
  if (plan.rows.length > 0) report.rows = plan.rows.map((row) => ({ id: row.id, removed: row.removed, kept: row.kept }))

  if (!apply) {
    console.log(JSON.stringify(report, null, 2))
    return 0
  }

  if (plan.rows.length > 0) {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    const backupDir = join(cwd, '.dsh', 'backups', 'repair-taskboard-refs-' + stamp)
    mkdirSync(backupDir, { recursive: true })
    for (const file of ['taskboard.json', 'taskboard.snapshot.json', 'taskboard.events.ndjson', 'taskboard.rows.json']) {
      const source = join(cwd, '.dsh', file)
      if (existsSync(source)) copyFileSync(source, join(backupDir, file))
    }
    const service = createService({ file: boardPath }, { warn() {}, info() {}, error() {} })
    let applied = 0
    for (const planned of plan.rows) {
      const current = readBoard(boardPath).tasks.find((task) => task.id === planned.id)
      if (current === undefined) continue
      const ids = Array.isArray(current.reqIds) ? current.reqIds : []
      const removed = ids.filter(isBroken)
      if (removed.length === 0) continue
      const kept = ids.filter((id) => !removed.includes(id))
      const updated = service.update(cwd, { id: current.id, expectedRevision: current.revision, patch: { reqIds: kept }, chatId: '' })
      if (updated?.ok !== true) {
        report.error = 'update refused for ' + current.id + ': ' + JSON.stringify(updated?.code ?? updated)
        console.log(JSON.stringify(report, null, 2))
        return 1
      }
      const noted = service.note(cwd, { id: current.id, chatId: '', text: 'Data repair: removed dangling requirement reference(s) ' + removed.join(', ') + ' from reqIds; no current requirement record exists for them.' })
      if (noted?.ok !== true) {
        report.error = 'timeline note refused for ' + current.id + ': ' + JSON.stringify(noted?.code ?? noted)
        console.log(JSON.stringify(report, null, 2))
        return 1
      }
      applied += 1
    }
    report.backup = backupDir
    report.appliedRows = applied
  }

  const after = readBoard(boardPath)
  const remaining = planOf(after)
  report.revisionAfter = after.revision
  report.remainingBrokenIds = remaining.brokenIds
  report.remainingRows = remaining.rows.length
  try {
    JSON.parse(readFileSync(boardPath, 'utf8'))
    report.boardParses = true
  } catch (error) {
    report.boardParses = false
    report.parseError = error instanceof Error ? error.message : String(error)
  }
  console.log(JSON.stringify(report, null, 2))
  return report.remainingRows === 0 && report.boardParses ? 0 : 1
}
