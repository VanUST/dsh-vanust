/*
PROOF: the task list fits the width it is given and answers it with container queries
Behavior: the list is a five-column table with no minimum width (Status, Task, Role, Progress,
  Updated); the requirement chips live in the Task cell and collapse to two plus a counted "+N";
  the table wrap is a size container, so Progress drops below 700px of TABLE width and Updated
  below 520px; the role cell stacks role, preset and the model route.
Fails when: the 880px minimum width comes back (the panel scrolled sideways and cut the last
  columns), a fixed page width is assumed instead of the container's, the model chip disappears
  from the role cell, or a native tooltip paints outside the right edge.
Production path: plugins/project-state-panel/client.js (the .ps-table.ps-tasklist rules,
  TaskListTable and taskSessions) over state/views/index.json rows.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const SOURCE = readFileSync(join(process.env.PANEL_ROOT ?? process.cwd(), 'plugins/project-state-panel/client.js'), 'utf8')

test('the list has five fluid columns and no minimum width', () => {
  assert.match(SOURCE, /\.ps-table\.ps-tasklist \{ table-layout: fixed; width: 100%; \}/, 'the list lost its fluid layout')
  assert.equal(/\.ps-table\.ps-tasklist \{ min-width: \d+px; \}/.test(SOURCE), false, 'the list demands a minimum width again')
  assert.match(SOURCE, /\.ps-table\.ps-tasklist td:nth-child\(1\) \{ width: 104px; \}/, 'the status column is not 104px')
  assert.match(SOURCE, /\.ps-table\.ps-tasklist td:nth-child\(3\) \{ width: 148px; \}/, 'the role column has no room for a model route')
  assert.match(SOURCE, /\.ps-table\.ps-tasklist td \{ vertical-align: middle; \}/, 'cells do not align on one line')
})

test('the table answers the width the table gets, not the window', () => {
  assert.match(SOURCE, /\.ps-tablewrap \{ container-type: inline-size; \}/, 'the table wrap is not a size container')
  assert.match(SOURCE, /@container \(max-width: 700px\) \{\s*\.ps-table\.ps-tasklist \.ps-col-progress \{ display: none; \}/, 'Progress does not drop on a narrow table')
  assert.match(SOURCE, /@container \(max-width: 520px\) \{\s*\.ps-table\.ps-tasklist \.ps-col-updated \{ display: none;/, 'Updated does not drop on a narrow table')
  assert.match(SOURCE, /\.ps-main \{ min-width: 0; min-height: 0; overflow-y: auto; overflow-x: hidden;/, 'the main area can still scroll horizontally')
})

test('the role cell carries the model route and the native status select cannot paint outside its cell', () => {
  assert.match(SOURCE, /\.ps-model \{[^}]*font: 10\.5px\/1\.45 ui-monospace/, 'the model chip lost its code face')
  assert.match(SOURCE, /\.ps-statuswrap, \.ps-status\.ps-statusselect \{ max-width: 100%; box-sizing: border-box; \}/)
  assert.equal(/title: row\.steps === 0 \? 'No steps/.test(SOURCE), false, 'the native steps tooltip came back')
  // The progress cell is one line of measured parts; its accessible name is the same sentence.
  assert.match(SOURCE, /'aria-label': progressLabelOf\(row\)/, 'the progress cell lost its accessible name')
  assert.match(SOURCE, /function progressLabelOf\(row\) \{/, 'the progress label is no longer built from the same facts the cell draws')
})
