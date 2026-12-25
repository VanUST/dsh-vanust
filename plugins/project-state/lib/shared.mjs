// Keep the old synchronous imports usable from a checkout and an installed
// profile. The implementation lives only in the shared host library.
import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'

const load = createRequire(import.meta.url)
const library = existsSync(new URL('../../host-kit/package.json', import.meta.url))
  ? '../../host-kit/lib/' : '@cc/dsh-host-kit/lib/'

export const shared = name => load(library + name + '.mjs')
