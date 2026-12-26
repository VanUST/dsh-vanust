/**
 * PURPOSE
 *   Keep the measured Web fixes across reinstalls of the supported DSH build.
 * INPUTS
 *   --check (default), --apply or --restore, optional --port and --json.
 * OUTPUTS
 *   JSON status. No profile/session changes. Only known assets may change.
 * KEYWORDS
 *   web, typing, file navigator, spinner, shimmer, kit-update
 */
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, lstatSync, readFileSync, realpathSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { globalRoot, profileServer } from './lib/kit-update/harness.mjs'

// Fingerprint the actual npm artifacts, not just the semver in their manifest.
// A different build must be measured and reviewed, never patched by fuzzy match.
const supported = '0.2.2-rc.5' // format of these two exact recipes, not the installer pin
const recipes = [
  {
    name: 'dsh-client-ui-sidebar-files', file: 'lib/client.js',
    original: 'b33da4c36cfe673e4eb83b330da538a9d336c6189d9b1ce06364d739ebdfd453',
    edits: [
      // face.ts already computes fills for both the pane and the viewport.
      ['filling=fills;pane.width.set(width);', 'filling=fills;row.toggleAttribute("data-dsh-kit-covers-preview",fills);pane.width.set(width);'],
      ['pane.unobserve=()=>{observer.disconnect();viewport?.removeEventListener', 'pane.unobserve=()=>{row.removeAttribute("data-dsh-kit-covers-preview");observer.disconnect();viewport?.removeEventListener'],
      ['[data-files-navigator-row]:has(>.k-1LKG_navigator.k-1LKG_fill)>:not(.k-1LKG_navigator)', '[data-files-navigator-row][data-dsh-kit-covers-preview]>:not(.k-1LKG_navigator)'],
      // Do not merely override the old selectors: matching them costs time even if no row is mounted.
      ['@media (width<768px){[data-files-navigator-row]:has(>.k-1LKG_navigator:not(.k-1LKG_wholePage))>:not(.k-1LKG_navigator){visibility:hidden}.k-1LKG_navigator{', '@media (width<768px){/* dsh-kit: measured fill */.k-1LKG_navigator{'],
    ],
  },
  {
    name: 'dsh-web-frontend',
    original: 'd487cca8d8a97f1e0cc5eca02343528c873e544eb7ec3a5b323a0f035553551d',
    edits: [
      // An ongoing session is a small solid dot. Keep labels, clock and other states as they are.
      ['._spinner_1i3xo_37{flex:none;color:var(--dsw-alias-label-tertiary)}', '._spinner_1i3xo_37{flex:none;color:var(--dsw-alias-label-tertiary)}._spinner_1i3xo_37[data-state=ongoing]{color:var(--dsw-alias-link,#4176e6)}'],
      ['animation:_dsh-state-dot-spin_1i3xo_1 1.5s linear infinite', 'animation:none/* dsh-kit: steady status */'],
      ['._spinnerTrack_1i3xo_47{opacity:.25}', '._spinnerTrack_1i3xo_47{display:none}'],
      ['stroke-dasharray:12 150;animation:_dsh-state-dot-dash_1i3xo_1 1.5s ease-in-out infinite', 'fill:currentColor;stroke:none;transform:scale(.72);transform-origin:center;animation:none/* dsh-kit: active dot */'],
      ['._decoration_1rdzk_25{position:absolute;', '._decoration_1rdzk_25{display:none;position:absolute;'],
      ['animation-duration:1.5s;animation-delay:.3s;animation-timing-function:steps(48,end);animation-iteration-count:infinite', 'animation:none/* dsh-kit: steady text */'],
    ],
    // Previously shipped patch: recognize its exact bytes and migrate from it.
    previous: {
      sha256: '242a433bfe0441457d55258ecbcb1dbf5700f961851bf2267255df90f446a7e6',
      edits: [
        ['animation:_dsh-state-dot-spin_1i3xo_1 1.5s linear infinite', 'animation:none/* dsh-kit: steady status */'],
        ['stroke-dasharray:12 150;animation:_dsh-state-dot-dash_1i3xo_1 1.5s ease-in-out infinite', 'stroke-dasharray:18 150;stroke-dashoffset:-3;animation:none/* dsh-kit: steady arc */'],
        ['._decoration_1rdzk_25{position:absolute;', '._decoration_1rdzk_25{display:none;position:absolute;'],
        ['animation-duration:1.5s;animation-delay:.3s;animation-timing-function:steps(48,end);animation-iteration-count:infinite', 'animation:none/* dsh-kit: steady text */'],
      ],
    },
  },
]
const digest = text => createHash('sha256').update(text).digest('hex')
function convert(text, edits, reverse) {
  for (const [before, after] of edits) {
    const [a, b] = reverse ? [after, before] : [before, after]
    const i = text.indexOf(a)
    if (i < 0 || text.indexOf(a, i + 1) !== -1) throw Error('asset shape changed')
    text = text.slice(0, i) + b + text.slice(i + a.length)
  }
  return text
}

function checkBuild(dir, name) {
  const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
  if (pkg.name !== '@deepseek-ai/' + name || pkg.version !== supported) throw Error('unsupported Web build: ' + name)
}

function stylesheet(dir) {
  const html = readFileSync(join(dir, 'dist/index.html'), 'utf8')
  const links = [...html.matchAll(/<link\b[^>]*\bhref="[.]\/(assets\/index-[A-Za-z0-9_-]+[.]css)"[^>]*>/g)]
  if (links.length !== 1 || !links[0][0].includes('rel="stylesheet"')) throw Error('Web stylesheet changed')
  return 'dist/' + links[0][1]
}

function prepare(root, recipe, goal) {
  const packageRoot = [join(root, 'node_modules', '@deepseek-ai'), dirname(root)]
    .map(base => join(base, recipe.name)).find(dir => existsSync(join(dir, 'package.json')))
  if (!packageRoot) throw Error('missing ' + recipe.name)
  checkBuild(packageRoot, recipe.name)
  const path = join(packageRoot, recipe.file ?? stylesheet(packageRoot))
  const stat = lstatSync(path)
  if (!stat.isFile() || stat.nlink !== 1 || realpathSync(path) !== path) throw Error('unsafe target: ' + recipe.name)
  const bytes = readFileSync(path), current = bytes.toString('utf8')
  const original = digest(bytes) === recipe.original
  const legacy = !original && recipe.previous && digest(bytes) === recipe.previous.sha256
  const plain = original ? current : convert(current, legacy ? recipe.previous.edits : recipe.edits, true)
  if (digest(plain) !== recipe.original) throw Error('unknown build: ' + recipe.name)
  const patched = convert(plain, recipe.edits, false)
  if (!original && !legacy && !Buffer.from(patched).equals(bytes)) throw Error('local changes: ' + recipe.name)
  return { path, current, mode: stat.mode & 0o777, target: goal === 'restore' ? plain : patched }
}

function replace({ path, mode }, expected, next) {
  const temp = path + '.kit-' + randomUUID()
  writeFileSync(temp, next, { flag: 'wx', mode, flush: true })
  try {
    if (readFileSync(path, 'utf8') !== expected) throw Error('asset changed during update')
    renameSync(temp, path)
  } catch (e) { unlinkSync(temp); throw e }
}

/** A pure inspection unless explicitly applying/restoring. root is an installed DSH directory. */
export function webUiAssets(root, mode = 'check') {
  if (!root || !existsSync(join(root, 'package.json'))) return { state: 'absent' }
  let files
  try {
    const dir = realpathSync(root)
    checkBuild(dir, 'dsh')
    files = recipes.map(recipe => prepare(dir, recipe, mode))
  } catch (error) { return { state: 'unsupported', detail: error.message } }
  const pending = files.filter(f => f.current !== f.target)
  if (mode === 'check') return { state: pending.length ? 'unpatched' : 'patched', pending: pending.length }
  if (!['apply', 'restore'].includes(mode)) throw Error('unknown Web UI action')
  const written = []
  try {
    for (const file of pending) {
      replace(file, file.current, file.target)
      written.push(file)
    }
    for (const f of files) if (readFileSync(f.path, 'utf8') !== f.target) throw Error('Web UI verification failed')
  } catch (e) {
    for (const file of written.reverse()) replace(file, file.target, file.current)
    throw e
  }
  return { state: mode === 'restore' ? 'restored' : 'patched', changed: written.length }
}

/** The live process owns its loaded modules. Only a stopped installation can change. */
export async function installedWebUi(mode = 'check', port = 3080) {
  const modules = globalRoot()
  if (!modules) return { state: 'absent' }
  const root = join(modules, '@deepseek-ai', 'dsh')
  if (mode !== 'check') {
    const probe = await profileServer(port)
    if (probe.running || probe.machine.length || process.env.DSH_SESSION_ID) return { state: 'busy' }
  }
  return webUiAssets(root, mode)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2)
  const mode = args.includes('--apply') ? 'apply' : args.includes('--restore') ? 'restore' : 'check'
  const port = args.includes('--port') ? Number(args[args.indexOf('--port') + 1]) : Number(process.env.DSH_WEB_PORT || 3080)
  if (args.some((arg, i) => !['--check', '--apply', '--restore', '--port', '--json'].includes(arg) && args[i - 1] !== '--port')) throw Error('unknown Web UI option')
  if (!Number.isInteger(port) || port < 1 || port > 65535 || args.filter(a => ['--check', '--apply', '--restore'].includes(a)).length > 1) throw Error('invalid Web UI options')
  const report = await installedWebUi(mode, port)
  console.log(JSON.stringify(report))
  process.exitCode = ['patched', 'restored'].includes(report.state) ? 0 : report.state === 'unpatched' ? 3 : 1
}
