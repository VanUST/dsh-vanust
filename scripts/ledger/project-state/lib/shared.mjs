// Use the current host adapters, including Windows path validation.
import { createRequire } from 'node:module'
const load = createRequire(import.meta.url)
export const shared = name => load('../../../../plugins/host-kit/lib/' + name + '.mjs')
