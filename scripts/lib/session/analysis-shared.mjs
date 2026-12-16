/**
 * PURPOSE
 *   Shared constants and pure helpers for analyse-corpus.mjs and its section modules.
 * INPUTS
 *   None.
 * OUTPUTS
 *   rate, median, PLAN_REF, MODIFY_TOOLS, recovery_note.
 * KEYWORDS
 *   corpus analysis, rates, median, tool sets
 */
const rate = (n, d) => (d > 0 ? n / d : null)

const PLAN_REF = /\b(PLAN|plan\.md|SPEC|spec|report|CRITIQUE|WORKPLAN|README|§\s*\d|section\s+\d|design doc|adr)\b/

const MODIFY_TOOLS = new Set(['edit', 'write', 'patch', 'script_create', 'script_patch', 'notebook_edit'])

function recovery_note() {
  return 'recovery.errorByName counts a tool result as an error when its text starts with error/failed (status) or merely mentions an error word (text); the text bucket over-counts.'
}

function median(values) {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2)
}

export { rate, median, PLAN_REF, MODIFY_TOOLS, recovery_note }
