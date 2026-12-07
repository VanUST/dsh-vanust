/*
PROOF: the harness seam is the only place that knows the two activation shapes, both shapes go out
on one input, the form is chosen by name with an explicit refusal for an unknown one, and the
orchestrator carries no activation-form fields while the contract names the calls.
Behavior: REQ-296 AC-2 - one input yields both the nested request (spec.request.parent.id, the
  dsh 0.2.1 reader) and the flat spec (spec.parent.id, the dsh 0.2.2 reader); form 'request' and
  form 'flat' each carry one shape only, and an unknown form throws instead of falling back.
  AC-1 - plugins/orchestrator/orchestrator.mjs does not build the spec: it carries none of the
  shape markers (spec.request, maxDepth, outputSchema, ...request) and calls the seam instead.
  AC-3 - docs/HARNESS-CONTRACT.md names startActivation, the seam module as the owner and the check.
Fails when: one reader cannot see its parent on the default input; a named form carries both
  shapes (or the other shape); an unknown form silently returns a spec; the orchestrator contains
  the shape fields; or the contract stops naming the call and its owner.
Production path: plugins/orchestrator/harness-seam.mjs (ACTIVATION_FORMS, activationSpec) and
  docs/HARNESS-CONTRACT.md; the orchestrator is only a caller.
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SEAM = pathToFileURL(resolve(KIT, 'plugins', 'orchestrator', 'harness-seam.mjs')).href
/** A missing file reads as empty, so the named check fails instead of the whole driver. */
const readText = (path) => {
  try {
    return readFileSync(path, 'utf8')
  } catch {
    return ''
  }
}
const ORCHESTRATOR = readText(resolve(KIT, 'plugins', 'orchestrator', 'orchestrator.mjs'))
const CONTRACT = readText(resolve(KIT, 'docs', 'HARNESS-CONTRACT.md'))
const parent = { id: 'parent-session-1', session: { header: { cwd: 'C:/workspace' } } }
const delegation = { role: 'BACKEND', preset: 'backend', prompt: 'do the work', parent, cwd: 'C:/workspace' }

/** The seam is loaded dynamically so a tree without it fails on the named checks, not on import. */
let seam = null
try {
  seam = await import(SEAM)
} catch {
  seam = null
}

test('REQ-296-C02: both activation shapes on one input, and each form alone by name', () => {
  assert.notEqual(seam, null, 'harness-seam.mjs is absent: the shape is built somewhere else')
  const spec = seam.activationSpec(delegation)
  // The dsh 0.2.1 reader.
  assert.equal(spec.request?.parent?.id, parent.id, `the nested reader cannot see the parent: ${JSON.stringify(spec.request)}`)
  // The dsh 0.2.2 reader.
  assert.equal(spec.parent?.id, parent.id, `the flat reader cannot see the parent: ${JSON.stringify(spec.parent)}`)
  const requestOnly = seam.activationSpec({ ...delegation, form: 'request' })
  assert.equal(requestOnly.request?.parent?.id, parent.id)
  assert.equal(requestOnly.parent, undefined, 'form "request" also carried the flat shape')
  const flatOnly = seam.activationSpec({ ...delegation, form: 'flat' })
  assert.equal(flatOnly.parent?.id, parent.id)
  assert.equal(flatOnly.request, undefined, 'form "flat" also carried the nested shape')
})

test('REQ-296-C02: an unknown form is an explicit refusal, never a silent fallback', () => {
  assert.notEqual(seam, null, 'harness-seam.mjs is absent: the shape is built somewhere else')
  assert.deepEqual(seam.ACTIVATION_FORMS, ['both', 'request', 'flat'])
  assert.throws(() => seam.activationSpec({ ...delegation, form: 'everything' }), /unknown activation form/)
})

test('REQ-296-C01/C03: the orchestrator carries no shape fields and the contract names the calls', () => {
  for (const marker of ['spec.request', 'maxDepth', 'outputSchema', '...request']) {
    assert.equal(ORCHESTRATOR.includes(marker), false, `orchestrator.mjs builds the activation shape itself (${marker})`)
  }
  assert.match(ORCHESTRATOR, /activationSpec/, 'orchestrator.mjs does not call the seam')
  assert.match(CONTRACT, /startActivation/, 'the contract does not name the activation call')
  assert.match(CONTRACT, /harness-seam\.mjs/, 'the contract does not name the seam as the owner')
  assert.match(CONTRACT, /harness-seam\.test\.mjs/, 'the contract does not name the check')
})
