/**
 * PURPOSE
 *   The first seam of the requirement-to-proof chain: a module header names the requirement it
 *   serves (ACCEPTS) and the check that proves it (PROOF), and conformanceFor selects the
 *   rules a task's paths must meet. The two lines sit inside the module-level four-field block
 *   owned by plugins/outline/outline.mjs, never in a second comment block.
 *
 * INPUTS / OUTPUTS
 *   parseChainHeader(source) -> { accepts: string[], proof: string|null }
 *   hasChainHeader(source) -> whether both ACCEPTS and PROOF are declared
 *   conformanceFor(paths, rules) -> the rules whose paths cover any task path
 *   finalBytes(name, args, existing) -> the exact content the call leaves, or null when the
 *     patch cannot be applied to the text the guard can see (warn, do not refuse)
 *
 * KEYWORDS
 *   ACCEPTS, PROOF, module header, conformanceFor, task paths, write-time rule
 */

/** The path-scoped rules of this first slice; one module adopted the header. */
export const CONFORMANCE_RULES = [
  {
    id: 'C-HEADER',
    paths: ['plugins/proof-guard/proof-guard.mjs'],
    requires: ['header'],
    requirement: 'R-CHAIN',
    text: 'the module header declares ACCEPTS and PROOF',
  },
]

/** Normalize a workspace-relative path for rule matching. */
function normalize(value) {
  return String(value).split('\\').join('/').replace(/^\.\//, '').replace(/\/+$/, '')
}

/** A task path covers a rule path when one is the file or a directory above it. */
function covers(taskPath, rulePath) {
  return taskPath === rulePath || rulePath.startsWith(taskPath + '/') || taskPath.startsWith(rulePath + '/')
}

/**
 * Select the rules a task's paths must conform to.
 *
 * @param paths - the task scope paths (files or directories)
 * @param rules - rule table, defaulting to this slice's table
 * @returns matching rules, each once
 */
export function conformanceFor(paths, rules = CONFORMANCE_RULES) {
  const wanted = (Array.isArray(paths) ? paths : []).filter((entry) => typeof entry === 'string' && entry.trim() !== '').map(normalize)
  if (wanted.length === 0) return []
  return rules.filter((rule) => rule.paths.some((rulePath) => wanted.some((taskPath) => covers(taskPath, normalize(rulePath)))))
}

/** Read the leading block comment of a module and pick its ACCEPTS and PROOF lines. */
export function parseChainHeader(source) {
  if (typeof source !== 'string' || source === '') return { accepts: [], proof: null }
  const lines = source.split(/\r?\n/)
  const accepts = []
  let proof = null
  let inside = false
  for (const raw of lines) {
    const trimmed = raw.trim()
    if (!inside) {
      if (trimmed.startsWith('#!')) continue
      if (trimmed === '') continue
      if (!trimmed.startsWith('/**')) break
      inside = true
    }
    const line = raw.trim().replace(/^\/\*+/, '').replace(/^\*+\s?/, '').replace(/\*\/$/, '').trim()
    const acceptsLine = line.match(/^ACCEPTS\s*:\s*(.+)$/i)
    if (acceptsLine !== null) {
      for (const token of acceptsLine[1].split(/[\s,]+/)) {
        if (/^[A-Z][A-Z0-9-]*$/.test(token) && !accepts.includes(token)) accepts.push(token)
      }
      continue
    }
    const proofLine = line.match(/^PROOF\s*:\s*(.+)$/i)
    if (proofLine !== null && proof === null) proof = proofLine[1].trim()
    if (raw.includes('*/')) break
  }
  return { accepts, proof }
}

/** Whether the module header declares at least one requirement and a proof check. */
export function hasChainHeader(source) {
  const parsed = parseChainHeader(source)
  return parsed.accepts.length > 0 && typeof parsed.proof === 'string' && parsed.proof !== ''
}

/**
 * The exact bytes a write/edit call leaves, or null when a patch cannot be applied to what the
 * guard sees: a missing old_string, an absent match, or a repeated match without replace_all.
 */
export function finalBytes(name, args, existing) {
  if (name === 'write') return typeof args?.content === 'string' ? args.content : null
  if (name !== 'edit') return null
  const before = args?.old_string
  const after = args?.new_string
  if (typeof before !== 'string' || before === '' || typeof after !== 'string') return null
  if (typeof existing !== 'string' || existing === '') return null
  const first = existing.indexOf(before)
  if (first === -1) return null
  if (args?.replace_all !== true && existing.indexOf(before, first + before.length) !== -1) return null
  return args?.replace_all === true ? existing.split(before).join(after) : existing.slice(0, first) + after + existing.slice(first + before.length)
}
