import { createToolsLifecycle } from './test-cases-tools-lifecycle.mjs'
import { createToolsRecord } from './test-cases-tools-record.mjs'
import { createToolsRun } from './test-cases-tools-run.mjs'
import { createToolsUpdate } from './test-cases-tools-update.mjs'

export function createTools(config = {}, env = {}) {
  const part0 = createToolsRecord({ config, env })
  const { knownPresets, mirror, dirFor, executor, record } = part0
  const part1 = createToolsUpdate({ config, env, dirFor, mirror, record })
  const { CASE_UPDATE_PARAMS, CASE_UPDATE_FIELDS, CASE_UPDATE_WRITTEN_FIELDS, repin, update } = part1
  const part2 = createToolsRun({ config, env, dirFor, executor, knownPresets, mirror, record })
  const { verify, run, suite, gate } = part2
  const part3 = createToolsLifecycle({ config, env, dirFor, gate, mirror, record, run })
  const { list, get, supersede, deprecate, drift, remove, mutate } = part3
  return { case_record: record, case_update: update, case_repin: repin, case_verify: verify, case_run: run, case_suite: suite, case_gate: gate, case_list: list, case_get: get, case_supersede: supersede, case_deprecate: deprecate, case_remove: remove, case_drift: drift, case_mutate: mutate }
}
