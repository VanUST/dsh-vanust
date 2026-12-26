// Compatibility entry for consumers of the original project-state API.
import { shared } from './shared.mjs'
export const {
  renderOverview,
  clipboardDocuments,
  overviewDocuments,
  copyDocuments,
} = shared('docs-handoff')
