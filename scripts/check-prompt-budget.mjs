#!/usr/bin/env node
/**
 * PURPOSE
 *   Keep the always-on prompt text inside one declared budget. The measured part is every
 *   preset's persona/policy prefix block in profile/cordis.patch.yml — the text that goes to the
 *   model on every step before tool schemas, skill catalog and messages. The unit is UTF-8 bytes;
 *   characters are printed as the second measure. The orchestrator's own policy blocks are read
 *   too, for the retired documentation rule only: a rule that reaches every root session from the
 *   plugin is in force even when the profile no longer carries it.
 *
 * INPUTS / OUTPUTS
 *   --root <kit> (default this script's parent). Prints one line per preset and the maximum.
 *   Exit 1 when a prefix exceeds PROMPT_BUDGET_BYTES or a retired documentation rule survives.
 */
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
/** ONE NUMBER: the maximum UTF-8 bytes of one always-on prompt prefix. */
export const PROMPT_BUDGET_BYTES = 4800

/**
 * The retired documentation rule. It lived in the guide, in every persona and in the root policy;
 * it is refused wherever this reader can still find it, because a rule the human reads on every
 * step is in force whatever the guide says.
 */
const RETIRED_RULE = /three documents|three files|three pages/i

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
    // Name the prefix by the preset it belongs to: a YAML line number told the reader nothing
    // about which role's budget was exceeded. The nearest preceding `- id: preset-*` row owns it.
    let preset = null
    for (let back = index - 1; back >= 0 && back > index - 30; back -= 1) {
      const row = /^\s*- id: preset-([a-z][a-z0-9-]*)\s*$/.exec(lines[back])
      if (row !== null) { preset = row[1]; break }
    }
    prefixes.push({ key: preset ?? String(index + 1), bytes: Buffer.byteLength(value, 'utf8'), chars: [...value].length, value })
    index = next - 1
  }
  return prefixes
}

/** The template literal at `from`, ending at the first backtick that is not escaped. */
function templateAt(text, from) {
  for (let index = from; index < text.length; index += 1) {
    if (text[index] !== '`') continue
    let slashes = 0
    for (let back = index - 1; back >= 0 && text[back] === '\\'; back -= 1) slashes += 1
    if (slashes % 2 === 0) return text.slice(from, index)
  }
  return null
}

/**
 * Where the same rules live when they are not a persona: the orchestrator's own policy blocks.
 *
 * A rule that reaches every root session from the plugin cannot be checked by reading the profile,
 * and the retired documentation rule survived there for exactly that reason. The build of the file
 * is the owner; this reader only extracts it.
 */
export function policyBlocks(root = KIT) {
  const text = readFileSync(join(root, 'plugins', 'orchestrator', 'orchestrator.mjs'), 'utf8')
  const blocks = []
  for (const name of ['ROOT_COMMON_POLICY', 'ROOT_POLICY', 'CHILD_POLICY']) {
    const at = text.indexOf(`const ${name} = \``)
    if (at < 0) continue
    const value = templateAt(text, text.indexOf('`', at) + 1)
    if (value !== null) blocks.push({ key: `${name} (plugins/orchestrator/orchestrator.mjs)`, value })
  }
  return blocks
}

/** Problems: over budget, no prefixes, or the retired documentation rule still present. */
export function promptBudgetProblems(root = KIT) {
  const prefixes = promptPrefixes(root)
  const problems = []
  if (prefixes.length === 0) problems.push('no prompt prefix found in profile/cordis.patch.yml')
  for (const prefix of prefixes) {
    if (prefix.bytes > PROMPT_BUDGET_BYTES) problems.push(prefix.key + ': ' + prefix.bytes + ' bytes > ' + PROMPT_BUDGET_BYTES)
    if (RETIRED_RULE.test(prefix.value)) problems.push(prefix.key + ': the retired documentation rule is still in the prompt')
  }
  for (const block of policyBlocks(root)) {
    if (RETIRED_RULE.test(block.value)) problems.push(block.key + ': the retired documentation rule is still in the policy')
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
