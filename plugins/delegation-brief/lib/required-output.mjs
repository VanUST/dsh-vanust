/**
 * PURPOSE
 *   One owner of the delegation brief's required-output form: the map preset → {artifact, *   sections} (10 child presets and the root row), the general form used when a preset is not in *   the map, and the render function both brief renderers call — `renderBrief` in *   plugins/orchestrator/orchestrator.mjs and `renderBrief` in lib/brief.mjs.
 *
 * WHY THE FORM IS DATA
 *   Eleven literal skeletons in the eleven personas are eleven owners of one form: they drift
 *   apart, and a change to the report shape has to be made eleven times. The brief already
 *   renders the required output and already knows the preset, so the shape lives here once and
 *   both renderers read it. The common part — proof by a run, and what the worker did NOT
 *   verify — stays in CHILD_POLICY (plugins/orchestrator/orchestrator.mjs); this module carries
 *   no acceptance prose, only the per-role section names and the general fallback.
 *
 * INPUTS
 *   A preset id (from ROLE_PRESETS in plugins/orchestrator/orchestrator.mjs) and nothing else.
 *
 * OUTPUTS
 *   `requiredOutputFor(preset)` → {artifact, sections, note?} or null.
 *   `requiredOutputSection(preset)` → the '## Required output' block (string), the role's
 *   sections or the general form; never throws on an unknown preset.
 *
 * BEHAVIOUR ON EDGE CASES
 *   - An unknown, absent or non-string preset renders the general form: a brief without sections
 *     is still a brief, and a missing map row is not an error.
 *   - The root row (orchestrator) has no sections: the root gets ROOT_POLICY, never a brief.
 *   - The map is data; the section strings are the owner's words and are rendered verbatim.
 *
 * KEYWORDS
 *   delegation brief, required output, preset, role contract, sections
 * ACCEPTS: R-BRIEFCTX
 * PROOF: node --test plugins/orchestrator/test/required-output.test.mjs
 */

/** The owner's table: preset → the artifact the role produces and the sections that prove it. */
export const REQUIRED_OUTPUT = {
  architect: {
    artifact: 'решение',
    sections: ['DECISION', 'WHY', 'PARTS THAT CHANGE', 'WHAT WOULD BREAK', 'MISSING FACTS', 'RECORD WRITTEN'],
  },
  ux: {
    artifact: 'доказанные состояния',
    sections: ['STATES PROVEN', 'A11Y', 'CONSOLE+NETWORK', 'SCREENSHOTS', 'NOT REACHED', 'CASE RECORDED'],
  },
  presenter: {
    artifact: 'файл-объяснение',
    sections: ['ARTIFACT PATH', 'STORYBOARD (anchor·change·caption)', 'NUMBERS→SOURCE', 'SLIDES SEEN', 'PRINT+NARROW', 'NOT VERIFIED'],
  },
  backend: {
    artifact: 'наименьший полный дифф',
    sections: ['CHANGE', 'CAUSE', 'PROOF (command·output·exit)', 'CASE (id·red·green)', 'ARCH-BLOCK', 'NOT VERIFIED'],
  },
  devops: {
    artifact: 'живой рантайм',
    sections: ['LANE (tasks a restart ends)', 'SNAPSHOT', 'CHANGE', 'LIVE VERSION (from outside)', 'PROOF', 'CLEANUP', 'NOT VERIFIED'],
  },
  research: {
    artifact: 'ранжированный список с цитатами',
    sections: ['QUESTION', 'RANKED OPTIONS (url·version·date·trade-off)', 'VERIFIED vs INFERRED', 'COULD NOT VERIFY', 'REPORT PATH'],
  },
  gatherer: {
    artifact: 'один цитируемый отчёт',
    sections: ['ENTRY POINT', 'CALL PATH', 'STATE OWNERS', 'DATA FLOW', 'INVARIANTS', 'WHERE THE CHANGE LANDS', 'WHAT BREAKS', 'UNKNOWNS'],
    note: 'каждая с `file:line`',
  },
  reviewer: {
    artifact: 'вердикт',
    sections: ['VERDICT (APPROVE|NITS|BLOCK)', 'FINDINGS (severity·file:line·repro·expected)', 'GATES RUN', 'NOT CHECKED'],
  },
  // THE ONE ACCEPTANCE SEAT (R-SEAT): the tester's case form and the critic's attack report in
  // one row. The measurement sections come first (the case and its two runs), then the finding the
  // seat reports when the product breaks - the critic's own words, kept verbatim.
  tester: {
    artifact: 'кейс, два прогона и воспроизводимый отказ',
    sections: [
      'CASE (id·failsWhen·trigger·oracle·realism)',
      'RED (wrong-product·cwd·command·exit)',
      'GREEN',
      'DEFECT→implementer',
      'NOT ENCODED',
      'FINDING (severity)',
      'REPRO (command·fixture·smallest input)',
      'OBSERVED',
      'COPY USED',
      'TRIED AND HELD',
      'UNTESTED',
    ],
  },
  docs: {
    artifact: 'исправленная дока',
    sections: ['CORRECTED (file·what was false)', 'DELETED', 'LINKS+COMMANDS RUN', 'DECISION RECORDED', 'NOT TOUCHED'],
  },
  // The eleventh row: the root is the reader of ROOT_POLICY, not the receiver of a brief. It is
  // kept here so the map names all eleven compositions, and it renders the general form.
  orchestrator: { artifact: '', sections: [] },
}

/**
 * The general form: the shape every brief has when the preset is unknown or has no row.
 * It is the brief's fallback, not the acceptance rule — the rule lives in CHILD_POLICY.
 */
export const OWNER_SUMMARY = 'OWNER SUMMARY (итог · что дальше · что нужно от владельца)'

export const GENERAL_REQUIRED_OUTPUT = [
  'Summary — at most ten lines, the outcome first.',
  'Evidence — the commands you ran, their output and exit codes, and the files you changed. A claim without evidence is not a result.',
  'What you skipped or could not verify.',
  'Risks or decisions the orchestrator must know.',
]

/** The map row for a preset, or null when the preset has no role sections. */
export function requiredOutputFor(preset) {
  if (typeof preset !== 'string' || preset.trim() === '') return null
  const row = REQUIRED_OUTPUT[preset.trim()]
  if (row === undefined || row.sections.length === 0) return null
  return row
}

/**
 * The '## Required output' block for a preset: the role's sections, else the general form.
 *
 * @param preset - The child's preset, or '' when the caller does not know it.
 * @returns The block text without a trailing newline.
 */
export function requiredOutputSection(preset) {
  const row = requiredOutputFor(preset)
  if (row !== null) {
    return `## Required output

${[OWNER_SUMMARY, ...row.sections].map((section) => '- ' + section).join('\n')}

${
      row.note === undefined ? '' : 'Note: ' + row.note
    }`.trimEnd()
  }
  if (row === null) return `## Required output

${GENERAL_REQUIRED_OUTPUT.map((entry, index) => `${index + 1}. ${entry}`).join('\n')}`
  const lines = ['## Required output', '', `Contract: ${row.artifact}. Report these sections, in this order:`, '']
  for (const section of row.sections) lines.push(`- ${section}`)
  if (typeof row.note === 'string' && row.note !== '') lines.push('', `Note: ${row.note}`)
  return lines.join('\n')
}
