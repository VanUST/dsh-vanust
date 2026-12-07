/*
PROOF: the requirements filter row carries the owner's five filters, and build drift has a section
Behavior: client.js renders the Requirements screen, so the filter row (ps-reqbar) must offer
  search, status, weight, "Only debt" and order, and the requirements list must pass the chosen
  status and weight into filterRequirementRows; the left column must render a Build drift section
  with status, count, changes, running and installed, where missing data reads "not measured" and
  the count is null, never 0.
Fails when: the status or weight filter disappears from the filter row, the list ignores the
  chosen status/weight, the drift section is replaced by a bare line, or an unknown count prints 0.
Production path: plugins/project-state-panel/client.js (RequirementsMode, DriftSection).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const SOURCE = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'client.js'), 'utf8')
const requirements = SOURCE.slice(SOURCE.indexOf('function RequirementsMode'), SOURCE.indexOf('/* ---------- the requirement card ---------- */'))

test('the requirements filter row has search, status, weight, only debt and order', () => {
  assert.match(requirements, /className: 'ps-reqbar'/, 'the filters moved out of the pre-B3 row')
  for (const label of ['Поиск', 'Статус', 'Вес', 'Только долг', 'Порядок']) {
    assert.match(requirements, new RegExp("'" + label + "'"), 'the ' + label + ' filter is missing')
  }
  assert.match(requirements, /REQUIREMENT_STATUS_FILTERS/, 'the status filter has no choices')
  assert.match(requirements, /REQUIREMENT_TIER_FILTERS/, 'the weight filter has no choices')
  assert.match(requirements, /filterRequirementRows\(rows, \{ q: query, status, tier, debt: debtOnly, sort \}\)/, 'the list does not apply the chosen status and weight')
  assert.equal(/REQUIREMENT_VIEWS/.test(SOURCE), false, 'the old view buttons came back')
})

test('build drift is a section with status, count, changes, running and installed', () => {
  assert.match(SOURCE, /function DriftSection\(\{ drift \}\)/, 'the drift section is gone')
  const drift = SOURCE.slice(SOURCE.indexOf('function DriftSection'), SOURCE.indexOf('function buildLineOf'))
  for (const part of ["'Status'", "'Changes'", "'Running'", "'Installed'", 'Build drift']) {
    assert.match(drift, new RegExp(part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), 'the drift section lost ' + part)
  }
  assert.match(drift, /count === null \? 'null'/, 'an unknown count is shown as null')
  assert.match(SOURCE, /h\(DriftSection, \{ drift: index\.drift \?\? null \}\)/, 'the left column does not render the drift section')
})
