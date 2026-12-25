import { buildModel, historyProjection, renderPlanYaml, renderViews, reviewProjection, VIEW_DIR } from './views.mjs'
import { collectCoverage, coverageProjection } from './coverage.mjs'
import { dirname, join } from 'node:path'
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { fail, loadCases, loadInitiatives, sha256 } from './state-base.mjs'

export function createStateViews(fields) {
  const { computeDrift, coverageFresh, cwd, debtSource, fail, journalAbsent, journalLastSeq, logger, now, options, readIndexView, readJournal, root, scanEntities, scheduleDebtBoundary, sha256, viewsComplete } = fields
  return {
    /**
     * Regenerate every projection under `state/views/` from the current entities, then write
     * the hash manifest `views/.hashes.json`. Read-only with respect to `state/` itself: only
     * `state/views/` and `state/plan.yaml` are written.
     *
     * `options.skipIfFresh` is the panel's refresh path: when the index already names this
     * journal revision and every file the manifest names is present, nothing is written and the
     * answer says `fresh: true`. `generatedAt` is sticky per revision, so unchanged state keeps
     * identical bytes even though the timestamp is a wall clock (no new event, same timestamp).
     */
    async regenerateViews(options = {}) {
      try {
        const lastSeq = await journalLastSeq()
        const absent = await journalAbsent()
        const previous = await readIndexView()
        const previousSeq = Number.isInteger(previous?.lastSeq) ? previous.lastSeq : null
        const events = typeof readJournal === 'function' ? await readJournal() : []
        const reviewPaths = [...new Set(events.filter((event) => event?.op === 'review').flatMap((event) => [...(Array.isArray(event.changed) ? event.changed : []), ...(Array.isArray(event.reviewed) ? event.reviewed : [])]).map((entry) => String(entry?.path ?? '')).filter((path) => path !== ''))]
        const currentFiles = {}
        for (const path of reviewPaths) { try { currentFiles[path] = sha256(await readFile(join(cwd, path), 'utf8')) } catch { currentFiles[path] = null } }
        const reviewSourceHash = sha256(JSON.stringify(currentFiles))
        const previousReviews = await readFile(join(root, VIEW_DIR, 'reviews.json'), 'utf8').then((text) => JSON.parse(text)).catch(() => null)
        const reviewsFresh = previousReviews?.sourceHash === reviewSourceHash
        // A legacy index without `generatedAt` is not fresh for this feature: the first refresh
        // backfills the timestamp instead of reporting a view it cannot date.
        const tombstoneSource = await readFile(join(cwd, 'docs', 'analysis', '.removed.jsonl'), 'utf8').catch(() => '')
        const tombstoneHash = sha256(tombstoneSource)
        const previousHistory = await readFile(join(root, VIEW_DIR, 'history.json'), 'utf8').then((text) => JSON.parse(text)).catch(() => null)
        const historyFresh = previousHistory?.sourceHash === tombstoneHash
        if (options.skipIfFresh === true && previousSeq === lastSeq && typeof previous?.generatedAt === 'string' && await viewsComplete() && await coverageFresh() && historyFresh && reviewsFresh) {
          return {
            ok: true,
            fresh: true,
            wrote: false,
            journal: absent ? 'absent' : 'present',
            seq: lastSeq,
            previousSeq,
            lag: 0,
            generatedAt: typeof previous.generatedAt === 'string' ? previous.generatedAt : null,
            files: [],
          }
        }
        const generatedAt = previousSeq === lastSeq && typeof previous?.generatedAt === 'string' ? previous.generatedAt : now()
        // `invalid` is kept: a broken entity is a broken plan input, and plan.json names it.
        const { entities, invalid } = await scanEntities()
        const pick = (kind) => entities.filter((entity) => entity.fileKind === kind).map((entity) => entity.frontmatter)
        // THE ANALYSIS RECORD OWNS THE REQUIREMENT STATUS (ARCH-STATUS-1). The REQ mirror carries
        // a workflow status written at intake; reading that beside the record made the panel show
        // `deferred`/`proposed` for a requirement the record has proven. The index rows take the
        // record's status and deferral when the mirror names an analysisRef.
        const plan = await loadInitiatives(cwd)
        const analysisStatus = new Map()
        for (const record of Array.isArray(plan) ? plan : []) {
          for (const requirement of Array.isArray(record?.requirements) ? record.requirements : []) {
            if (requirement?.id === undefined) continue
            analysisStatus.set(String(record.id) + '#' + String(requirement.id), requirement)
          }
        }
        const reqs = pick('req').map((req) => {
          const ref = req?.analysisRef
          const owned = ref === null || typeof ref !== 'object' ? undefined : analysisStatus.get(String(ref.initiative ?? '') + '#' + String(ref.requirementId ?? ''))
          if (owned === undefined) return req
          return {
            ...req,
            status: String(owned.status ?? req.status),
            ...(owned.reason === undefined ? {} : { reason: owned.reason }),
            ...(owned.expiresAt === undefined ? {} : { expiresAt: owned.expiresAt }),
            ...(owned.ownerQuote === undefined ? {} : { ownerQuote: owned.ownerQuote }),
          }
        })
        const plans = entities.filter((entity) => entity.fileKind === 'plan').map((entity) => ({ ...entity.frontmatter, body: String(entity.body ?? '').trimEnd() }))
        const model = buildModel({ reqs, tasks: pick('task'), tests: pick('test'), decisions: pick('decision'), plans })
        // Stale links: a REQ whose incoming link hash no longer matches the target bytes.
        const staleIds = new Set()
        for (const entity of entities) {
          for (const link of Array.isArray(entity.frontmatter.links) ? entity.frontmatter.links : []) {
            const target = entities.find((candidate) => candidate.frontmatter.id === link.id)
            if (target !== undefined && link.hash !== sha256(target.text)) {
              staleIds.add(entity.fileKind === 'req' ? entity.frontmatter.id : link.id)
            }
          }
        }
        // The plan view reads the analysis records beside the journal: same renderer, same
        // manifest, one owner of state/views/.
        // The case library is the panel's third level: it lives in docs/cases/, so the caller
        // reads it once here (the renderer stays pure) and the index carries it in one file.
        const cases = await loadCases(cwd)
        // THE COVERAGE MATRIX is a fourth projection with its own inputs. collectCoverage reads
        // the same files again so it can date each byte (a same-size replacement must be a
        // different digest) and tell an incomplete input from a valid empty workspace.
        const collected = await collectCoverage(cwd)
        const coverage = coverageProjection(collected, { generatedAt })
        // ONE OWNER, ONE NUMBER. The debt is asked live from the Analysis Record; an absent
        // source (a composition without that plugin) leaves the key out of every projection,
        // and a failing source never blocks the state views.
        let debt
        if (typeof debtSource === 'function') {
          try {
            debt = await debtSource(cwd)
          } catch (error) {
            logger.warn?.(`project-state: debt source failed: ${error instanceof Error ? error.message : String(error)}`)
            debt = undefined
          }
        }
        // THE RUN vs THE INSTALLATION. The comparison is derived here, once, from this
        // process's own start event and the installer's record; the panel reads the answer
        // and never recomputes it.
        const drift = await computeDrift()
        // THE PLAN'S OWN COMPLETENESS. plan.json reads the analysis records, the cases and the
        // journal's entities. The coverage read is the one place that reports an unreadable
        // analysis or case file, and the entity scan reports a broken entity; an incomplete read
        // is named inside plan.json instead of rendering a smaller plan as a complete one.
        const tombstones = tombstoneSource.split('\n').filter((line) => line.trim() !== '').map((line) => { try { return JSON.parse(line) } catch { return null } }).filter(Boolean)
        const history = historyProjection({ events, tombstones, records: Array.isArray(plan) ? plan : [], lastSeq, sourceHash: tombstoneHash })
        const reviewView = reviewProjection(events, currentFiles, lastSeq)
        if (reviewView.document !== undefined) reviewView.document.sourceHash = reviewSourceHash
        const files = renderViews(model, {
          lastSeq, staleIds, plan, cases, generatedAt, debt, drift, coverage, docsRoot: cwd, history, review: reviewView.summary, reviews: reviewView.document,
          planInputs: coverage.inputs,
          events,
          planComplete: coverage.complete === true && invalid.length === 0,
          planProblems: [
            ...collected.problems,
            ...invalid.map((entry) => `${entry.rel}: ${String(entry.error ?? 'unreadable')}`),
          ],
        })
        // The number is current as of this write; the next change without a write is the
        // nearest deadline, and only that instant schedules another pass.
        scheduleDebtBoundary(debt)
        const viewsDir = join(root, VIEW_DIR)
        await mkdir(viewsDir, { recursive: true })
        // Remove a map subgraph whose REQ is gone, so a rename never leaves an orphan projection.
        try {
          for (const name of await readdir(join(viewsDir, 'map'))) {
            const rel = `map/${name}`
            if (files[rel] === undefined) await rm(join(viewsDir, name))
          }
        } catch {
          // No map directory yet.
        }
        const hashes = {}
        for (const [relPath, text] of Object.entries(files).sort(([a], [b]) => a.localeCompare(b))) {
          await mkdir(dirname(join(viewsDir, relPath)), { recursive: true })
          await writeFile(join(viewsDir, relPath), text, { encoding: 'utf8' })
          hashes[relPath] = sha256(text)
        }
        // `state/plan.yaml` is the plan summary the state feed puts in a new session's first
        // message; it lives at the state root, not under `state/views/`, because that is where
        // the feed reads it. Same pass, same `plan` input, same renderer as `plan.md`.
        const planYaml = renderPlanYaml(plan, model, cases)
        await writeFile(join(root, 'plan.yaml'), planYaml, { encoding: 'utf8' })
        const manifest = { schemaVersion: 1, files: hashes, stateFiles: { 'plan.yaml': sha256(planYaml) } }
        await writeFile(join(viewsDir, '.hashes.json'), `${JSON.stringify(manifest, null, 2)}\n`, { encoding: 'utf8' })
        // No journal event: a projection is derived, and appending one would move `lastSeq` on
        // every run — the digest would stop being byte-identical on unchanged state. The answer
        // names the revision the views now reflect and how far the previous index lagged behind.
        return {
          ok: true,
          fresh: false,
          wrote: true,
          journal: absent ? 'absent' : 'present',
          seq: lastSeq,
          previousSeq,
          lag: previousSeq === null ? null : lastSeq - previousSeq,
          generatedAt,
          files: Object.keys(hashes),
          digestBytes: Buffer.byteLength(files['digest.md'], 'utf8'),
        }
      } catch (error) {
        return fail('views_failed', error.message)
      }
    },

  }
}
