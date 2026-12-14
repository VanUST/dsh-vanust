/* Design map screen: the designmap page editor host. */
import { PageEditor, createDesignmapHost, designmap, h, useMemo } from './core.mjs'
import { Empty } from './components.mjs'

/* ---------- map mode ---------- */

/**
 * Design map = the page editor (v2 P2). The editor lives here because the state panel has a
 * control that opens it and the designmap package no longer registers a main slot. The page
 * file is the only store: the editor lists designmap/pages, opens one scene, and writes that
 * scene back through the designmap command (pages | page | save | tidy-page | render-page).
 */
export function MapMode({ remote, sessionId }) {
  const host = useMemo(
    () => (createDesignmapHost === undefined || typeof createDesignmapHost !== 'function'
      ? null
      : createDesignmapHost({ remote, sessionId })),
    [remote, sessionId],
  )
  if (PageEditor === undefined) {
    return h('div', null,
      h('p', { className: 'ps-kicker' }, 'Design map'),
      h(Empty, { title: 'The page editor is not available' },
        h('p', null, 'The installed @cc/dsh-designmap client does not export PageEditor. Update the designmap plugin to the v2 build.')),
    )
  }
  if (host === null) {
    return h('div', null,
      h('p', { className: 'ps-kicker' }, 'Design map'),
      h('p', { className: 'ps-empty' }, 'Open a conversation to load the design map.'),
    )
  }
  return h('div', { className: 'ps-mapstage', 'data-designmap-page-editor': 'true' }, h(PageEditor, { host }))
}

/**
 * The generated plan view (state/views/plan.md), read once per panel session.
 *
 * The view is written by regenerateViews() from docs/analysis/*.json and the journal; the
 * panel parses its tables and its bullet list and renders them. Nothing here writes, polls or
 * re-reads on a tab switch: the parsed object lives in the panel, so opening Plan again costs
 * no request (REQ-309).
 */
