// Acceptance driver: the documentation registry is green on the current tree and the same check
// still catches a dependency that really disappeared.
//
// Oracle: docs/analysis/harness-review.json R-5 / R5-AC-3 and HARNESS-REVIEW.md §5
// ("node scripts/check-documentation.mjs не сообщает прежнюю ошибку и по-прежнему замечает
// действительно пропавшую зависимость").
// Public surface: node scripts/check-documentation.mjs --registry-only, on the live tree and on a
// fixture root the script itself supports (--root), so the catch is measured, not asserted.
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { tempWorkspace, write } from './accept-harness.mjs'

const ROOT = join(import.meta.dirname, '..', '..', '..')
const results = []
const check = (name, pass, detail) => results.push({ name, pass: pass === true, detail })
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''
const run = (args, cwd = ROOT) => {
  const child = spawnSync(process.execPath, args, { cwd, encoding: 'utf8', timeout: 120000 })
  return { status: child.status, output: `${child.stdout ?? ''}\n${child.stderr ?? ''}`.trim() }
}

const live = run([join(ROOT, 'scripts/check-documentation.mjs'), '--registry-only'])
check('live-registry-check-is-green', live.status === 0 && /documentation ok/.test(live.output), live.output.slice(0, 700))

// The fixture root: a small registry with one document whose link is a second document. The check
// must pass while the dependency exists and fail when it is removed. The driver removes it.
const fixture = tempWorkspace('docs')
const registry = `# Реестр живых документов

| Путь | Тип | Владелец | Назначение | Срок | Дата проверки | Ссылки |
|---|---|---|---|---|---|---|
| docs/A.md | справочник | orchestrator | документ A | 2027-03-01 | 2026-12-06 | docs/B.md |
| docs/B.md | справочник | orchestrator | документ B | 2027-03-01 | 2026-12-06 | |
`
write(fixture, 'docs/INDEX.md', registry)
write(fixture, 'docs/A.md', '# A\n\nДата проверки: 2026-12-06\n')
write(fixture, 'docs/B.md', '# B\n\nДата проверки: 2026-12-06\n')
const before = run([join(ROOT, 'scripts/check-documentation.mjs'), '--registry-only', '--root', fixture])
check('fixture-registry-with-its-dependency-is-green', before.status === 0 && /documentation ok/.test(before.output), before.output.slice(0, 700))
rmSync(join(fixture, 'docs/B.md'), { force: true })
const after = run([join(ROOT, 'scripts/check-documentation.mjs'), '--registry-only', '--root', fixture])
check('missing-dependency-is-still-red', after.status === 1 && /document_link_broken/.test(after.output) && /docs\/B\.md/.test(after.output), after.output.slice(0, 800))

if (control !== '') check(`negative-control:${control}`, false, 'the driver was asked to break its own assertion')

const pass = results.filter((entry) => entry.pass).length
const summary = {
  metrics: { checks: results.length, pass, fail: results.length - pass },
  coveredCriterionIds: ['R5-AC-3'],
  results: results.map(({ name, pass: ok, detail }) => ({ name, pass: ok, detail })),
}
console.log(JSON.stringify({ root: ROOT, results, failed: results.filter((entry) => !entry.pass).map((entry) => entry.name) }, null, 2))
if (process.env.CASE_SUMMARY) {
  const { mkdirSync, writeFileSync } = await import('node:fs')
  const { dirname } = await import('node:path')
  mkdirSync(dirname(process.env.CASE_SUMMARY), { recursive: true })
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
}
process.exit(results.every((entry) => entry.pass) ? 0 : 1)
