---
name: "spliced-table-edit-duplicates-sections"
description: "Editing a large table/register file by script: an anchor that occurs twice splices the block twice and quietly doubles sections, so guard with a unique-id count before quoting numbers."
whenToUse: "Any scripted edit of a large markdown/CSV table document with sections, especially when the edit is anchored by text search."
metadata:
  evolvedFrom: "Session: docs/UI_FEATURE_REGISTER.md — an unanchored splice doubled §2 and §3 to 314 row lines; caught by the 167-unique-id check, restored from /tmp/reg.before12.md and re-applied with bounded anchors. Second occurrence of the same class in that file."
  evolvedAt: "2026-11-17T11:55:10.329Z"
---

# A spliced edit of a big table file duplicates whole sections silently

Use when editing a large register/table document (hundreds of rows, several sections) with a script that finds an anchor and splices text in.

## The trap

A splice anchored on a **sentence** that occurs twice inserts the block twice:

```python
i = text.index("## Summary")      # matches the first occurrence...
text = text[:i] + block + text[i:] # ...but a second match elsewhere doubles the section
```

The file still parses, the headings still look right, and the row count is the only thing that changed. Measured on a 167-row register: a splice doubled §2 and §3 into **314 row lines**, and every count quoted afterwards was wrong by an unknown amount.

## Procedure

1. **Snapshot before the edit** (`cp reg.md /tmp/reg.before.md`), and keep the broken intermediate if you want to diff it afterwards.
2. **Guard every quoted number with an identity check**, run immediately after the write and before quoting anything:
   ```python
   rows = parse_rows(text)
   assert len(rows) == len({r['id'] for r in rows}), "duplicate ids"
   assert sorted({r['status'] for r in rows}) <= known_statuses
   ```
   Duplicate ids are the cheapest signal that a block landed twice.
3. **Anchor on something unique**, not on a sentence you believe is unique: a heading with its exact number, a sentinel comment, or a unique row id plus a bounded window. Prefer bounded replacement of a known range over `index()` splicing.
4. **Re-derive the counts from the file after the write**, never carry them from the plan: parse the body, parse each table, and compare all of them plus any index/README that quotes the same string.
5. **If it duplicates**: restore the snapshot, re-apply with a bounded anchor, then re-run the identity check before repairing any prose that was written on top of the broken state.

## Why this is worth a guard

A duplicated section does not look broken — it looks longer. The damage surfaces later as a wrong number in a report, which is the kind of error this class of file exists to prevent.
