// Keep the policy data separate from the services that act on it.
import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'

const local = '../../host-kit/lib/legacy-policy.mjs'
export const {
  ARCHITECT_ROOT_POLICY, BOARD_WIP_LIMIT, CHILD_ORCHESTRATOR_POLICY, CHILD_POLICY,
  LIMIT_OPTIONS, ROOT_COMMON_POLICY, ROOT_POLICY, SHARED_DOC_BLOCK,
} = createRequire(import.meta.url)(existsSync(new URL(local, import.meta.url))
  ? local : '@cc/dsh-host-kit/lib/legacy-policy.mjs')
