// Compatibility entry for consumers of the original project-state API.
import { shared } from './shared.mjs'
export const {
  ENTITY_PATH_RE,
  JOURNAL_PATH,
  sha256,
  kindOfId,
  identityOf,
  eidOf,
  parseJournal,
  readSide,
  mergeStates,
} = shared('merge')
