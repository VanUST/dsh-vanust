// R-3 acceptance driver: one analysis_upsert patch names ONE requirement or ONE trace row; the
// rest of the record and its task links survive. A requirement is not deleted because a patch did
// not name it; it leaves the active set only by its status. The record is a copy of the real
// docs/analysis/panel-owner-view.json; the store is the real plugins/analysis/store.mjs.
//
// Oracle: docs/analysis/board-and-panel-extras.json R-3 (rev 12), criteria MRG-AC-1..3:
// a patch of one requirement preserves the others and their task links; a patch of one trace row
// preserves the other rows; an unnamed requirement is not silently deleted (only by status).
// The wrong product is a copy whose store replaces the arrays instead of merging by id.
import { cpSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = join(import.meta.dirname, '..', '..', '..')
const { createService } = await import(pathToFileURL(join(ROOT, 'plugins/analysis/store.mjs')).href)
const results = []
const check = (name, pass, detail) => {
  results.push({ name, pass: pass === true, detail: String(detail).slice(0, 1800) })
  console.log((pass === true ? 'PASS ' : 'FAIL ') + name + ' :: ' + String(detail).slice(0, 800))
}
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''
if (control !== '') { check('negative-control:' + control, false, 'the driver was asked to break its own assertion'); process.exit(1) }

const TEMP = mkdtempSync(join(tmpdir(), 'r3-merge-'))
mkdirSync(join(TEMP, 'docs/analysis'), { recursive: true })
const source = join(ROOT, 'docs/analysis/panel-owner-view.json')
cpSync(source, join(TEMP, 'docs/analysis/panel-owner-view.json'))
const service = createService({ dir: 'docs/analysis' })
const initiative = 'panel-owner-view'
const read = () => service.read(TEMP, { initiative })
const loaded = read()
if (loaded?.ok !== true || loaded.record === undefined) {
  check('the copied record is readable', false, JSON.stringify(loaded).slice(0, 500))
  process.exit(1)
}
const base = loaded.record
const human = base.human
const ids = base.requirements.map((requirement) => requirement.id)
const r1 = ids.includes('R-1') ? 'R-1' : ids[0]
const r2 = ids.includes('R-2') ? 'R-2' : ids[1]
const textOf = (record, id) => String(record.requirements.find((requirement) => requirement.id === id)?.text ?? '')
const taskIds = (record, id) => (record.trace.find((row) => row.requirementId === id)?.tasks ?? []).map((task) => task.taskId)
const baseR1Text = textOf(base, r1)
const baseR2Text = textOf(base, r2)
const baseR2Tasks = taskIds(base, r2)
const baseR1Tasks = taskIds(base, r1)
const baseIds = [...ids].sort()

// MRG-AC-1: one requirement patch, the others and their task links survive.
const p1 = service.upsert(TEMP, {
  initiative, expectedRev: base.rev, human,
  patch: { requirements: [{ id: r1, text: textOf(base, r1) + ' — уточнение одного требования' }] },
})
const rec1 = read()?.record
const ids1 = (rec1?.requirements ?? []).map((requirement) => requirement.id).sort()
check('MRG-AC-1 one requirement patch preserves the others and their task links',
  p1?.ok === true && JSON.stringify(ids1) === JSON.stringify(baseIds) && textOf(rec1, r2) === baseR2Text && JSON.stringify(taskIds(rec1, r2)) === JSON.stringify(baseR2Tasks) && textOf(rec1, r1) !== baseR1Text,
  JSON.stringify({ upsert: p1?.ok, ids: ids1.length, baseIds: baseIds.length, r2TextSame: rec1 !== undefined && textOf(rec1, r2) === baseR2Text, r2TasksSame: rec1 !== undefined && JSON.stringify(taskIds(rec1, r2)) === JSON.stringify(baseR2Tasks), r1Changed: rec1 !== undefined && textOf(rec1, r1) !== baseR1Text }))

// MRG-AC-2: one trace row patch, the other rows and the tasks of the patched row survive.
const p2 = rec1 === undefined ? { ok: false } : service.upsert(TEMP, {
  initiative, expectedRev: rec1.rev, human,
  patch: { trace: [{ requirementId: r1, status: 'in_progress' }] },
})
const rec2 = read()?.record
const row2 = rec2?.trace.find((row) => row.requirementId === r2)
const row1 = rec2?.trace.find((row) => row.requirementId === r1)
check('MRG-AC-2 one trace row patch preserves the other rows and the task links',
  p2?.ok === true && rec2 !== undefined && rec2.trace.length === base.trace.length && row2 !== undefined && JSON.stringify((row2.tasks ?? []).map((task) => task.taskId)) === JSON.stringify(baseR2Tasks) && row1 !== undefined && row1.status === 'in_progress' && JSON.stringify((row1.tasks ?? []).map((task) => task.taskId)) === JSON.stringify(baseR1Tasks),
  JSON.stringify({ upsert: p2?.ok, traceRows: rec2?.trace.length, baseRows: base.trace.length, r2TasksSame: row2 !== undefined && JSON.stringify((row2.tasks ?? []).map((task) => task.taskId)) === JSON.stringify(baseR2Tasks), r1Status: row1?.status, r1TasksSame: row1 !== undefined && JSON.stringify((row1.tasks ?? []).map((task) => task.taskId)) === JSON.stringify(baseR1Tasks) }))

// MRG-AC-3: a patch that names one requirement does not delete the unnamed one; a status patch
// keeps it in the record (only the status changes).
const p3 = rec2 === undefined ? { ok: false } : service.upsert(TEMP, {
  initiative, expectedRev: rec2.rev, human,
  patch: { requirements: [{ id: r2, status: 'withdrawn', reason: 'владелец снял требование с активного набора' }] },
})
const rec3 = read()?.record
const ids3 = (rec3?.requirements ?? []).map((requirement) => requirement.id).sort()
const r2Status = rec3?.requirements.find((requirement) => requirement.id === r2)?.status
check('MRG-AC-3 an unnamed requirement is not silently deleted; it leaves only by status',
  p3?.ok === true && JSON.stringify(ids3) === JSON.stringify(baseIds) && r2Status === 'withdrawn' && JSON.stringify(taskIds(rec3, r2)) === JSON.stringify(baseR2Tasks),
  JSON.stringify({ upsert: p3?.ok, ids: ids3.length, baseIds: baseIds.length, r2Status, r2TasksSame: rec3 !== undefined && JSON.stringify(taskIds(rec3, r2)) === JSON.stringify(baseR2Tasks) }))

const failed = results.filter((entry) => entry.pass !== true)
const summary = {
  metrics: { checks: results.length, pass: results.length - failed.length, fail: failed.length },
  coveredCriterionIds: ['MRG-AC-1', 'MRG-AC-2', 'MRG-AC-3'],
  results: results.map(({ name, pass, detail }) => ({ name, pass, detail })),
}
if (process.env.CASE_SUMMARY !== undefined && process.env.CASE_SUMMARY !== '') {
  mkdirSync(join(process.env.CASE_SUMMARY, '..'), { recursive: true })
  const { writeFileSync } = await import('node:fs')
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
}
console.log(JSON.stringify({ failed: failed.map((entry) => entry.name), results }, null, 2))
process.exit(failed.length === 0 ? 0 : 1)
