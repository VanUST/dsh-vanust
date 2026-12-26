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
]

export const generatedClients = new Set([
  ...clientBundles.flatMap(({ sourceDir, artifacts }) => artifacts.map(file => sourceDir + '/' + file)),
])
