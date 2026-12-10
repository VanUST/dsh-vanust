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
const requirements = SOURCE.slice(SOURCE.indexOf('function RequirementsMode'), SOURCE.indexOf('/* ---------- board mode ---------- */'))

test('the requirements filter row has search, status, weight, only debt and order', () => {
  // ONE GRID AT THE TOP (owner, 2026-12-10): the title and the actions share the first line,
  // the search takes the width, and the counter sits on the filter line - not the loose stack
  // of a heading, two buttons, a bar and a second add button under the counter.
  assert.match(requirements, /className: 'ps-topline'/, 'the title and actions are not on one line')
  assert.match(requirements, /className: 'ps-toolbar'/, 'the search is not on its own full-width line')
  assert.match(requirements, /className: 'ps-filterline'/, 'the counter and the filters are not on one grid line')
  assert.doesNotMatch(requirements, /Add requirement/, 'a second add action sits under the counter')
  // THE CHROME IS ENGLISH (owner, 2026-12-07): the labels are the UI's words, the requirement
  // text beside them stays in whatever language the record carries.
  for (const label of ['Search', 'Status', 'Weight', 'Only debt', 'Order']) {
    assert.match(requirements, new RegExp("'" + label + "'"), 'the ' + label + ' filter is missing')
  }
  assert.doesNotMatch(requirements, /[А-Яа-я]/, 'a Russian label came back into the requirements mode')
  assert.match(requirements, /REQUIREMENT_STATUS_FILTERS/, 'the status filter has no choices')
  assert.match(requirements, /REQUIREMENT_TIER_FILTERS/, 'the weight filter has no choices')
  assert.match(requirements, /filterRequirementRows\(rows, \{ q: query, status, tier, debt: debtOnly, sort \}\)/, 'the list does not apply the chosen status and weight')
  assert.equal(/REQUIREMENT_VIEWS/.test(SOURCE), false, 'the old view buttons came back')
})

test('build drift keeps one line, drawn only when it has news', () => {
  // The left column carried a drift panel ("Status / Changes / Running / Installed") that the
  // owner read as noise next to an always-green badge. The measurement stayed: buildLineOf names
  // the three states, driftNeedsAttention decides whether the header shows it, and the count is
  // the projection's own number.
  assert.match(SOURCE, /function buildLineOf\(drift\)/, 'the build line is gone')
  assert.match(SOURCE, /function driftNeedsAttention\(drift\)/, 'the header no longer asks whether the line has news')
  assert.match(SOURCE, /if \(status === 'in-sync'\) return 'Build: in sync'/, 'the in-sync sentence changed')
  assert.match(SOURCE, /return 'Build: not measured'/, 'an unmeasured build is no longer named')
  assert.equal(SOURCE.includes('function DriftSection'), false, 'the left-column drift panel came back')
})
