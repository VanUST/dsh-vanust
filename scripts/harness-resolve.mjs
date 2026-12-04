import { createRequire } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const root = process.env.DSH_HARNESS_ROOT ?? ''
const req = root === '' ? null : createRequire(join(root, 'package.json'))

/** Resolve the harness packages from the installed dsh, not from the profile's node_modules. */
export async function resolve(specifier, context, next) {
  if (req !== null && specifier.startsWith('@deepseek-ai/')) {
    try {
      return { url: pathToFileURL(req.resolve(specifier)).href, shortCircuit: true }
    } catch {
      // fall through to the normal resolver
    }
  }
  return next(specifier, context)
}
