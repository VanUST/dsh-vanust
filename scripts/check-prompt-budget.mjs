#!/usr/bin/env node
/**
 * PURPOSE
 *   Keep the always-on prompt text inside one declared budget. The measured part is every
 *   preset's persona/policy prefix block in profile/cordis.patch.yml — the text that goes to the
 *   model on every step before tool schemas, skill catalog and messages. The unit is UTF-8 bytes;
 *   characters are printed as the second measure.
 *
 * INPUTS / OUTPUTS
 *   --root <kit> (default this script's parent). Prints one line per preset and the maximum.
 *   Exit 1 when a prefix exceeds PROMPT_BUDGET_BYTES or an old "three documents" rule survives.
 */
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
/** ONE NUMBER: the maximum UTF-8 bytes of one always-on prompt prefix. */
export const PROMPT_BUDGET_BYTES = 4800

/** The prefix blocks and their measures, parsed from the profile YAML without a dependency. */
export function promptPrefixes(root = KIT) {
  const text = readFileSync(join(root, 'profile', 'cordis.patch.yml'), 'utf8')
  const lines = text.split('\n')
  const prefixes = []
  for (let index = 0; index < lines.length; index += 1) {
    if (!/^\s+prefix: \|-\s*$/.test(lines[index])) continue
    const indent = lines[index].match(/^\s*/)[0].length
    const body = []
    let next = index + 1
    for (; next < lines.length; next += 1) {
      const line = lines[next]
      if (line.trim() !== '' && line.match(/^\s*/)[0].length <= indent) break
      body.push(line.slice(Math.min(line.length, indent + 2)))
    }
    const value = body.join('\n')
    prefixes.push({ key: (lines[index].split('prefix:')[0] ?? '').trim() || String(index + 1), bytes: Buffer.byteLength(value, 'utf8'), chars: [...value].length, value })
    index = next - 1
  }
  return prefixes
}

/** Problems: over budget, no prefixes, or the retired three-document rule still present. */
export function promptBudgetProblems(root = KIT) {
  const prefixes = promptPrefixes(root)
  const problems = []
  if (prefixes.length === 0) problems.push('no prompt prefix found in profile/cordis.patch.yml')
  for (const prefix of prefixes) {
    if (prefix.bytes > PROMPT_BUDGET_BYTES) problems.push(prefix.key + ': ' + prefix.bytes + ' bytes > ' + PROMPT_BUDGET_BYTES)
    if (/three documents|three files|three pages/i.test(prefix.value)) problems.push(prefix.key + ': the retired "three documents" rule is still in the prompt')
  }
  return { prefixes, problems }
}

const invoked = process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (invoked) {
  const at = process.argv.indexOf('--root')
  const root = at >= 0 && at + 1 < process.argv.length ? resolve(process.argv[at + 1]) : KIT
  const { prefixes, problems } = promptBudgetProblems(root)
  for (const prefix of prefixes) process.stdout.write('  ' + String(prefix.bytes).padStart(5) + ' B ' + String(prefix.chars).padStart(5) + ' chars  ' + prefix.key + '\n')
  const max = prefixes.reduce((best, prefix) => (prefix.bytes > best ? prefix.bytes : best), 0)
  process.stdout.write('prompt-budget: max ' + max + ' B, budget ' + PROMPT_BUDGET_BYTES + ' B, ' + prefixes.length + ' prefixes\n')
  if (problems.length > 0) {
    for (const problem of problems) process.stderr.write('prompt-budget: ' + problem + '\n')
    process.exit(1)
  }
}
