# @cc/dsh-read-once

A second read of the same text returns one line naming what the session already
received, instead of re-sending the file body on every later request.

A session that reads a file, thinks, and reads it again pays for the body twice; so
does a subagent that re-opens the file its brief named. Measured over the week
23-30.11.2026 on this deployment: 1 441 `read` calls, 951 of them of a path a read in
the same session had already returned, 7.3 MB of `read` output. The plugin remembers
the text each successful `read` returned, per session and per canonical path. The next
read with the same path and byte-identical content becomes:

```
[read-once] /home/you/workspace/src/app.ts (lines 1-200 of 200) was already read in this session; the body is not repeated. Full text: /home/you/workspace/.dsh/spill/read-once-9f2c41d7a0b3e518.txt
```

The first read is returned unchanged and only remembered: no file is written for a
read that never repeats. On a repeat the full text the model received the first time
is written **before** the line is returned, so the path in the line always holds the
whole text; reading it back is the ordinary recovery path.

## Seam

The listener is on `tools/post-execute`, the waterfall that may replace a successful
tool result's model-facing `content`. It awaits `next()` first, so a policy that
blocks the call, replaces its `value`, or replaces its `content` stays authoritative.
The Cordis event guide for this harness (waterfall - pipeline) makes `next()` mandatory
and the outermost return value the one that reaches the model; this listener follows
that contract and never short-circuits.

The row is mounted **after** `run-code-projection` in `profile/cordis.patch.yml`.
Listeners registered later sit inside the chain: this listener then sees the raw
`read` result and `run-code-projection` sees the one-line reference (too short to
project), so the two policies do not fight over the same result.

## Configuration

| key | default | meaning |
| --- | --- | --- |
| `enabled` | `true` | `false` registers no listener. |
| `maxEntries` | `64` | paths one session remembers, newest kept; the oldest is evicted beyond this. |
| `maxTextBytes` | `4194304` | a read result above this is not remembered (no reference would be safe to promise). |
| `spillDir` | `.dsh/spill` | directory under the session workspace for the full text; the same one `run-code-projection` uses. |

No text is cut: the replacement is one line and the full text is spilled whole, so the
plugin does not need `@deepseek-ai/dsh-output-retention` and does not import it.

## What is never touched

- any tool other than `read`;
- a failed result (`isError`), and a decision that blocks, replaces `value`, or already
  replaces `content`;
- an aborted call;
- a session with no workspace `cwd` (there is nowhere legitimate to put the full text);
- a `read` whose file lies inside `spillDir`, at any size: that is the recovery path the
  line names;
- the **first** read of a path, and any read whose content differs from the remembered
  text (the file changed, or another window was requested). That read is returned
  unchanged and becomes the new reference;
- content that already starts with `[read-once]` (idempotent).

## Failure containment

The spill file is written before the reference line is returned. If the write or
`mkdir` fails, the body is returned untouched and the failure is logged once per kind:
a line naming a file that does not exist would be worse than the repeat. The listener's
own work is wrapped; a reference failure can never turn a successful read into an error.

The session is the key: a `WeakMap` from the session object to its remembered paths,
so two sessions never share a reference and a finished session takes its entries with it.

## Proof

```
node plugins/read-once/proof/proof.mjs
```

It drives the plugin's real `tools/post-execute` listener against the result shape the
`read` tool produces (`path`, `offset`, `lines`, `totalLines`) in a temporary
workspace, and prints one row per check: the first read is unchanged and writes no
file; the second and third reads are one line; the file the line names holds exactly
the first text; a changed file, another window, another path, another session, an
error, a blocked or value-replacing decision, no workspace, a spill-file read and a
multi-block result are untouched; a read above `maxTextBytes` is not remembered; only
`maxEntries` paths are kept; a failed spill write leaves the body in place. Exit code 0
is the pass.

The proof is itself checked against the rule removed:

```
node plugins/read-once/proof/negative-control.mjs
```

It copies `read-once.mjs` into a scratch directory, replaces the one return that
substitutes the reference line with `return decision`, runs the same `proof.mjs`
against that copy, and requires a non-zero exit with the reference rows red. A
`negative-control.mjs` that runs green is a proof that cannot fail, so it exits 1.
