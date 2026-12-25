/* R-BUG-1: one registry parser; backticked path registered for proof-guard and projection; owner-only docs and analysis writes refused with analysis_upsert. */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseRegistry, docsProjection } from '../../../plugins/project-state/lib/docs-registry.mjs'
import { documentationRefusal, registeredDocuments } from '../../../plugins/proof-guard/lib/policy.mjs'
let failed = null; let step = 'start'; const dir = mkdtempSync(join(tmpdir(), 'h26-rbug1-'))
try {
  step = 'registry-one-parser'
  mkdirSync(join(dir, 'docs'), { recursive: true })
  writeFileSync(join(dir, 'docs', 'GUIDE.md'), '# Guide\n')
  const index = '# Registry\n\n| Путь | Тип | Владелец | Назначение | Срок | Дата проверки | Ссылки |\n| --- | --- | --- | --- | --- | --- | --- |\n| `docs/GUIDE.md` | справочник | docs | guide | none | 2026-12-23 | none |\n'
  writeFileSync(join(dir, 'docs', 'INDEX.md'), index)
  const parsed = parseRegistry(index)
  assert.equal(parsed.rows[0]?.path, 'docs/GUIDE.md', 'parseRegistry strips backticks from the path')
  assert.ok(registeredDocuments(dir).has('docs/GUIDE.md'), 'proof-guard sees the backticked path as registered')
  const projection = docsProjection(dir, '2026-12-23T00:00:00.000Z')
  assert.ok((projection.docs ?? projection.rows ?? []).some((row) => row.path === 'docs/GUIDE.md'), 'docs projection uses the same path')

  step = 'owner-and-analysis-write'
  assert.equal(documentationRefusal(dir, 'docs/GUIDE.md', 'docs'), null, 'docs preset writes its registered document')
  assert.match(documentationRefusal(dir, 'docs/GUIDE.md', 'backend') ?? '', /DOCS_OWNER/, 'another preset is refused for a registered document')
  const analysis = documentationRefusal(dir, 'docs/analysis/harness.json', 'backend') ?? ''
  assert.match(analysis, /ANALYSIS_OWNER/, 'analysis record write is refused as analysis owner')
  assert.match(analysis, /analysis_upsert/, 'refusal names analysis_upsert')
  console.log(JSON.stringify({ ok: true, check: 'h26-rbug1', path: 'docs/GUIDE.md', owner: 'docs', analysisRefusal: 'analysis_upsert' }))
  if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1 }, coveredCriterionIds: ['AC-1', 'AC-2'] }))
} catch (e) { failed = e; console.error(JSON.stringify({ ok: false, check: 'h26-rbug1', failedAt: step, message: e instanceof Error ? e.message.slice(0, 800) : String(e) })) } finally { rmSync(dir, { recursive: true, force: true }) }
if (failed !== null) process.exit(1)
