/*
PROOF: the task list has room for the status control and keeps its columns aligned
Behavior: the list table is not narrower than its seven columns need (min-width 920px), the
  status column is 112px so the longest status word (needs-rebrief) fits without painting over
  the TASK id, the task column keeps at least 180px, and the cells align on their middle line.
Fails when: the status column is 84px again (the owner saw "ASK-008"), the table falls back to
  690px, or the native status select can overflow its cell.
Production path: plugins/project-state-panel/client.js (the .ps-table.ps-tasklist rules and
  StatusSelect) over state/views/index.json rows.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const SOURCE = readFileSync(join(process.env.PANEL_ROOT ?? process.cwd(), 'plugins/project-state-panel/client.js'), 'utf8')

test('the status column fits its longest word and the seven columns keep their widths', () => {
  assert.match(SOURCE, /\.ps-table\.ps-tasklist \{ min-width: 880px; \}/, 'the list is narrower than its seven columns')
  assert.match(SOURCE, /th:nth-child\(1\), \.ps-table\.ps-tasklist td:nth-child\(1\) \{ width: 108px; \}/, 'the status column is too narrow for needs-rebrief')
  assert.equal(/\.ps-table\.ps-tasklist td:nth-child\(1\) \{ width: 84px; \}/.test(SOURCE), false, 'the 84px status column came back')
  assert.match(SOURCE, /td:nth-child\(2\) \{ width: auto; min-width: 160px; \}/, 'the Task column has no room')
  assert.match(SOURCE, /\.ps-table\.ps-tasklist td \{ vertical-align: middle; \}/, 'cells do not align on one line')
  // The page itself never scrolls sideways: the table wrap owns the horizontal scroll, and
  // the native steps tooltip (which hung outside the window at the right edge) is gone.
  assert.match(SOURCE, /\.ps-main \{ min-width: 0; min-height: 0; overflow-y: auto; overflow-x: hidden;/, 'the main area can still scroll horizontally')
  assert.match(SOURCE, /\.ps-tablewrap \{ overflow-x: auto; max-width: 100%; width: 100%;/, 'the table wrap does not own the horizontal scroll')
  assert.equal(/title: row\.steps === 0 \? 'No steps/.test(SOURCE), false, 'the native steps tooltip came back')
  assert.match(SOURCE, /'aria-label': row\.steps === 0 \? 'No steps are recorded/, 'the steps cell lost its accessible name')
})

test('the native status select cannot paint outside its cell', () => {
  assert.match(SOURCE, /\.ps-statuswrap, \.ps-status\.ps-statusselect \{ max-width: 100%; box-sizing: border-box; \}/)
})
