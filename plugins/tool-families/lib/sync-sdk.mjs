import { SDK_SECTION, sdkHeader } from './sdk.mjs'

/**
 * Install the short SDK section and the on-demand declaration tool for one agent.
 *
 * Only while the PTC executor owns this agent: its `sections` array is the registration
 * contract, so a native-executor preset pays nothing and gets no `sdk_api`. An agent-scoped
 * section shadows the preset's `tools:sdk`; an agent-scoped tool survives `tools.restrict`
 * by design, which is why the channel cannot be removed by a role's allow row.
 */
export function createSdkSync(SDK_TOOL_DEFINITION) {
  const sdkSeats = new WeakMap()
  const syncSdk = (agent) => {
    if (agent === undefined || agent === null) return
    const current = sdkSeats.get(agent)
    let ptc = false
    try {
      const executor = agent.ctx?.tools?.selectExecutor?.(agent)
      ptc = Array.isArray(executor?.sections) && executor.sections.some((section) => section?.name === SDK_SECTION)
    } catch {
      ptc = false
    }
    if (!ptc) {
      if (current !== undefined) {
        try {
          current.disposeTool?.()
        } catch {
          // Disposal is best-effort; the next step re-reads the executor anyway.
        }
        try {
          current.disposeSection?.()
        } catch {
          // Same.
        }
        sdkSeats.delete(agent)
      }
      return
    }
    if (current !== undefined) return
    let disposeSection
    try {
      const order = agent.ctx?.systemPrompt?.getSectionOrder?.('TOOLS_SDK') ?? 5000
      disposeSection = agent.ctx.systemPrompt.section({
        name: SDK_SECTION,
        order,
        interpolate: false,
        // Recomputed each assembly from the agent's own visible set: a preset switch or a
        // restriction changes the module list, and a project without the godot marker never
        // sees an `mcp__godot__` module.
        text: () => {
          try {
            return sdkHeader(agent.ctx.tools.definitions(agent))
          } catch {
            return ''
          }
        },
      })
      const disposeTool = agent.ctx.tools.register(SDK_TOOL_DEFINITION)
      sdkSeats.set(agent, { disposeSection, disposeTool })
    } catch {
      try {
        disposeSection?.()
      } catch {
        // Same.
      }
      // Leaving the generated section in place is the safe failure: declarations stay visible.
    }
  }
  return syncSdk
}
