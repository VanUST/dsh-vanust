/**
 * PURPOSE
 *   Render the state PROJECTIONS from a read-only model: `digest.md` (the small L1 block),
 *   `board.md`, `traceability.md`, one mermaid subgraph per REQ, `snapshot.md` and the
 *   machine-readable `index.json` that the future panel consumes instead of parsing markdown.
 *
 * DETERMINISM
 *   Every list is sorted by id and every section has a fixed order. The one wall-clock field is
 *   `index.json.generatedAt`, and it is STICKY to the journal revision: regeneration keeps the
 *   timestamp already recorded for that revision, so unchanged state still produces identical
 *   bytes — which is what lets `verify()` detect a hand edit through the hash manifest.
 *
 * WHAT THIS MODULE DOES NOT DO
 *   It never writes: the core owns the files under `state/views/`. It also never parses the
 *   projections back — `index.json` is the contract, the markdown is for a human.
 */
import { docsProjection } from './docs-registry.mjs'
import { DIGEST_LIMIT_BYTES } from './views-data.mjs'
import { countersProjection, historyProjection, indexProjection, reviewProjection, renderBoard, renderCasesIndex, renderDigest, renderMaps, renderSnapshot, renderTraceability } from './views-render.mjs'
import { renderPlan, renderPlanJson } from './views-plan-render.mjs'
export * from './views-data.mjs'
export * from './views-render.mjs'
export * from './views-plan-rows.mjs'
export * from './views-plan-render.mjs'
export * from './views-plan-groups.mjs'

export function renderViews(model, options = {}) {
  const lastSeq = options.lastSeq ?? 0
  // ONE INDEX DERIVATION, TWO FILES. counters.json is read off the index projection object
  // itself, so the badge's numbers cannot drift from the numbers the panel draws, and the index
  // is not built twice for one pass.
  const index = indexProjection(model, { lastSeq, generatedAt: options.generatedAt ?? null, initiatives: options.plan ?? [], debt: options.debt, drift: options.drift, cases: options.cases ?? [], review: options.review })
  return {
    'index.json': `${JSON.stringify(index)}\n`,
    'counters.json': `${JSON.stringify(countersProjection(index))}\n`,
    'cases.json': renderCasesIndex(options.cases ?? [], model),
    'history.json': JSON.stringify(options.history ?? historyProjection({ lastSeq })) + '\n',
    'reviews.json': JSON.stringify(options.reviews ?? reviewProjection([], {}, lastSeq).document) + '\n',
    ...(options.coverage === undefined ? {} : { 'coverage.json': JSON.stringify(options.coverage, null, 2) + '\n' }),
    ...(options.docsRoot === undefined ? {} : { 'docs.json': JSON.stringify(docsProjection(options.docsRoot, options.generatedAt ?? new Date().toISOString()), null, 2) + '\n' }),
    'digest.md': renderDigest(model, { lastSeq, limit: options.digestLimit ?? DIGEST_LIMIT_BYTES }),
    'board.md': renderBoard(model),
    'traceability.md': renderTraceability(model, options.staleIds ?? new Set()),
    'snapshot.md': renderSnapshot(model, { lastSeq, debt: options.debt, drift: options.drift }),
    'plan.md': renderPlan(options.plan ?? [], model, options.cases ?? [], { events: options.events }),
    // THE MACHINE PLAN BESIDE THE HUMAN ONE. Same derivation (planSections), same pass, same
    // manifest; `complete`/`inputs`/`problems` come from the caller, which is the only place that
    // knows whether every read succeeded.
    'plan.json': renderPlanJson(options.plan ?? [], model, options.cases ?? [], {
      generatedAt: options.generatedAt ?? null,
      complete: options.planComplete,
      inputs: options.planInputs,
      problems: options.planProblems,
      debt: options.debt,
      events: options.events,
    }),
    ...renderMaps(model),
  }
}

