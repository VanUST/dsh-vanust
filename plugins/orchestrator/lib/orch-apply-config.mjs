import { computeChangeClass } from './orch-policy.mjs'

export function createApplyConfig(ctx, config) {
  // ONE CLASSIFIER FOR DELEGATION AND CLOSE (ARCH-LANE-1 / B20): the taskboard reads this
  // service at close instead of keeping a second list of contract/data paths.
  try {
    ctx.provide('changeClass', { classify: (input) => computeChangeClass(input) })
  } catch {
    // A composition without provide (a proof harness) still gets the delegation gate below.
  }
  const provider = typeof config.provider === 'string' && config.provider !== '' ? config.provider : 'spawn'
  const childProvider = typeof config.childProvider === 'string' && config.childProvider !== '' ? config.childProvider : 'deepseek-official'
  const childModel = typeof config.childModel === 'string' && config.childModel !== '' ? config.childModel : 'deepseek-flash'
  const maxBriefChars = Number.isSafeInteger(config.maxBriefChars) && config.maxBriefChars > 0 ? config.maxBriefChars : 20000
  const promptSections = config.promptSections !== false
  return { provider, childProvider, childModel, maxBriefChars, promptSections }
}
