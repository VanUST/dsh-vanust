# @cc/dsh-host-kit

The one host adapter the kit plugins share. It is an UNMOUNTED library: no loader row, no
service, no tool. The caller passes its context (services) in. It also owns the human-layer
check `humanFieldProblem(human, cwd)` and its `HUMAN_*` / `humanExplained` helpers, using
the bundled `language-rules.json`.

The library also exports standalone modules at `@cc/dsh-host-kit/lib/*.mjs`.
`docs-registry` reads the document registry, `docs-handoff` prepares the overview and document
exports, and `format` and `merge` handle the original ledger format. `legacy-policy` holds static
prompt text. The panel imports only the four labels in `limit-options`. Importing these modules does
not activate a DSH service. The old project-state entry points forward to these same functions.

```js
import { presetOf, installPresetGate, surfaceAllows, workingDir, humanFieldProblem } from '@cc/dsh-host-kit'

const preset = presetOf(agent, ctx)             // toolFamilies -> agentPresets -> header -> undefined
const allowed = surfaceAllows(agent, 'bash', ctx) // toolFamilies.allows !== false -> true
const cwd = workingDir(agent)                   // header.cwd -> process.cwd()
const human = humanFieldProblem(payload.human, cwd) // shared human layer validation

installPresetGate(ctx, {
  tools: [tool],                                // array, or function(preset) -> array
  allows: (preset) => presets.includes(preset),
  onRegister: (agent, preset) => {},
})
```

## The nine old variants

| Old copy | Preset resolution | Difference the copy carried | Why it existed | Winner |
|---|---|---|---|---|
| `role-model` (exported `presetOf(ctx, agent)`) | toolFamilies -> agentPresets -> header | none; the canonical shape | the policy owner's resolution | **wins**; its export stays as a wrapper for the test that calls it |
| `papers` | toolFamilies -> agentPresets -> header | trims every id | defensive about YAML spacing | same result after trim; one trim in the adapter |
| `codex-signin` | toolFamilies -> agentPresets -> header | trims, loop form | same defensive trim | same result |
| `rtk` | toolFamilies -> agentPresets -> header | no trim | author trusted the id | trim is a no-op for valid ids |
| `godot-mcp` | toolFamilies -> agentPresets -> header | no trim | same | same |
| `test-cases` | toolFamilies -> agentPresets -> header | trims; `workingDir` used `??` | copied helper | adapter's non-empty check is the stricter edge |
| `outline` | toolFamilies -> header | **omits the agentPresets projection** | written before mid-life selection | **canonical wins**: a seat selected after creation now resolves. Edge-case change, named in the W5 report |
| `proof-guard` | toolFamilies -> header | omits the projection; trims; falls back to `''` | policy-only consumer | canonical wins; `undefined` and `''` are both "no row" for its policy lookup |
| `delegation-brief` | toolFamilies -> header | omits the projection | same | canonical wins; same edge-case change |

`surfaceAllows` and `workingDir` had one shape each in every copy; the only difference was
`test-cases`' `??` fallback, which admitted an empty cwd. The adapter's non-empty check is the
single rule. `installPresetGate` existed twice (`papers` with unused `toolsFor`/`onInstalled`,
`codex-signin` with the preset-selected override); the adapter is the codex shape with `tools`
also accepting the papers function form. One variant (`presentation`) also filtered
every tool through `surfaceAllows` before registering; the adapter does **not** filter, because the
paper tools are not named in the policy rows and filtering would remove working tools. The current
profile allows `dashboard` and `presentation` by name, so dropping that extra filter
changes nothing there; a composition that denies them would now register them, which is the one
gate difference this consolidation does not preserve.
