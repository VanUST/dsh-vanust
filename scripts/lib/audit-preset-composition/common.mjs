/**
 * PURPOSE
 *   Shared constants for the preset-composition audit: the preset roster and byte/hash helpers.
 * INPUTS
 *   None.
 * OUTPUTS
 *   PRESETS, utf8, sha1.
 * KEYWORDS
 *   audit-preset-composition, presets, helpers
 */
import { createHash } from 'node:crypto'

// The eleven presets the profile declares. `critic` was listed here and is not one: it is a role
// spelling that resolves to the tester seat (R-SEAT), so the families table correctly has no row
// for it and this list demanded one - the same stale copy of the roster that made the playbooks
// gate red. The owner of the preset list is the profile's `- id: preset-*` rows; this list names
// them and must move with that file.
export const PRESETS = ['orchestrator', 'architect', 'ux', 'presenter', 'backend', 'devops', 'research', 'gatherer', 'reviewer', 'tester', 'docs']
export const utf8 = (text) => Buffer.byteLength(text ?? '', 'utf8')
export const sha1 = (text) => createHash('sha1').update(text).digest('hex').slice(0, 12)
