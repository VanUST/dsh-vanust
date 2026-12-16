/*
PROOF: the panel sends the preview revision with confirmation and refuses to confirm without it
Behavior: documentIntakeRequest returns the /analysis commit with expectedRev equal to the preview
  payload's rev and initiative; a preview without a stored integer rev yields null so the component
  refuses with a short message and sends no commit; decideRequirement refuses a missing revision
  without reaching the command transport and sends expectedRev when it is present.
Fails when: a commit or decision request omits expectedRev, a preview without rev still sends a
  commit, or the decision path invents a revision.
Production path: plugins/project-state-panel/src/intake.mjs (documentIntakeRequest, DocumentIntake)
  and plugins/project-state-panel/src/store/commands.mjs (decideRequirement).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'

const react = {
  createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children } }),
  Component: class { constructor(props) { this.props = props } }, Fragment: Symbol.for('react.fragment'),
  useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
  useEffect: () => {}, useCallback: (fn) => fn, useMemo: (fn) => fn(), useRef: () => ({ current: null }),
}
globalThis.require = (name) => (name === 'react' ? react : null)
const { documentIntakeRequest } = await import('../src/intake.mjs')
const { decideRequirement } = await import('../src/store/commands.mjs')

test('document-intake commit carries the preview revision and refuses a preview without one', () => {
  const preview = { action: 'preview', initiative: 'init-panel', rev: 7 }
  const commit = documentIntakeRequest({ action: 'commit', text: '# Plan', initiative: 'record-id', preview })
  assert.deepEqual(commit, { op: 'document-intake', action: 'commit', text: '# Plan', initiative: 'init-panel', expectedRev: 7 })
  const bare = documentIntakeRequest({ action: 'preview', text: '# Plan', initiative: 'init-panel' })
  assert.equal('expectedRev' in bare, false, 'a preview request sends no revision')
  assert.equal(documentIntakeRequest({ action: 'commit', text: '# Plan', initiative: 'init-panel', preview: { ...preview, rev: undefined } }), null)
  assert.equal(documentIntakeRequest({ action: 'commit', text: '# Plan', initiative: 'init-panel', preview: null }), null)
  const conflictPreview = { ...preview, rev: 8 }
  assert.equal(documentIntakeRequest({ action: 'commit', text: '# Plan', initiative: 'init-panel', preview: conflictPreview }).expectedRev, 8)
})

test('decision confirmation sends expectedRev and refuses a missing revision without sending', async () => {
  const calls = []
  const remote = { commands: { execute: async (sessionId, text) => { calls.push(text); return { ok: true, value: { result: { kind: 'success', text: JSON.stringify({ ok: true, rev: 5 }) } } } } } }
  const missing = await decideRequirement(remote, 's', { initiative: 'init', requirementId: 'R-1', status: 'deferred', reason: 'wait', expectedRev: undefined })
  assert.equal(missing.ok, false)
  assert.equal(missing.code, 'revision_required')
  assert.equal(calls.length, 0, 'no command was sent without a revision')
  const sent = await decideRequirement(remote, 's', { initiative: 'init', requirementId: 'R-1', status: 'deferred', reason: 'wait', expectedRev: 4 })
  assert.equal(sent.ok, true, JSON.stringify(sent))
  assert.equal(calls.length, 1)
  const op = JSON.parse(calls[0].slice('/analysis '.length))
  assert.equal(op.op, 'decision')
  assert.equal(op.expectedRev, 4)
  assert.equal(op.initiative, 'init')
})
