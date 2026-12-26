/**
 * PURPOSE
 *   Resolve @deepseek-ai harness packages from the installed dsh root instead of the profile node_modules.
 * INPUTS
 *   A module specifier, resolve context and next() from the Node loader hook; DSH_HARNESS_ROOT.
 * OUTPUTS
 *   A resolved module URL with shortCircuit for harness packages, or next(specifier, context).
 * KEYWORDS
 *   loader hook, module resolution, harness packages, installed root
 */
import { createRequire } from 'node:module'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url'
const root = process.env.DSH_HARNESS_ROOT ?? ''; const req = root === '' ? null : createRequire(join(root, 'package.json'))
export async function resolve(specifier, context, next) {
  if (req !== null && specifier.startsWith('@deepseek-ai/')) {
    try { return { url: pathToFileURL(req.resolve(specifier)).href, shortCircuit: true } } catch { /* fall through */ }
  }
  return next(specifier, context)
}
