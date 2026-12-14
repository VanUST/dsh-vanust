/* Shared core: the React and designmap requires, the panel constants and the small pure helpers. */
import { Status } from './components.mjs'

export const React = require('react')
export const h = React.createElement
export const { useCallback, useEffect, useMemo, useRef, useState } = React
export const designmap = require('@cc/dsh-designmap')
// v2 P2: the design map mode hosts the PAGE EDITOR, not the v1 React Flow scene. The client
// external stays in package.json; only the import target changes.
export const PageEditor = designmap !== null && typeof designmap === 'object' ? designmap.PageEditor : undefined
export const createDesignmapHost = designmap !== null && typeof designmap === 'object' ? designmap.createRemoteHost : undefined

export const PANEL_ID = 'project-state'
export const SESSION_KEY = 'dsh:project-state-panel:session'
// A WINDOW EVENT, NOT A SHARED STORE. The panel and the session header are two slots of the
// same document, so a status the owner just wrote can move the header counters immediately
// instead of waiting for their five-second poll (REQ-136: the panel shows the new status
// without a reload).
export const STATE_CHANGED_EVENT = 'dsh:project-state-changed'
export const INDEX_PATH = 'state/views/index.json'
// THE BADGE'S OWN PROJECTION. The session header polls it every five seconds; index.json is
// the panel's first paint, not a five-second tax (463 017 B on this workspace).
export const COUNTERS_PATH = 'state/views/counters.json'
// The coverage matrix is its own projection: it is read on its own, never folded into
// index.json or cases.json (their formats stay as they are).
export const COVERAGE_PATH = 'state/views/coverage.json'
// THE MACHINE PLAN the Plan screen draws (ARCH-PANEL-PLAN-1). The core derives the groups and
// the counters; the screen reads this file once with the panel and never groups anything.
export const PLAN_PATH = 'state/views/plan.json'
// The human plan beside it: what the screen points at when the machine plan is not measured.
export const PLAN_MD_PATH = 'state/views/plan.md'
// THE DOCUMENT REGISTRY: one row per live document with its path, review date and size.
export const DOCS_PATH = 'state/views/docs.json'
export const ANALYSIS_DIR = 'docs/analysis'
export const KIND_DIR = { req: 'req', task: 'task', test: 'test', decision: 'decision' }
export const KIND_LABEL = { req: 'REQ', task: 'TASK', test: 'TEST', decision: 'DEC', evidence: 'EVIDENCE', node: 'NODE' }
export const KIND_NAME = { req: 'Requirement', task: 'Task', test: 'Test', decision: 'Decision', evidence: 'Evidence', node: 'Map node' }
// The prototype's entity grammar: one colour per type, used only as the chip marker and
// as a tint; the text stays the theme's ink so contrast does not depend on the type.
export const TYPE_COLOR = { req: '#FFB020', task: '#38BDF8', test: '#A3E635', decision: '#E879F9', evidence: '#22D3EE', node: '#94A3B8' }
export const TASK_COLUMNS = [
  { id: 'open', label: 'Open', statuses: ['open'] },
  { id: 'active', label: 'Active', statuses: ['active'] },
  { id: 'needs-rebrief', label: 'Needs a new brief', statuses: ['needs-rebrief'] },
  { id: 'review', label: 'Review', statuses: ['review'] },
  { id: 'blocked', label: 'Blocked', statuses: ['blocked'] },
  { id: 'done', label: 'Done', statuses: ['done', 'cancelled'] },
]
// Relevance is the owner's reading order (D3): work in flight first, history at the bottom.
// Inside a status the task that has moved furthest comes first, then the newest update, then id.
export const STATUS_RELEVANCE = { active: 0, blocked: 1, review: 2, open: 3, done: 4, cancelled: 5 }
export const SORT_TAGS = [
  { id: 'relevance', label: 'Relevance', title: 'Active, blocked, review, open, done, cancelled; then more steps done, newest update, id' },
  { id: 'updated', label: 'Updated', title: 'Newest update first' },
  { id: 'status', label: 'Status', title: 'Status name A–Z, newest update, id' },
  { id: 'title', label: 'Title', title: 'Task title A–Z, id' },
]
// THE OWNER'S STATUS CONTROL offers the statuses the TASK registry holds, including the one
// that used to be invisible: `needs-rebrief` (the board maps it to open in the register, and
// the panel showed that as a fresh task). `paused` is a board state the register maps to
// blocked, so offering it here would show a status the panel cannot read back.
export const TASK_STATUS_CHOICES = ['open', 'active', 'needs-rebrief', 'review', 'blocked', 'done', 'cancelled']

