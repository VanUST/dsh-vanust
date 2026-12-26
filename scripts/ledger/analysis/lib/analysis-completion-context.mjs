/* Completion context seam: the project-state core calculates staleness and fingerprints. */
function unavailable(problem) {
  return {
    registry: { path: 'docs/INDEX.md', fingerprint: 'unknown', stale: [], problems: [problem], current: false },
    plan: { fingerprint: 'unknown', files: [] },
  }
}
export function completionContextFor(config, cwd, now = new Date()) {
  if (config === undefined || config === null || typeof config.completionContext !== 'function') {
    return unavailable('the analysis config has no completionContext function; the ccProjectState service is not wired into this composition')
  }
  let context
  try {
    context = config.completionContext(cwd, now)
  } catch (error) {
    return unavailable('the completionContext call failed: ' + (error instanceof Error ? error.message : String(error)))
  }
  if (context === null || context === undefined) {
    return unavailable('ccProjectState is missing or does not expose completionContext; no registry or plan fingerprint was returned')
  }
  if (typeof context !== 'object') return unavailable('the completionContext answer is not an object')
  const missing = ['registry', 'plan'].filter((key) => context[key] === undefined)
  if (missing.length > 0) return unavailable('the completionContext answer has no ' + missing.join(' or ') + ' field')
  return context
}
