// Compatibility entry for consumers of the original project-state API.
import { shared } from './shared.mjs'
export const {
  serialize,
  parse,
} = shared('format')
