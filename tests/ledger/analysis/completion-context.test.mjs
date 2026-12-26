/*
PROOF: the analysis completion seam passes the service answer through and fails closed with its reason
Behavior: completionContextFor(config) returns the context a working completionContext seam
  supplies; when the seam is absent, returns nothing, throws, or omits registry/plan, it returns
  the fail-closed context with a problem naming what is missing.
Fails when: a working service answer is replaced, or the fallback hides the missing ccProjectState
  service or completionContext behind a generic message.
Production path: scripts/ledger/analysis/lib/analysis-completion-context.mjs (completionContextFor).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { completionContextFor } from '../../../scripts/ledger/analysis/lib/analysis-completion-context.mjs'

test('a working completionContext seam is returned unchanged', () => {
  const served = {
    registry: { path: 'docs/INDEX.md', fingerprint: 'a'.repeat(64), stale: [], problems: [], current: true },
    plan: { fingerprint: 'b'.repeat(64), files: ['PLAN.md'] },
  }
  let seen = null
  const now = new Date('2026-12-16T00:00:00.000Z')
  const config = { completionContext: (cwd, at) => { seen = { cwd, at }; return served } }
  assert.equal(completionContextFor(config, '/tmp/ws', now), served)
  assert.deepEqual(seen, { cwd: '/tmp/ws', at: now })
})

test('a missing service or completionContext fails closed and names the missing piece', () => {
  const noSeam = completionContextFor({}, '/tmp/ws')
  assert.equal(noSeam.registry.current, false)
  assert.equal(noSeam.registry.fingerprint, 'unknown')
  assert.equal(noSeam.plan.fingerprint, 'unknown')
  assert.match(noSeam.registry.problems.join(' '), /completionContext/)

  const noService = completionContextFor({ completionContext: () => undefined }, '/tmp/ws')
  assert.equal(noService.registry.current, false)
  assert.match(noService.registry.problems.join(' '), /ccProjectState/)

  const noFields = completionContextFor({ completionContext: () => ({ registry: { current: true } }) }, '/tmp/ws')
  assert.equal(noFields.registry.current, false)
  assert.match(noFields.registry.problems.join(' '), /plan/)

  const broken = completionContextFor({ completionContext: () => { throw new Error('boom') } }, '/tmp/ws')
  assert.equal(broken.registry.current, false)
  assert.match(broken.registry.problems.join(' '), /boom/)
})
