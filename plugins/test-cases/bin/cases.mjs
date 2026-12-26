#!/usr/bin/env node
/**
 * PURPOSE
 *   Run the case library from a terminal: the same runner and the same decision logic the host
 *   tool `case_run` uses, without a harness. This is the `make cases` entry and the CI hook, and
 *   it is also how a benchmark case is measured once and then gated.
 *
 * INPUTS
 *   cases list  [--status <s>] [--tag <t>] [--automated] [--json]
 *   cases run   --id <case> [--runs 1..5] [--timeout <ms>] [--set-baseline] [--commit <sha>]
 *               [--red --control <name>] [--json]
 *   cases suite [--tag <t>] [--kind <k>] [--status <s>] [--runs 1..5] [--timeout <ms>] [--json]
 *   cases gate  (--task <taskId> | --id <case>) [--implementer <preset>] [--json]
 *   cases audit [--json]
 *   cases deprecate --id <case> --reason <text> [--json]
 *   Common: --workspace <dir> (default: cwd), --dir <library> (default: docs/cases).
 *
 *   `deprecate` is the retirement path outside the tool runtime: it takes the case id and a
 *   required reason, moves the case to deprecated with the reason in its history, and keeps its
 *   steps. It refuses an unknown id (CASE_NOT_FOUND), a missing reason (INVALID_CASE) and an
 *   already-retired case (CASE_CLOSED) by name, exit 2, exactly as `case_deprecate` does.
 *   And it mirrors the retirement into the workspace register through the SAME `mirrorCase` the
 *   host tool calls (opening the state core as scripts/state-merge.mjs does), so the TEST row and
 *   the snapshot figure follow from the shell too; a workspace without a reachable `state/`
 *   ledger still retires the case and prints `board: not updated (...)`.
 *
 *   `gate` reads the SAME acceptance rule as the host `case_gate` and the taskboard's close
 *   (lib/acceptance.mjs). Independence is judged against the preset that did the work, so a
 *   terminal caller must name it with `--implementer`; without it every acceptance case is
 *   refused as IMPLEMENTER_UNKNOWN rather than passing because nothing was compared.
 * OUTPUTS
 *   Human text or JSON on stdout. Exit 0 = the case/suite/gate is green; 1 = ran but not green;
 *   2 = a refusal (bad id, not automated, no red control, a write failure). `audit` is the
 *   read-only listing of the queue: it writes nothing and exits 0 even when every group is full.
 * KEYWORDS
 *   case runner CLI, make cases, suite report, task gate, measured evidence
 * ACCEPTS: R-CHAIN
 * PROOF: node scripts/chain-proof.mjs
 */

import { Refusal } from '../lib/store.mjs'
import { options, fail, usage } from './cli-context.mjs'
import { commandList, commandAudit, commandDeprecate, commandRun, commandRetry, commandSuite, commandGate } from './commands.mjs'

const command = options._[0]
try {
  if (command === 'list') commandList()
  else if (command === 'audit') commandAudit()
  else if (command === 'deprecate') await commandDeprecate()
  else if (command === 'run') await commandRun()
  else if (command === 'suite') await commandSuite()
  else if (command === 'case-retry') await commandRetry()
  else if (command === 'gate') commandGate()
  else { process.stderr.write(`${usage()}\n`); process.exit(2) }
} catch (error) {
  fail(error instanceof Refusal ? error.code : 'failed', String(error?.message ?? error))
}
