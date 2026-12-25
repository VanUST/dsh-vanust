// Compatibility entry for consumers of the original project-state API.
import { shared } from './shared.mjs'
export const {
  DOCUMENT_TYPES,
  REGISTRY_PATH,
  DOCS_PROJECTION_PATH,
  EPHEMERAL_NAME,
  parseRegistry,
  isSourceLink,
  sourceDate,
  projectRow,
  docsProjection,
} = shared('docs-registry')
