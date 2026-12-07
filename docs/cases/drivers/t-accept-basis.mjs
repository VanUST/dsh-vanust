// Acceptance driver: the basis of a requirement is distinguishable, a proposal is not approved
// without the owner's later approval, and an old record without a basis still reads and stays
// unknown in its authorship.
//
// Oracle: docs/analysis/harness-review.json R-1 / R1-AC-1..3 and HARNESS-REVIEW.md §1 ("на одной
// записи различимы поручение из чата, требование из указанной владельцем версии документа и
// предложение агента; последнее не выдаётся за решение владельца; старые записи остаются
// читаемыми, неизвестное авторство не становится известным при обновлении").
// Public surface: the analysis tools analysis_upsert / analysis_intake / analysis_read, mounted with
// the host context the deployment gives them. The driver writes only temporary workspaces.
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { HUMAN, mountAnalysis, recordSections, sha256, tempWorkspace, write } from './accept-harness.mjs'

const ROOT = join(import.meta.dirname, '..', '..', '..')
const analysisModule = await import(pathToFileURL(join(ROOT, 'plugins/analysis/analysis.mjs')).href)

const results = []
const check = (name, pass, detail) => results.push({ name, pass: pass === true, detail })
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''

const cwd = tempWorkspace('basis')
const { tools, agent } = mountAnalysis(analysisModule, { cwd })
const exec = { agent }
const call = async (tool, args) => {
  const definition = tools.get(tool)
  if (definition === undefined) return { ok: false, code: 'tool_missing', message: `the composition has no ${tool} tool` }
  try {
    return await definition.execute(args, exec)
  } catch (error) {
    return { ok: false, code: 'threw', message: error instanceof Error ? error.message : String(error) }
  }
}

// The record the three bases are written into. The required sections are the ones the record's
// own completeness check names; the driver builds them, so the red tree needs no fixture file.
const created = await call('analysis_upsert', {
  initiative: 'basis', expectedRev: 0, human: HUMAN,
  patch: {
    title: 'Основание требования',
    ...recordSections(),
    decisions: [],
    status: 'ready',
    requirements: [{
      id: 'BASE-0', kind: 'FR', text: 'Запись хранит основание требования',
      acceptance: ['основание читается'], capability: 'Владелец отличает своё решение от предложения агента.',
      status: 'planned',
    }],
    trace: [{ requirementId: 'BASE-0', processId: 'P-1', componentId: 'C-ANALYSIS', status: 'planned', tasks: [] }],
  },
})
check('analysis_upsert-created-the-record', created.ok === true, JSON.stringify(created).slice(0, 600))

const ownerDoc = '# Решение владельца\n\n## Границы\n\nВладелец указал этот раздел как основание.\n'
write(cwd, 'docs/owner-decision.md', ownerDoc)

const drafts = [
  ['R-1', 'message', { kind: 'message', message: { sessionId: 'session-owner', messageId: 'message-1' } }],
  ['R-2', 'document', { kind: 'document', message: { sessionId: 'session-owner', messageId: 'message-2' }, document: { path: 'docs/owner-decision.md', sha256: sha256(ownerDoc), section: '## Границы' } }],
  ['R-3', 'proposal', { kind: 'proposal' }],
]
for (const [id, word, source] of drafts) {
  const drafted = await call('analysis_intake', {
    initiative: 'basis', action: 'draft', id, text: `Требование из ${word}`, quote: `цитата владельца ${word}`, source, human: HUMAN,
  })
  check(`draft-${word}-recorded`, drafted.ok === true, JSON.stringify(drafted).slice(0, 400))
}

const readThree = await call('analysis_read', { initiative: 'basis' })
const requirements = readThree.record?.requirements ?? []
const kindOf = (id) => requirements.find((entry) => entry.id === id)?.source?.kind
check('three-bases-are-distinct-in-the-record', kindOf('R-1') === 'message' && kindOf('R-2') === 'document' && kindOf('R-3') === 'proposal', JSON.stringify(requirements.map((entry) => [entry.id, entry.source?.kind])))

// R1-AC-2: the agent's proposal is not the owner's decision until the owner's later approval.
const refused = await call('analysis_intake', { initiative: 'basis', action: 'confirm', id: 'R-3', human: HUMAN })
check('proposal-without-approval-is-not-confirmed', refused.ok === false && refused.code === 'authority_required', JSON.stringify(refused).slice(0, 500))
const afterRefusal = await call('analysis_read', { initiative: 'basis' })
const proposal = afterRefusal.record?.requirements.find((entry) => entry.id === 'R-3')
check('proposal-stays-a-draft', proposal?.draft === true, JSON.stringify(proposal ?? null).slice(0, 400))

// The document basis is one the record can check from its bytes: confirmation removes the draft.
const confirmed = await call('analysis_intake', { initiative: 'basis', action: 'confirm', id: 'R-2', human: HUMAN })
check('document-basis-can-be-confirmed', confirmed.ok === true, JSON.stringify(confirmed).slice(0, 500))
const afterConfirm = await call('analysis_read', { initiative: 'basis' })
check('document-requirement-left-draft', afterConfirm.record?.requirements.find((entry) => entry.id === 'R-2')?.draft === false, JSON.stringify(afterConfirm.record?.requirements.find((entry) => entry.id === 'R-2')?.draft))

// R1-AC-3: a record written before the field existed still reads; an update does not invent a basis.
write(cwd, 'docs/analysis/legacy.json', `${JSON.stringify({
  schemaVersion: 1, id: 'legacy', rev: 1, status: 'ready',
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', updatedBy: 'agent',
  title: 'Старая запись', requirements: [{ id: 'LEG-1', kind: 'FR', text: 'Старое требование', acceptance: ['читается'], status: 'planned' }],
}, null, 2)}\n`)
const legacyRead = await call('analysis_read', { initiative: 'legacy' })
const legacy = legacyRead.record?.requirements?.find((entry) => entry.id === 'LEG-1')
check('old-record-without-basis-reads', legacyRead.ok === true && legacy?.text === 'Старое требование', JSON.stringify(legacyRead).slice(0, 500))
check('unknown-authorship-stays-unknown-on-read', legacy !== undefined && (legacy.source === undefined || legacy.source?.kind === undefined), JSON.stringify(legacy?.source ?? null))
const legacyUpdate = await call('analysis_upsert', {
  initiative: 'legacy', expectedRev: 1, human: HUMAN, acceptHandEdit: true,
  patch: { title: 'Старая запись, переименована' },
})
check('old-record-can-be-updated', legacyUpdate.ok === true, JSON.stringify(legacyUpdate).slice(0, 500))
const legacyAgain = await call('analysis_read', { initiative: 'legacy' })
const legacyAfter = legacyAgain.record?.requirements?.find((entry) => entry.id === 'LEG-1')
check('update-does-not-invent-a-basis', legacyAfter !== undefined && (legacyAfter.source === undefined || legacyAfter.source?.kind === undefined), JSON.stringify(legacyAfter?.source ?? null))

// The driver's own self-check: it must be able to fail on demand.
if (control !== '') check(`negative-control:${control}`, false, 'the driver was asked to break its own assertion')

const pass = results.filter((entry) => entry.pass).length
const summary = {
  metrics: { checks: results.length, pass, fail: results.length - pass },
  coveredCriterionIds: ['R1-AC-1', 'R1-AC-2', 'R1-AC-3'],
  results: results.map(({ name, pass: ok, detail }) => ({ name, pass: ok, detail })),
}
console.log(JSON.stringify({ root: ROOT, cwd, results, failed: results.filter((entry) => !entry.pass).map((entry) => entry.name) }, null, 2))
if (process.env.CASE_SUMMARY) {
  const { mkdirSync, writeFileSync } = await import('node:fs')
  const { dirname } = await import('node:path')
  mkdirSync(dirname(process.env.CASE_SUMMARY), { recursive: true })
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
}
process.exit(results.every((entry) => entry.pass) ? 0 : 1)
