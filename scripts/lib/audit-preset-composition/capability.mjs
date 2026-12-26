/**
 * PURPOSE
 *   Capability fit: compare each preset's stated tasks with its allow list and measured calls.
 * INPUTS
 *   preset and its allow family rows, plus the per-preset measurements.
 * OUTPUTS
 *   The capability row for one preset.
 * KEYWORDS
 *   audit-preset-composition, capability, coverage, matrix
 */
// ── capability matrix: every task cites the sentence that implies it ─────────
// "playbook" is a short label of the preset's usual taskload, carried into the report and compared
// with nothing; the playbook block itself is the persona in profile/cordis.patch.yml.
// "persona" is a fragment of that prefix.
const MATRIX = {
  orchestrator: [
    { task: 'open, update and close a task', playbook: 'shapes the task, delegates, judges, closes', persona: 'Work flows through the taskboard: open the task', needs: ['task_create', 'task_update', 'task_close', 'task_get', 'task_list'] },
    { task: 'delegate with a self-contained brief', playbook: 'delegates', persona: 'delegate with a self-contained brief', needs: ['delegate_task', 'delegation_brief'] },
    { task: 'judge the evidence a child returned', playbook: 'judges', persona: 'then judge the result', needs: ['case_get', 'case_list', 'read'] },
    { task: 'edit a file itself', playbook: 'shapes the task', persona: 'you can create and edit files yourself', needs: ['write', 'edit', 'read', 'glob', 'grep'] },
    { task: 'web research for a decision', playbook: 'decides what should exist', persona: 'web research and the design-map tool', needs: ['web_search', 'web_fetch'] },
    { task: 'record and check the analysis record', playbook: 'the state register carries the reqIds', persona: 'The owner alone draws the system-design map', needs: ['analysis_upsert', 'analysis_check'] },
  ],
  architect: [
    { task: 'read only the named file or subsystem', playbook: 'decides what should exist, from given context', persona: 'read, grep, glob, outline on named files or a named subsystem', needs: ['read', 'grep', 'glob', 'outline'] },
    { task: 'delegate one gatherer instead of surveying', playbook: 'reading the repository on the expensive route instead of delegating one read', persona: 'delegate ONE GATHERER with delegate_task', needs: ['delegate_task'] },
    { task: 'record a design change in the design map', playbook: 'decides what should exist', persona: 'Record a design change in the design map with map_edit', needs: ['map_edit', 'map_read', 'map_render'] },
    { task: 'leave the decision on its task', playbook: 'decides what should exist', persona: 'answer in one text: the decision, why it is the right one', needs: ['task_note'] },
    { task: 'check a fact the repository cannot give', playbook: 'decides what should exist, from given context', persona: 'search the web (web_search/web_fetch) when the decision needs a fact', needs: ['web_search', 'web_fetch'] },
  ],
  ux: [
    { task: 'render, snapshot and screenshot a page in a real browser', playbook: 'designs and proves an interface', persona: 'Build and prove in a real browser with Playwright', needs: ['mcp__playwright__*'] },
    { task: 'run the accessibility and screenshot-diff drivers with node', playbook: 'no keyboard, console, axe or narrow layout', persona: 'pinned .tools libraries for accessibility audits (axe-core with playwright-core) and screenshot diffs (pixelmatch), run with node', needs: ['bash'] },
    { task: 'author the interface', playbook: 'designs and proves an interface', persona: 'designs and proves an interface', needs: ['write', 'edit'] },
    { task: 'read the code it is designing against', playbook: 'designs and proves an interface', persona: 'designs and proves an interface', needs: ['read', 'grep', 'glob', 'outline'] },
    { task: 'file the case library entry', playbook: 'the state matrix in a browser', persona: 'the state matrix in a browser', needs: ['case_record', 'case_list'] },
  ],
  presenter: [
    { task: 'author and render the deck or dashboard', playbook: 'makes an idea land for a non-specialist', persona: 'the kit presentation/dashboard tools', needs: ['presentation', 'dashboard', 'write', 'edit'] },
    { task: 'verify slide by slide in a browser', playbook: 'a deck that renders while one slide is blank, clipped', persona: 'Then verify in the browser: open the file, screenshot every slide, read the console, check the print view', needs: ['mcp__playwright__*', 'read_image'] },
    { task: 'run the renderer and a local server', playbook: 'makes an idea land', persona: 'Your tools: bash, the file tools', needs: ['bash', 'job_output'] },
    { task: 'collect references', playbook: 'makes an idea land', persona: 'web research for references', needs: ['web_search', 'web_fetch'] },
  ],
  backend: [
    { task: 'edit the implementation', playbook: 'implements the change', persona: 'implements the change', needs: ['write', 'edit'] },
    { task: 'run the build, the test and the pinned analysers', playbook: 'a green test on code nothing calls', persona: 'Your tools: bash plus the pinned depcruise, semgrep and oasdiff', needs: ['bash'] },
    { task: 'measure the case on the product', playbook: 'case_run on the product', persona: 'Run the product once at the boundary of the change and quote command, output and exit code', needs: ['case_run', 'case_record', 'case_get'] },
    { task: 'read the code around the change', playbook: 'implements the change', persona: 'implements the change', needs: ['read', 'grep', 'glob', 'outline'] },
    { task: 'report on its own task', playbook: 'implements the change', persona: 'implements the change', needs: ['task_get', 'task_note'] },
  ],
  research: [
    { task: 'search and fetch the web', playbook: 'finds what exists outside the repo', persona: 'Your tools: web_search/web_fetch', needs: ['web_search', 'web_fetch'] },
    { task: 'search the papers tools', playbook: 'finds what exists outside the repo', persona: 'the papers tools', needs: ['papers_search', 'papers_trending', 'papers_download'] },
    { task: 'read the repository and the source', playbook: 'finds what exists outside the repo', persona: 'read-only repository search', needs: ['read', 'grep', 'glob', 'outline'] },
    { task: 'write the ranked answer', playbook: 'finds what exists outside the repo', persona: 'Deliver a short ranked answer with URLs', needs: ['write'] },
  ],
  gatherer: [
    { task: 'run read-only commands', playbook: 'reads the current system and reports', persona: 'Run read-only commands only (git log, rg, wc, ls)', needs: ['bash'] },
    { task: 'read and search the code', playbook: 'reads the current system and reports', persona: 'the mechanism and call path', needs: ['read', 'grep', 'glob', 'outline'] },
    { task: 'return a cited report', playbook: 'file:line on every claim', persona: 'Return one compact report, not a transcript of your reading', needs: ['task_note'] },
  ],
  reviewer: [
    { task: 'run the change and the pinned diff/secrets/dependency tools', playbook: 'judges the change', persona: 'Your tools: bash plus the pinned difft, betterleaks and osv-scanner', needs: ['bash'] },
    { task: 'judge the case provenance', playbook: 'case_gate provenance; verdict per task', persona: 'the diff + a run', needs: ['case_gate', 'case_get', 'case_run'] },
    { task: 'read the diff and the code', playbook: 'judges the change', persona: 'Do not edit code; the orchestrator routes fixes', needs: ['read', 'grep', 'glob', 'outline'] },
    { task: 'report the verdict on the task', playbook: 'verdict per task', persona: 'the diff + a run', needs: ['task_get', 'task_note'] },
  ],
  critic: [
    { task: 'run the product and quote command, output and exit code', playbook: 'attacks a running behaviour', persona: 'the exact command, the fixture, the observed output or exit code', needs: ['bash'] },
    { task: 'read the code under attack', playbook: 'attacks a running behaviour', persona: 'find realistic, non-trivial inputs', needs: ['read', 'grep', 'glob', 'outline'] },
    { task: 'reproduce a rendered interface failure in the browser', playbook: 'attacks a running behaviour', persona: 'The Playwright browser is yours for reproducing a rendered failure', needs: ['mcp__playwright__*'] },
    { task: 'read and run the case library', playbook: 'attacks a running behaviour', persona: 'a finding without the exact command, fixture and smallest input', needs: ['case_get', 'case_list', 'case_run'] },
    { task: 'read a long negative run', playbook: 'attacks a running behaviour', persona: 'Track every background job id you start', needs: ['job_output'] },
    { task: 'report to the orchestrator', playbook: 'reports with severity, reproduction and the smallest failing case', persona: 'Report to the orchestrator with severity, reproduction', needs: ['task_note'] },
  ],
  tester: [
    { task: 'write the case and its driver', playbook: 'writes and measures acceptance cases', persona: 'Write the case and its driver under docs/cases/ or a test root', needs: ['write', 'edit', 'case_record'] },
    { task: 'measure a red against the wrong product and a green against the change', playbook: 'the red came from the driver own break, not from the wrong product', persona: 'Measure TWO runs, not one: the RED against the previous version', needs: ['case_run', 'bash'] },
    { task: 'gate the case on provenance', playbook: 'case_gate provenance and staleness', persona: 'the two runs', needs: ['case_gate', 'case_get'] },
    { task: 'read the product under test', playbook: 'writes and measures acceptance cases', persona: 'you never fix what you test', needs: ['read', 'grep', 'glob', 'outline'] },
    { task: 'list the cases so a new one is not a duplicate', playbook: 'writes and measures acceptance cases', persona: 'the case library', needs: ['case_list', 'case_get'] },
  ],
  docs: [
    { task: 'edit the documents', playbook: 'keeps documentation true', persona: 'delete or rewrite stale pages instead of adding another', needs: ['write', 'edit'] },
    { task: 'check links and run the doc gate', playbook: 'a command in the doc nobody ran', persona: 'Your tools: bash and the pinned lychee link/anchor checker; the kit own doc gate is make verify', needs: ['bash'] },
    { task: 'verify a cited link over the web', playbook: 'keeps documentation true', persona: 'refuse to produce documents nobody will read', needs: ['web_fetch', 'web_search'] },
    { task: 'read the code a page describes', playbook: 'a restatement of code', persona: 'prefer inline comments and the code itself', needs: ['read', 'grep', 'glob', 'outline'] },
    { task: 'file the intake case', playbook: 'keeps documentation true', persona: 'keeps documentation true', needs: ['case_record'] },
  ],
}

const FAMILY = { 'mcp__playwright__*': 24, 'mcp__godot__*': 30 }
const expands = (pattern, name) => (pattern.endsWith('*') ? name.startsWith(pattern.slice(0, -1)) : pattern === name)

export function capabilityOf(preset, families, perPreset) {
  const allow = (families[preset]?.allow ?? []).map((entry) => entry.name)
  const rows = MATRIX[preset] ?? []
  const granted = (need) => allow.some((entry) => expands(entry, need))
  const tasks = rows.map((row) => {
    const missing = row.needs.filter((need) => !granted(need))
    return { ...row, missing, ok: missing.length === 0 }
  })
  const covered = tasks.filter((row) => row.ok).length
  const calls = perPreset[preset]?.calls ?? {}
  const dead = []
  for (const entry of allow) {
    if (entry.endsWith('*')) {
      const used = Object.entries(calls).filter(([name]) => name.startsWith(entry.slice(0, -1))).reduce((total, pair) => total + pair[1], 0)
      dead.push({ name: entry, family: FAMILY[entry] ?? null, calls: used })
      continue
    }
    dead.push({ name: entry, family: 1, calls: calls[entry] ?? 0 })
  }
  const never = dead.filter((row) => row.calls === 0)
  return {
    tasks,
    coverage: tasks.length === 0 ? null : covered / tasks.length,
    gaps: tasks.flatMap((row) => row.missing.map((need) => ({ task: row.task, need, persona: row.persona }))),
    granted: allow.length,
    grantedNames: allow,
    dead,
    never,
    neverNamed: never.filter((row) => row.family === 1).map((row) => row.name),
    neverFamilyTools: never.filter((row) => (row.family ?? 1) > 1).reduce((total, row) => total + (row.family ?? 0), 0),
    used: dead.filter((row) => row.calls > 0).map((row) => row.name + ' x' + row.calls),
  }
}
