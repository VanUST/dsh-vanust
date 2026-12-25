# @cc/dsh-role-model

Give one role its own model route, and a fallback for a machine that cannot serve that route.

The deployment has one default model (`@deepseek-ai/dsh-agent-default-model`), so a role that must
run on an expensive model was re-routed by hand in every session, and an unavailable provider or an
exhausted subscription took the whole turn down. This plugin holds the rule instead:

- **before a fresh session's first request** it selects the route the machine can actually serve:
  the rule's primary when its provider has a credential record, the rule's fallback when it does
  not (`agent/created` is the last point where a selection reaches the FIRST request). A provider
  whose record is absent cannot authenticate, and the harness retries a failed request with the
  step's fixed selection, so a switch after the failure cannot rescue the turn.
- **when the provider reports the quota is gone, or the route cannot serve anything at all**
  (no provider configuration, a missing or refused credential) it selects the role's fallback for
  the NEXT turn (`agent/request-error`), and the current turn fails with the provider's error:
  the harness retries the step with its fixed `decision.selection`, so claiming a retry would only
  repeat the same failed attempt (measured 2026-12-01: the second attempt re-ran the failed route
  and the child's turn ended `PI_AI_ERROR`).
- **a delegated child keeps the route its delegation chose, unless that route is the rule's own
  unusable primary.** The plugin publishes `startRouteFor(preset)`, which `delegate_task` asks
  for when the orchestrator named no provider/model: it answers the primary, or the fallback with
  `source: 'role-fallback'` and `cause: 'provider-unavailable'` when the primary's provider has
  no credential record. `primaryRouteFor(preset)` stays as the rule as written. An explicit
  choice from the orchestrator always wins, and the rule at `agent/created` never re-selects over
  a child's explicit route.

A route rewritten on `agent/request` would throw: this harness freezes the step's route and rejects
a different one. That is why the plugin uses `agent.model.select()`, which records a durable
`model/selection` event, and never the request waterfall.

## Config

```yaml
- id: role-model
  name: '@cc/dsh-role-model'
  config:
    quotaCodes: [QUOTA, ACCOUNT_QUOTA]   # default; RATE_LIMIT stays with the harness retry policy
    roles:
      architect:
        provider: openai-codex
        model: gpt-6.2-astra
        reasoningEffort: high
        fallback:
          provider: deepseek-official
          model: deepseek-flash
          reasoningEffort: max
```

| Field | Meaning |
|---|---|
| `blockCodexFast` | Enabled in the kit. Reject Fast / Ultrafast on `openai-codex` for any role, including manually selected routes and auxiliary requests. Other providers are unaffected. |
| `roles.<preset>` | The preset id whose sessions get this rule. A preset without a rule keeps the deployment default. |
| `roles.<preset>.provider` / `.model` | Required pair; a half-rule is dropped with one warning. |
| `roles.<preset>.reasoningEffort` | Optional; omit to let the adapter resolve its default. |
| `roles.<preset>.fallback` | Optional second route: the start route when the primary's provider has no credential record, and the next-turn route after a quota or unavailability failure. A role without it never switches. |
| `quotaCodes` | Failure codes that mean "out of quota". Default `QUOTA` and `ACCOUNT_QUOTA` — the provider-neutral codes `dsh-llm` assigns through `isQuotaExceededError()`. |
| `unavailableCodes` | Failure codes that mean the route cannot serve the request at all. Default `PI_AI_ERROR`, `MISSING_CREDENTIAL`, `INVALID_CREDENTIAL`, `AUTH`, `NO_CREDENTIAL_STORE`. A matching failure takes the same one-way fallback as a quota failure, so a provider with no grant is a logged fallback route instead of a dead child. |

## When the rule does not apply

- A session that **already sent a request** keeps its route: a resumed chat is not re-routed by a
  server restart.
- A **delegated child** keeps the route its delegation chose (explicit, else the role's route via
  `startRouteFor`, else the configured child route). The one exception: a child created on the
  rule's own primary whose provider has no credential record is moved to the rule's fallback before
  its first request; an explicit route of the caller's is never replaced.
- A `model/selection` event recorded **since the plugin loaded** wins: the human's pick is not
  undone.
- Switching the preset inside a running session does not re-route it. The session was created on
  another preset, and the first request has already fixed its route — pick the model in the
  composer, or start the chat on the role's preset.
- Only **one switch per agent**: a provider that fails every route cannot loop the step, whether
  it reports quota or unavailability. The second failure is terminal and fails with the provider's
  own error.

## Cost note

The fallback is meant to be the cheap deployment default. Setting a fallback that is also
expensive, or leaving a role without one, is a spending decision, not a safety net.
