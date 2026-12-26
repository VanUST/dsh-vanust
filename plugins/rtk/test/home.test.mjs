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
import { join } from 'node:path'
import { resolveDebugHome } from '../rtk.mjs'

test('resolveDebugHome prefers DSH_HOME, then canonical ~/.dsh, with the legacy fallback', () => {
  const home = join('home', 'me')
  const canonical = join(home, '.dsh')
  const legacy = join(home, '.npm', 'dsh')
  assert.equal(resolveDebugHome({ DSH_HOME: '/explicit' }, home, () => false), '/explicit')
  assert.equal(resolveDebugHome({}, home, () => false), canonical)
  const profiles = new Set([join(legacy, 'profiles')])
  assert.equal(resolveDebugHome({}, home, (path) => profiles.has(path)), legacy)
  profiles.add(join(canonical, 'profiles'))
  assert.equal(resolveDebugHome({}, home, (path) => profiles.has(path)), canonical)
})
