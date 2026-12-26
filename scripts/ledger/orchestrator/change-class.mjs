// Repacking changes no product contract. The journal and the board share this set.
export const CHANGE_CLASSES = Object.freeze(['L0', 'ops', 'L1', 'L2'])

/**
 * THE CHANGE CLASS IS COUNTED, NOT TAKEN ON THE CALLER'S WORD (ARCH-CHANGE-1).
 * A change is L2 when its diff touches a contract, the architecture, or data; L0 when it is a
 * single local file with none of those; L1 otherwise. The scope names the planned diff, and an
 * architectureImpact declaration is itself an L2 signal. A class may be RAISED, never LOWERED: a
 * declaration heavier than this answer starts (it only adds gates), a lighter one is refused
 * (change_class_mismatch) naming the class the diff answers. The computed class never changes.
 */
export const CONTRACT_OR_DATA_PATH = [
  /^docs\/ARCHITECTURE\.md$/,
  /^docs\/TERMINOLOGY\.md$/,
  /^docs\/GUIDE\.md$/,
  /^docs\/analysis\//,
  /^state\//,
  /(^|\/)package\.json$/,
  /(^|\/)(schema|schemas|migrations?|contracts?)(\/|\.|$)/i,
  /\.d\.ts$/,
  /openapi/i,
]

/**
 * PURPOSE
 *   The class a planned diff earns: L2 for a contract/architecture/data path, L0 for one local file, L1 otherwise.
 * INPUTS
 *   scope - the planned paths; files - the same as a fallback; architectureImpact - an L2 signal by itself.
 * OUTPUTS
 *   "L0", "L1" or "L2".
 * KEYWORDS
 *   change class, scope, L0, L1, L2, gate
 */
export function computeChangeClass({ scope, files, architectureImpact } = {}) {
  if (architectureImpact === true) return 'L2'
  const list = (Array.isArray(files) ? files : (Array.isArray(scope) ? scope : []))
    .filter((entry) => typeof entry === 'string')
    .map((entry) => entry.trim().replace(/^\/+/, ''))
    .filter((entry) => entry !== '' && !entry.includes(' '))
  // A path-less scope says nothing about a local edit; the safe answer is L1, never L0.
  if (list.some((entry) => CONTRACT_OR_DATA_PATH.some((pattern) => pattern.test(entry)))) return 'L2'
  // A directory is not a one-file paint: only a single FILE is L0.
  if (list.length === 1 && !list[0].endsWith('/')) return 'L0'
  return 'L1'
}
