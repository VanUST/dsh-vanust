/*
PROOF: a role's tools are derived from its work, and a keyed tool without its key is omitted visibly
Behavior: ROLE_WORK is the one source; deriveRoleTools maps work kinds to tools; a tool with a key
  requirement is mounted only when the key is present and is otherwise listed in omitted with the
  key; validateRoleTools returns tool_key_required findings for every such role/tool.
Fails when: a role's tool list is hand-written per tool, a keyed tool mounts without its key, or the
  validator stays silent about a declared tool whose key is missing.
Production path: plugins/orchestrator/role-tools.mjs (ROLE_WORK, WORK_TOOLS, TOOL_KEYS,
  deriveRoleTools, validateRoleTools).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ROLE_WORK, WORK_TOOLS, deriveRoleTools, validateRoleTools } from '../../plugins/orchestrator/role-tools.mjs'

test('the tool set follows the role work, not a per-tool list', () => {
  // The area owner closes its own row: without close, BACKEND had to ask the root to close a
  // task it had implemented and resolved, which is the bypass TASK-130/TASK-085 closed.
  assert.deepEqual(ROLE_WORK.backend, ['read', 'write', 'run', 'close'])
  const backend = deriveRoleTools('backend', {})
  assert.deepEqual(backend.tools, [...new Set(['read', 'grep', 'glob', 'outline', 'bash', 'edit', 'write', 'task_close'])].sort())
  assert.equal(backend.mounted.includes('web_search'), false, 'backend work does not declare web')
  assert.equal(backend.role, 'backend')
  const research = deriveRoleTools('research', { DSH_WEB_KEY: 'k' })
  assert.deepEqual(research.work, ['read', 'web'])
  assert.ok(research.mounted.includes('web_search'))
  assert.ok(Object.keys(WORK_TOOLS).length > 0)
})

test('a keyed tool without its key is omitted and the roster validation names it', () => {
  const research = deriveRoleTools('research', {})
  assert.ok(research.omitted.some((entry) => entry.tool === 'web_search' && entry.key === 'DSH_WEB_KEY'), JSON.stringify(research))
  assert.equal(research.mounted.includes('web_search'), false)
  const findings = validateRoleTools(['research', 'backend'], {})
  assert.ok(findings.some((entry) => entry.role === 'research' && entry.tool === 'web_search' && entry.code === 'tool_key_required'), JSON.stringify(findings))
  assert.equal(findings.some((entry) => entry.role === 'backend'), false, 'backend needs no key')
  const withKey = validateRoleTools(['research'], { DSH_WEB_KEY: 'k' })
  assert.deepEqual(withKey, [])
})

test('the board and case tools are keyed too, so a role without the service does not mount them', () => {
  const orchestrator = deriveRoleTools('orchestrator', {})
  assert.ok(orchestrator.omitted.some((entry) => entry.tool === 'task_create' && entry.key === 'taskboard'))
  const tester = deriveRoleTools('tester', {})
  assert.ok(tester.omitted.some((entry) => entry.tool === 'case_run' && entry.key === 'test-cases'))
  const mounted = deriveRoleTools('orchestrator', { taskboard: 'yes' })
  assert.ok(mounted.mounted.includes('task_create'))
})

test('the composition check names a role whose allow list lost a tool its work derives', async () => {
  const { checkPresetTools } = await import('../../plugins/orchestrator/role-tools.mjs')
  const findings = checkPresetTools({ backend: { allow: [{ name: 'read' }] } })
  assert.ok(findings.some((entry) => entry.role === 'backend' && entry.code === 'role_tool_missing'), JSON.stringify(findings))
  assert.equal(findings.some((entry) => entry.tool === 'read'), false)
})
