/** Does a tool name match a pattern? `prefix*` is a family, anything else is exact. */
export function matches(name, pattern) {
  if (typeof name !== 'string' || typeof pattern !== 'string') return false
  if (pattern.endsWith('*')) return name.startsWith(pattern.slice(0, -1))
  return name === pattern
}

/**
 * Normalize the raw row config.
 *
 * @param raw - the `config` block of the loader row.
 * @returns { families, projectMarkers, disabled }
 */
export function normalizeConfig(raw = {}) {
  const clean = (list) => (Array.isArray(list) ? list.filter((p) => typeof p === 'string' && p.trim() !== '') : [])
  const families = {}
  const source = raw?.families !== null && typeof raw?.families === 'object' ? raw.families : {}
  for (const [preset, entry] of Object.entries(source)) {
    if (entry === null || typeof entry !== 'object') continue
    const allow = clean(entry.allow)
    families[preset] = {
      deny: clean(entry.deny),
      projectDeny: clean(entry.projectDeny),
      ...(allow.length ? { allow } : {}),
    }
  }
  const projectMarkers = {}
  const markers = raw?.projectMarkers !== null && typeof raw?.projectMarkers === 'object' ? raw.projectMarkers : {}
  for (const [pattern, marker] of Object.entries(markers)) {
    if (typeof marker === 'string' && marker.trim() !== '') projectMarkers[pattern] = marker.trim()
  }
  return { families, projectMarkers, disabled: raw?.disabled === true }
}

/**
 * Decide the effective deny list for one agent.
 *
 * @param config - output of `normalizeConfig`.
 * @param preset - `agent.session.header.agentPreset`, may be undefined (standard).
 * @param options.visible - every tool name the agent can currently see.
 * @param options.hostHas - predicate: does `cwd` contain the project marker?
 * @returns { allow, deny, patterns, matched, removed, keptProjectDeny, unmatched } — `deny`
 *   holds exact names only. With an `allow` list the deny set is the complement: a name is
 *   removed when it matches no allow pattern (or is explicitly denied). `matched` names the
 *   configured deny patterns that hit; `removed` names what the consumer may quote — the
 *   matched patterns plus every removed family or exact name the allow list excluded.
 */
export function decide(config, preset, { visible = [], hostHas = () => false } = {}) {
  const empty = { allow: [], deny: [], patterns: [], matched: [], removed: [], keptProjectDeny: [], unmatched: [] }
  if (config.disabled) return empty
  const entry = preset === undefined || preset === null ? undefined : config.families[preset]
  if (entry === undefined) return empty

  const explicitlyDenied = new Set()
  const keptProjectDeny = []
  const matched = []
  const unmatched = []
  const add = (pattern) => {
    const hits = visible.filter((name) => matches(name, pattern))
    if (hits.length === 0) unmatched.push(pattern)
    else matched.push(pattern)
    for (const name of hits) explicitlyDenied.add(name)
  }
  for (const pattern of entry.deny ?? []) add(pattern)
  for (const pattern of entry.projectDeny ?? []) {
    // Kept only where the bridge has a project to drive.
    const marker = config.projectMarkers[pattern]
    if (marker !== undefined && hostHas(marker)) {
      keptProjectDeny.push(pattern)
      continue
    }
    add(pattern)
  }

  const allow = Array.isArray(entry.allow) ? entry.allow : []
  // The allow list is a complement filter: everything the list does not name is removed,
  // unless the explicit deny/projectDeny already removed it (then it is still removed).
  const outsideAllow = allow.length === 0 ? [] : visible.filter((name) => !allow.some((pattern) => matches(name, pattern)))
  const deny = visible.filter((name) => explicitlyDenied.has(name) || outsideAllow.includes(name))
  const removed = describeRemoved({ visible, deny, allow, matched })
  return { allow, deny, patterns: [...(entry.deny ?? []), ...(entry.projectDeny ?? [])], matched, removed, keptProjectDeny, unmatched }
}

/** Prefix a family label ends with, so `mcp__godot__scene_open` and `hindsight_read_page` group. */
export function familyOf(name) {
  if (name.startsWith('mcp__')) {
    const parts = name.split('__')
    return parts.length >= 3 ? `${parts[0]}__${parts[1]}__` : name
  }
  const match = /^([a-z0-9]+)_/.exec(name)
  return match === null ? name : `${match[1]}_`
}

/**
 * What a consumer may quote as removed.
 *
 * With an allow list the claim is about the COMPLEMENT, which is far larger than the deny
 * patterns: a whole family that the list never mentions is quoted as `family*`; a family the
 * list keeps only in part is quoted by exact name, because `task_*` would be false while
 * `task_get` is still there.
 */
export function describeRemoved({ visible, deny, allow, matched }) {
  if (allow.length === 0) return [...new Set(matched)]
  const out = new Set(matched)
  const groups = new Map()
  for (const name of deny) {
    if (matched.some((pattern) => matches(name, pattern))) continue
    const prefix = familyOf(name)
    if (!groups.has(prefix)) groups.set(prefix, [])
    groups.get(prefix).push(name)
  }
  for (const [prefix, names] of groups) {
    const visibleInFamily = visible.filter((name) => familyOf(name) === prefix)
    if (visibleInFamily.length > 1 && names.length === visibleInFamily.length) out.add(`${prefix}*`)
    else for (const name of names) out.add(name)
  }
  return [...out]
}

/**
 * The names `tools.restrict()` can mask for this agent.
 *
 * `restrict()` masks GLOBAL registrations only; a preset-scoped tool (`bash`, `analysis_*`,
 * `delegate_task`) stays visible and naming it in a filter throws. The registry does not expose
 * its restrictable set, but the error does, so one deliberate probe per agent reads it. The
 * probe names a tool that cannot exist, so it installs nothing.
 */
export function restrictableNames(agent) {
  try {
    agent.ctx.tools.restrict({ deny: ['__tool_families_probe__'] })
  } catch (error) {
    const line = /known global tools: (.*)$/.exec(String(error?.message ?? ''))?.[1]
    if (line === undefined) return undefined
    const names = line.split(', ').map((name) => name.trim()).filter((name) => name !== '')
    return new Set(names)
  }
  return undefined
}

/** Schema bytes of the denied tools — the number that makes the saving reviewable. */
export function removedBytes(schemas = [], deny = []) {
  return schemas
    .filter((schema) => deny.includes(schema?.name))
    .reduce((total, schema) => total + JSON.stringify(schema).length, 0)
}
