/**
 * PURPOSE
 *   Build one trusted Plan client and a self-contained sandbox viewer. The host editor
 *   must stay outside the serialized mount function and outside offline exports.
 * INPUTS
 *   Plan sources, the project-rules editor and optional --check flag.
 * OUTPUTS
 *   client.js or a read-only comparison. Invalid, missing or repeated fragments fail.
 * KEYWORDS
 *   workspace-plan, project-rules, sandbox, client bundle
 * ACCEPTS: NONE
 * PROOF: none
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Script } from 'node:vm'

const output = join(import.meta.dirname, 'client.js')
const read = name => {
  const file = name === 'rules' ? '../project-rules/client.js' : 'src/' + name + '.js'
  return readFileSync(join(import.meta.dirname, file), 'utf8').replaceAll('\r\n', '\n')
}
const fragments = new Set(['shell', 'graph', 'timeline', 'requirements', 'activity', 'rules'])
const client = read('client').replace(/^\/\/ @include ([a-z]+)\n/gm, (_, name) => {
  if (!fragments.delete(name)) throw Error('Unknown or repeated client fragment: ' + name)
  const text = read(name)
  if (!text.trim()) throw Error('Empty client fragment: ' + name)
  return text.endsWith('\n') ? text : text + '\n'
})
if (fragments.size) throw Error('Missing client fragments: ' + [...fragments].join(', '))
new Script(client, { filename: output }) // syntax check only; do not run the viewer

if (process.argv.includes('--check')) {
  if (readFileSync(output, 'utf8').replaceAll('\r\n', '\n') !== client) {
    throw Error('Stale workspace-plan client; run node plugins/workspace-plan/build-client.mjs')
  }
} else {
  writeFileSync(output, client)
}
