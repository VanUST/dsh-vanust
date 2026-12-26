/**
 * PURPOSE
 *   Keep rebuild inputs and generated-file exclusions in one place.
 * INPUTS
 *   Source directories, sibling imports, artifact names and override keys.
 * OUTPUTS
 *   Client build specifications and generated paths for size and economy checks.
 * KEYWORDS
 *   client bundles, portability, size, generated artifacts
 */
export const clientBundles = [
  {
    sourceDir: 'plugins/workspace-plan', envVar: 'DSH_WORKSPACE_PLAN_BUNDLE',
    imports: ['plugins/project-rules/client.js'],
    artifacts: ['client.js'],
  },
  {
    sourceDir: 'plugins/designmap', envVar: 'DSH_DESIGNMAP_BUNDLE',
    artifacts: ['dist/index.mjs', 'client.js'],
    imports: ['plugins/host-kit/lib/docs-handoff.mjs', 'plugins/host-kit/lib/docs-registry.mjs'],
  },
  {
    sourceDir: 'plugins/project-state-panel', envVar: 'DSH_PANEL_BUNDLE',
    artifacts: ['client.js'],
    imports: ['plugins/host-kit/lib/limit-options.mjs'],
  },
]

export const generatedClients = new Set([
  'plugins/taskboard/client.js',
  'plugins/test-cases/client.js',
  ...clientBundles.flatMap(({ sourceDir, artifacts }) => artifacts.map(file => sourceDir + '/' + file)),
])
