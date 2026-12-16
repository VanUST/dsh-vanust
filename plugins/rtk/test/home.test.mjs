/*
PROOF: the rtk debug log home follows DSH_HOME, canonical ~/.dsh and the legacy profile fallback
Behavior: resolveDebugHome returns DSH_HOME when set, otherwise ~/.dsh, and the legacy
  ~/.npm/dsh only when ~/.dsh has no profiles directory and the legacy home does.
Fails when: DSH_HOME is ignored, the canonical home loses to the legacy home with profiles,
  or the legacy alias stops working.
Production path: plugins/rtk/rtk.mjs (resolveDebugHome used by the trace writer).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resolveDebugHome } from '../rtk.mjs'

test('resolveDebugHome prefers DSH_HOME, then canonical ~/.dsh, with the legacy fallback', () => {
  const home = '/home/me'
  assert.equal(resolveDebugHome({ DSH_HOME: '/explicit' }, home, () => false), '/explicit')
  assert.equal(resolveDebugHome({}, home, () => false), '/home/me/.dsh')
  const profiles = new Set(['/home/me/.npm/dsh/profiles'])
  assert.equal(resolveDebugHome({}, home, (path) => profiles.has(path)), '/home/me/.npm/dsh')
  profiles.add('/home/me/.dsh/profiles')
  assert.equal(resolveDebugHome({}, home, (path) => profiles.has(path)), '/home/me/.dsh')
})
