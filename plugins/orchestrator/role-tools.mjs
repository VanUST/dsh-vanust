/**
 * ROLE TOOLS ARE DERIVED FROM THE ROLE'S WORK (REQ-011 / E1).
 *
 * One work description per role, one set of tools per kind of work: the roster does not carry a
 * hand-written tool list per role. A tool that needs an access key (or the config key the mount
 * schema requires) is mounted only when that key is present; otherwise it is omitted and named
 * with its reason, so the roster shows the absence instead of the tool silently vanishing.
 */
export const WORK_TOOLS = Object.freeze({
  read: ['read', 'grep', 'glob', 'outline'],
  write: ['bash', 'edit', 'write'],
  run: ['bash'],
  cases: ['case_record', 'case_run'],
  board: ['task_create', 'task_update', 'task_close'],
  // The area owner closes a row whose shell record it resolved; that is the one board write a
  // specialist needs, without granting create/update over the whole ledger.
  close: ['task_close'],
  web: ['web_fetch', 'web_search'],
  delegate: ['delegate_task'],
  design: [],
})

/** The work each role/preset does. This is the ONE source of its tool set. */
export const ROLE_WORK = Object.freeze({
  backend: ['read', 'write', 'run', 'close'],
  tester: ['read', 'run', 'cases'],
  reviewer: ['read'],
  critic: ['read', 'run'],
  docs: ['read', 'write'],
  devops: ['read', 'write', 'run'],
  architect: ['read', 'design', 'delegate'],
  gatherer: ['read'],
  research: ['read', 'web'],
  ux: ['read', 'write', 'design'],
  presenter: ['read', 'write'],
  orchestrator: ['read', 'write', 'run', 'board', 'delegate'],
})

/** Role-specific exceptions to the work mapping, named rather than hidden. */
export const ROLE_OMIT = Object.freeze({ docs: ['bash'], orchestrator: ['bash'] })

/** Tools that cannot mount without a key: tool id -> the key name the mount needs. */
export const TOOL_KEYS = Object.freeze({
  web_fetch: 'DSH_WEB_KEY',
  web_search: 'DSH_WEB_KEY',
  task_create: 'taskboard',
  case_run: 'test-cases',
})

/**
 * Derive the tools of one role.
 * @returns {{role, work, tools, mounted, omitted: {tool, key}[]}}
 */
export function deriveRoleTools(role, keys = {}) {
  const id = String(role ?? '').toLowerCase()
  const work = ROLE_WORK[id] ?? ROLE_WORK.backend
  const omit = ROLE_OMIT[id] ?? []
  const declared = [...new Set(work.flatMap((kind) => WORK_TOOLS[kind] ?? []))].filter((tool) => !omit.includes(tool)).sort()
  const omitted = []
  const mounted = []
  for (const tool of declared) {
    const key = TOOL_KEYS[tool]
    if (key === undefined) { mounted.push(tool); continue }
    const value = keys?.[key]
    if (value === undefined || value === null || String(value).trim() === '') omitted.push({ tool, key })
    else mounted.push(tool)
  }
  return { role: id, work: [...work], tools: declared, mounted, omitted }
}

/**
 * The observable refusal: a role whose work declares a keyed tool but whose key is absent.
 * Returns one finding per (role, tool); an empty array is a healthy roster.
 */
/**
 * The profile's allow lists must grant every tool the role's work derives (ARCH-TOOLS-1). This
 * is the divergence gate: adding a work kind in ROLE_WORK without its tool in
 * families.<preset>.allow fails here instead of silently changing the roster.
 */
export function checkPresetTools(families) {
  const findings = []
  for (const preset of Object.keys(families ?? {})) {
    const allow = (families[preset]?.allow ?? []).map((entry) => entry?.name ?? String(entry))
    const plan = deriveRoleTools(preset, {})
    for (const tool of plan.tools) {
      if (!allow.includes(tool)) findings.push({ role: plan.role, tool, code: 'role_tool_missing' })
    }
  }
  return findings
}

export function validateRoleTools(roster, keys = {}) {
  const findings = []
  const roles = Array.isArray(roster) ? roster : (roster !== null && typeof roster === 'object' ? Object.keys(roster) : [])
  for (const entry of roles) {
    const role = typeof entry === 'string' ? entry : entry?.role ?? entry?.preset
    const plan = deriveRoleTools(role, keys)
    for (const omission of plan.omitted) findings.push({ role: plan.role, tool: omission.tool, key: omission.key, code: 'tool_key_required' })
  }
  return findings
}

