/*
PROOF: session timestamps in migrated tasks
Behavior: the board mirror keeps the child session creation time on its TASK row.
Fails when: the session loses the original timestamp or label.
Production path: scripts/ledger/taskboard/mirror.mjs and scripts/ledger/project-state/lib/core.mjs.
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createStateService, sessionList } from '../../../scripts/ledger/project-state/lib/core.mjs'
import { mirrorTask } from '../../../scripts/ledger/taskboard/mirror.mjs'

test('the state core keeps the session creation time from the board child to the TASK', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'taskboard-marks-core-'))
  const sessionCreatedAt = '2026-12-10T10:00:00.000Z'
  const core = createStateService({ cwd })
  const mirrored = await mirrorTask(core, {
    cwd,
    task: {
      id: 'task-marks-1',
      title: 'Both marks',
      status: 'active',
      reqId: 'REQ-1',
      childSessionIds: ['S1'],
      children: [{ sessionId: 'S1', label: 'BACKEND', role: 'BACKEND', status: 'active', startedAt: '2026-12-10T12:12:00.000Z', sessionStartedAt: sessionCreatedAt }],
    },
  })
  assert.equal(mirrored.ok, true, JSON.stringify(mirrored))
  const stored = await core.get(mirrored.taskId)
  assert.equal(stored.frontmatter.sessions[0].createdAt, sessionCreatedAt, 'the TASK lost the session creation')
  assert.equal(stored.frontmatter.sessions[0].label, 'BACKEND', 'an existing session reader lost its field')
  // The runtime header carries epoch ms; the core records the same fact as the ISO string.
  assert.equal(sessionList([{ sessionId: 'S2', createdAt: Date.parse(sessionCreatedAt) }])[0].createdAt, sessionCreatedAt)
})
