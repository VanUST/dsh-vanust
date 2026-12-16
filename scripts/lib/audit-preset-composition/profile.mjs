/**
 * PURPOSE
 *   Read the profile patch's persona prefixes, tool-families table, budgets and plugin rows.
 * INPUTS
 *   The profile lines split from profile/cordis.patch.yml.
 * OUTPUTS
 *   personas, policy lines, budgets, families and preset plugin rows.
 * KEYWORDS
 *   audit-preset-composition, profile, persona, tool-families, budgets
 */
import { utf8 } from './common.mjs'

/** The line span of each "- id: preset-<name>" block, and its "prefix: |-" literal. */
export function personaPrefixes(profileLines) {
  const out = {}
  for (let index = 0; index < profileLines.length; index += 1) {
    const head = /^\s+- id: preset-([a-z]+)\s*$/.exec(profileLines[index])
    if (head === null) continue
    const name = head[1]
    let end = profileLines.length
    for (let scan = index + 1; scan < profileLines.length; scan += 1) {
      if (/^\s+- id: preset-[a-z]+\s*$/.test(profileLines[scan]) || /^\s*- insert:/.test(profileLines[scan])) { end = scan; break }
    }
    for (let scan = index; scan < end; scan += 1) {
      const lit = /^(\s+)prefix: \|-?\s*$/.exec(profileLines[scan])
      if (lit === null) continue
      const base = lit[1].length
      const body = []
      for (let at = scan + 1; at < end; at += 1) {
        const line = profileLines[at]
        if (line.trim() !== '' && line.match(/^\s*/)[0].length <= base) break
        body.push(line.slice(base + 2))
      }
      out[name] = { text: body.join('\n'), line: scan + 1, bytes: utf8(body.join('\n')) }
      break
    }
  }
  return out
}

/** The tool-families block: the budgets table and the per-preset allow list (one owner). */
export function policyBlock(profileLines) {
  const start = profileLines.findIndex((line) => /^\s+- id: tool-families\s*$/.test(line))
  if (start < 0) return []
  let end = profileLines.length
  for (let index = start + 1; index < profileLines.length; index += 1) {
    if (/^\s*# /.test(profileLines[index]) && /^# -- /.test(profileLines[index].trim())) { end = index; break }
    if (/^\s*- insert:/.test(profileLines[index])) { end = index; break }
  }
  return profileLines.slice(start, end)
}

/** budgets.<preset> including the nested ptc block, same shape the gate reads. */
export function budgetsFrom(lines) {
  const at = lines.findIndex((line) => /^\s+budgets:\s*$/.test(line))
  if (at < 0) return {}
  const base = lines[at].match(/^\s*/)[0].length
  const budgets = {}
  let preset = null
  let section = null
  for (let index = at + 1; index < lines.length; index += 1) {
    const line = lines[index]
    if (line.trim() === '' || line.trim().startsWith('#')) continue
    const indent = line.match(/^\s*/)[0].length
    if (indent <= base) break
    const entry = /^\s*-?\s*([A-Za-z][A-Za-z_-]*):\s*(.*)$/.exec(line)
    if (entry === null) continue
    const key = entry[1]
    const rest = entry[2]
    if (indent === base + 2) { preset = key; budgets[preset] = {}; section = null; continue }
    if (preset === null) continue
    if (indent === base + 4) {
      if (rest.trim() === '') { section = key; budgets[preset][section] = {}; continue }
      const numeric = /^(-?\d+(?:\.\d+)?)\s*$/.exec(rest.trim())
      if (numeric !== null) budgets[preset][key] = Number(numeric[1])
      continue
    }
    if (indent === base + 6 && section !== null) {
      const numeric = /^(-?\d+(?:\.\d+)?)\s*$/.exec(rest.trim())
      if (numeric !== null) budgets[preset][section][key] = Number(numeric[1])
    }
  }
  return budgets
}

/** families.<preset>.allow / .deny / .projectDeny, each entry with its profile line. */
export function familyRows(lines) {
  const at = lines.findIndex((line) => /^\s*families:\s*$/.test(line))
  if (at < 0) return {}
  const base = lines[at].match(/^\s*/)[0].length
  const rows = {}
  let preset = null
  let list = null
  for (let index = at + 1; index < lines.length; index += 1) {
    const line = lines[index]
    if (line.trim() === '' || line.trim().startsWith('#')) continue
    const indent = line.match(/^\s*/)[0].length
    if (indent <= base) break
    const head = /^\s*([a-z]+):\s*$/.exec(line)
    if (indent === base + 2 && head !== null) {
      preset = head[1]
      rows[preset] = { line: index + 1, allow: [], deny: [], projectDeny: [] }
      list = null
      continue
    }
    if (preset === null) continue
    const listHead = /^\s*(allow|deny|projectDeny):\s*$/.exec(line)
    if (indent === base + 4 && listHead !== null) { list = listHead[1]; continue }
    const item = /^\s*-\s+(\S+)\s*$/.exec(line)
    if (item !== null && list !== null) rows[preset][list].push({ name: item[1], line: index + 1 })
  }
  return rows
}

/** The plugins rows a preset declares: its own tool plugins, each with its profile line. */
export function presetPlugins(profileLines) {
  const out = {}
  for (let index = 0; index < profileLines.length; index += 1) {
    const head = /^\s+- id: preset-([a-z]+)\s*$/.exec(profileLines[index])
    if (head === null) continue
    const name = head[1]
    let end = profileLines.length
    for (let scan = index + 1; scan < profileLines.length; scan += 1) {
      if (/^\s+- id: preset-[a-z]+\s*$/.test(profileLines[scan]) || /^\s*- insert:/.test(profileLines[scan])) { end = scan; break }
    }
    const rows = []
    for (let scan = index; scan < end; scan += 1) {
      const plugin = /^\s+- id: ([a-z0-9-]+)\s*$/.exec(profileLines[scan])
      if (plugin === null) continue
      for (let at = scan + 1; at < Math.min(scan + 5, end); at += 1) {
        const pkg = /^\s+name: '([^']+)'\s*$/.exec(profileLines[at])
        if (pkg !== null) { rows.push({ id: plugin[1], pkg: pkg[1], line: scan + 1 }); break }
      }
    }
    out[name] = rows
  }
  return out
}
