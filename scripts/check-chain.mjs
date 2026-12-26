#!/usr/bin/env node
/**
 * PURPOSE
 *   Check the requirement-to-proof chain on every plugin source module that carries the
 *   module-level four-field block: its header must declare ACCEPTS and PROOF in that same
 *   block. Reads the tree; writes nothing.
 *
 * INPUTS
 *   None. The header grammar is plugins/proof-guard/lib/chain.mjs; the four-field headings
 *   are owned by plugins/outline/outline.mjs.
 *
 * OUTPUTS
 *   One line naming each module and its header, or the missing finding; a frozen line for a
 *   module whose owner is a paused task; exit 1 when any selected module lacks the header,
 *   0 when all pass.
 *
 * KEYWORDS
 *   ACCEPTS, PROOF, module header, conformanceFor, module-level block, ratchet
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PURPOSE_SECTIONS } from '../plugins/outline/outline.mjs'
import { CONFORMANCE_RULES, hasChainHeader, parseChainHeader } from '../plugins/proof-guard/lib/chain.mjs'

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const HEADING = new RegExp('^(' + PURPOSE_SECTIONS.join('|') + ')\\s*:?$')
const FROZEN = new Set()

/** Whether the leading block carries all four headings, as check-inline-docs defines them. */
function hasModuleBlock(source) {
  const lines = source.split(/\r?\n/)
  let at = 0
  while (at < lines.length && (lines[at].trim() === '' || lines[at].trim().startsWith('#!'))) at += 1
  if (lines[at] === undefined || !lines[at].trim().startsWith('/**')) return false
  const present = new Set()
  for (let i = at; i < lines.length; i += 1) {
    const line = lines[i].trim().replace(/^\/\*\*?/, '').replace(/\*\/$/, '').replace(/^\*+\s?/, '').trim()
    const heading = line.match(HEADING)
    if (heading !== null) present.add(heading[1])
    if (lines[i].includes('*/')) break
  }
  return PURPOSE_SECTIONS.every((section) => present.has(section))
}

/** Every .mjs file under plugins/, with forward-slash workspace-relative paths. */
function pluginSources(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules') continue
    const full = join(dir, name)
    if (statSync(full).isDirectory()) pluginSources(full, out)
    else if (name.endsWith('.mjs')) out.push(full.slice(KIT.length + 1).split('\\').join('/'))
  }
  return out
}

const selected = new Set()
for (const rule of CONFORMANCE_RULES.filter((entry) => entry.requires.includes('header'))) {
  for (const path of rule.paths) selected.add(path)
}
for (const path of pluginSources(join(KIT, 'plugins'))) {
  let source = null
  try { source = readFileSync(join(KIT, path), 'utf8') } catch { source = null }
  if (source !== null && hasModuleBlock(source)) selected.add(path)
}

let findings = 0
let checked = 0
let frozen = 0
for (const path of [...selected].sort()) {
  checked += 1
  let source = null
  try {
    source = readFileSync(join(KIT, path), 'utf8')
  } catch {
    console.log('missing: ' + path)
    findings += 1
    continue
  }
  if (!hasChainHeader(source)) {
    if (FROZEN.has(path)) {
      console.log('frozen: ' + path + ' (header owed by the paused task that owns it)')
      frozen += 1
      continue
    }
    console.log('missing header: ' + path)
    findings += 1
    continue
  }
  const parsed = parseChainHeader(source)
  console.log('header: ' + path + ' ACCEPTS ' + parsed.accepts.join(',') + ' PROOF ' + parsed.proof)
}
console.log(findings === 0
  ? 'chain header: ' + (checked - frozen) + ' module(s) pass' + (frozen > 0 ? ', ' + frozen + ' frozen' : '')
  : 'chain header: ' + findings + ' finding(s) of ' + checked + ' checked')
process.exit(findings === 0 ? 0 : 1)
