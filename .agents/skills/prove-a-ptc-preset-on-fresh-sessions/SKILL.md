---
name: "prove-a-ptc-preset-on-fresh-sessions"
description: "Prove a DSH agent preset switched to PTC (tool-executor-ptc) on fresh sessions of a second server: build the id-targeted overlay mechanically, create blank sessions with the preset selected, and prove run_code + ptc-dispatch from the session log."
metadata:
  evolvedFrom: "task-mwkk3shd-vpgj4y (PTC волна 1: gatherer and reviewer on :3081), 2026-11-17, reports/ptc-wave1/"
  evolvedAt: "2026-11-17T10:43:25.491Z"
---

# Prove a PTC preset on fresh sessions of a second server

Use when a preset gained `tool-executor-ptc` in the kit patch and you must prove it without
touching the live server. Complements `dsh-second-server-plugin-proof` (which covers packing,
the loader id rules and browser cleanup); this one covers the PTC-specific parts.

**A resumed session cannot be switched native→ptc**: the provider rejects the first request with
`INVALID_REQUEST: tools: at least one tool must have defer_loading=false`. Only sessions CREATED
under the preset count as proof. Do not flip a preset that an existing role session resumes into.

## 1. The overlay must target the installed row by id, not insert a second preset

The installed profile already contains `- id: preset-gatherer` / `- id: preset-reviewer`, so an
`- insert:` block would add a duplicate id. A non-insert patch entry does the right thing:
`dsh-app-boot`'s `applyPatches` finds the entry by id and assigns each override key onto it
(`target[key] = value`), so the row's `config` is REPLACED wholesale.

Build it mechanically — never retype the preset:

```bash
SRC=profile/cordis.patch.yml
G=$(grep -n '^    - id: preset-gatherer$' $SRC | cut -d: -f1)
R=$(grep -n '^    # ── reviewer:'      $SRC | cut -d: -f1)
S=$(grep -n '^    - id: preset-reviewer$' $SRC | cut -d: -f1)
E=$(grep -n '^    # ── critic:'        $SRC | cut -d: -f1)
{ echo '# generated'; sed -n "$G,$((R-1))p" $SRC | sed 's/^    //'
  echo;                sed -n "$S,$((E-1))p" $SRC | sed 's/^    //'; } > /tmp/ptc-overlay.yml
```

Prove the copy is byte-identical: re-extract, de-indent, `diff` against the overlay body — empty
diff is the evidence. Then `dsh --profile web --patch /tmp/ptc-overlay.yml --dump-config` and check
per preset, not globally: `tool-executor-ptc` inside the two preset blocks, absent from
`preset-orchestrator` / `preset-research` / the others, and the HOST row `- id: tool-executor-ptc`
still `disabled: true` (the kit base bundle ships it disabled; `ptc-runtime` is mounted at host).

## 2. Boot, then create sessions with the preset selected

```
DSH_HOME=$HOME/.npm/dsh nohup dsh --profile web --patch /tmp/ptc-overlay.yml \
  --port 3081 --no-open > /tmp/dsh-3081.log 2>&1 &
grep -o 'http://127.0.0.1:3081/?token=[A-Za-z0-9_-]*' /tmp/dsh-3081.log
```

The preset can be chosen only while the session is EMPTY ("blank"): the client controller calls
`agentPresets.select(sessionId, presetId)` and the seat is the button in the conversation hero
(`conversation.hero.agentPreset`, `button[aria-haspopup="menu"][aria-expanded]`). The menu lists
the custom presets by their DISPLAY NAME (`Context gatherer`, `Reviewer`, `Backend`), not by id.

Playwright, per preset: `New session` → click the seat → click the `menuitem` whose text is the
display name → assert the seat label changed → type the task into the composer
(`textarea, [contenteditable="true"]`, `keyboard.insertText`) → `Enter`. Navigating away is safe:
the turn runs server-side. Write the task text so the answer is checkable by a command you will
run yourself.

## 3. Prove from the journal, not from the UI

`$DSH_HOME/sessions/<workspace-slug>/<session-id>/session.v4.jsonl.zstd`, decode with the CLI
`zstd -dc` (all frames; Node's one-shot decoder returns only the first frame).

- `agent-preset/selected` → `data.agentPreset`: the preset that was actually applied.
- `request/header` → `data.header.tools[]`: must be exactly `["run_code"]` for a PTC session;
  a native preset shows dozens and no `run_code`.
- `system/message` → `data.message.content[].text`: contains the `## Writing code for run_code`
  section and `interface ToolArgsMap` (`SDK bindings: [grep -o]`). Host-mounted families
  (`mcp__playwright__*`, `hindsight_*`, `task_*`, …) also appear there — they register at the host
  and are visible to every preset, so report them as measured state, not as a defect of the change.
- `tool/ptc-dispatch` / `tool/ptc-dispatch-start`: the nested calls, with `parentCallId`/`subCallId`
  like `call_…:ptc:1` and the real `name`.
- Completion: `turn/end`; absence of `INVALID_REQUEST` and `CODE_RUN_FAILED` — count them in the raw
  text rather than trusting the UI's "Completed in Ns".

Copy the zstd logs into `reports/<task>/sessions/<id>/` BEFORE deleting the session dirs, and keep
a decoded `session.jsonl` beside them.

## 4. Traps that cost a retry

- **`pkill -f 'port 3081'` kills your own shell**: the shell's own command line contains the
  pattern. Kill by pid from `/proc/<pid>/cmdline`, or use `pgrep -f` first and `kill <pid>`.
- `comm -13` between `ls -td` (mtime order) and `sort` reports everything as new. Identify fresh
  session dirs with `find … -mmin -N`, not with a sorted-list diff.
- The `dsh` wrapper refuses a kit update while `:3080` runs ("kit update skipped") — harmless noise
  in the log; the token URL is the readiness signal, not that line.
- A "New session" click on a page that already shows a blank session may reuse it; identify the
  session by `agent-preset/selected` in the log, never by click order.
- The SDK declaration list also contains tools the preset does NOT mount (`write`/`edit` are
  absent when `tool-fs` is configured `write: false, edit: false`) — check the preset's own tools
  by name rather than asserting "all preset tools present" from a substring.

## 5. Leave the machine as found

Stop the second server, delete the probe session dirs under the workspace slug (the copied logs
stay in `reports/`), re-check that `:3080` still listens and that the installed profile's mtime and
the kit patch's sha256 did not change, and name any process your probe left behind (an orphan
`hindsight` worker, for example) instead of killing a shared service.
