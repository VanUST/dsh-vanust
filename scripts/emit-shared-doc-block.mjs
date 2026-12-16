#!/usr/bin/env node
/**
 * PURPOSE
 *   Own the shared documentation block that every preset persona copies. Its ONE owner text is
 *   SHARED_DOC_BLOCK in plugins/orchestrator/lib/orch-policy.mjs. The profile cannot interpolate
 *   a constant, so this script emits the preset copies in profile/cordis.patch.yml from it, and
 *   --check refuses a copy that is missing or differs byte-for-byte. `make verify` runs --check.
 * INPUTS
 *   --check compares preset persona copies in profile/cordis.patch.yml with SHARED_DOC_BLOCK; no flag rewrites them.
 * OUTPUTS
 *   Problems and exit 1 on --check drift; copy count on rewrite; exit 1 when no copy exists.
 * KEYWORDS
 *   shared documentation block, presets, profile, copies, verify gate
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { SHARED_DOC_BLOCK } from '../plugins/orchestrator/lib/orch-policy.mjs'
import { promptPrefixes } from './check-prompt-budget.mjs'

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const PROFILE = 'profile/cordis.patch.yml'
const path = join(KIT, PROFILE)

/** One problem per preset persona whose copy is missing or not the owner text. */
export function sharedDocBlockProblems(root = KIT) {
  const problems = []
  for (const prefix of promptPrefixes(root)) {
    if (prefix.key === 'orchestrator') continue
    const copies = prefix.value.split('\n').filter((line) => line.includes('**Documentation:'))
    if (copies.length !== 1) {
      problems.push(prefix.key + ': expected one shared documentation block, found ' + copies.length)
    } else if (copies[0] !== SHARED_DOC_BLOCK) {
      problems.push(prefix.key + ': the shared documentation block differs from SHARED_DOC_BLOCK in plugins/orchestrator/lib/orch-policy.mjs; run node scripts/emit-shared-doc-block.mjs')
    }
  }
  return problems
}

if (process.argv.includes('--check')) {
  const problems = sharedDocBlockProblems()
  if (problems.length > 0) {
    for (const problem of problems) process.stderr.write('emit-shared-doc-block: ' + problem + '\n')
    process.exit(1)
  }
  process.stdout.write('emit-shared-doc-block: preset copies match SHARED_DOC_BLOCK\n')
} else {
  let copies = 0
  const emitted = readFileSync(path, 'utf8')
    .split('\n')
    .map((line) => {
      const match = /^(\s*)\*\*Documentation:/.exec(line)
      if (match === null) return line
      copies += 1
      return match[1] + SHARED_DOC_BLOCK
    })
    .join('\n')
  if (copies === 0) {
    process.stderr.write('emit-shared-doc-block: no shared documentation block found in ' + PROFILE + '\n')
    process.exit(1)
  }
  writeFileSync(path, emitted)
  process.stdout.write('emit-shared-doc-block: rewrote ' + copies + ' copies in ' + PROFILE + ' from SHARED_DOC_BLOCK\n')
}
