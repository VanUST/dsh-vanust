/**
 * PURPOSE
 *   Render a task's declared scope budget (expectedFiles, expectedNetLines) and its measured
 *   scopeUsage for the delegation brief and the batch-review target block. Reads the task row
 *   only; the taskboard owns the measurement.
 * INPUTS
 *   task row with optional expectedFiles/expectedNetLines and result.scopeUsage; measured boolean.
 * OUTPUTS
 *   scopeBudgetLines(task, measured) -> bullet lines or '' when the row carries no budget.
 * KEYWORDS
 *   scope budget, expectedFiles, expectedNetLines, scopeUsage, economy
 * ACCEPTS: R-SCOPEBUDGET
 * PROOF: node --test plugins/orchestrator/test/scope-budget.test.mjs
 */

export function scopeBudgetLines(task, measured = false) {
  const files = Array.isArray(task?.expectedFiles) ? task.expectedFiles.filter((entry) => typeof entry === 'string' && entry.trim() !== '') : []
  const net = task?.expectedNetLines
  const usage = measured && task?.result?.scopeUsage !== null && typeof task?.result?.scopeUsage === 'object' ? task.result.scopeUsage : null
  const lines = []
  if (files.length > 0) lines.push(`expected files: ${files.join(', ')}`)
  if (net !== null && typeof net === 'object' && Number.isFinite(net.min) && Number.isFinite(net.max)) lines.push(`expected net lines: ${net.min}..${net.max}`)
  if (usage !== null) lines.push(`measured: net ${usage.net} lines, files ${Array.isArray(usage.files) && usage.files.length > 0 ? usage.files.join(', ') : '(none)'}, excess: ${usage.excess === true}`)
  return lines.length === 0 ? '' : lines.map((line) => `  - ${line}`).join('\n')
}
