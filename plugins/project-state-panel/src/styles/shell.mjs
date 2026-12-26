/* The shell block of the panel stylesheet. */
export const SHELL = `/* ── Night desk shell: a navigation rail, the mode, and a persistent evidence rail ── */
.ps-top { background: var(--ps-surface); border-bottom-color: var(--ps-line); min-height: 52px; padding: 8px 16px; }
.ps-title { font-size: 18px; letter-spacing: -.015em; }
.ps-back { margin-right: 2px; }
.ps-windowgroup { display: inline-flex; align-items: center; gap: 2px; padding-left: 8px; border-left: 1px solid var(--ps-line); }
.ps-modebar { display: none; }
.ps-shell { flex: 1; min-height: 0; display: grid; grid-template-columns: 212px minmax(0, 1fr) 360px; }
.ps-shell.ps-no-rail { grid-template-columns: 212px minmax(0, 1fr); }
.ps-nav { min-width: 0; min-height: 0; overflow: auto; border-right: 1px solid var(--ps-line); background: var(--ps-paper); padding: 12px 10px; scrollbar-width: thin; }
.ps-navfilter { margin-top: 14px; }
.ps-nav .ps-kicker { margin: 0 0 7px; }
.ps-modes { display: flex; flex-direction: column; gap: 2px; }
.ps-mode { display: flex; align-items: center; width: 100%; min-height: 36px; border: 1px solid transparent; border-radius: 6px; background: transparent; color: var(--ps-muted); padding: 5px 8px; text-align: left; font: inherit; font-size: 12.5px; font-weight: 650; cursor: pointer; }
.ps-mode:hover { background: var(--ps-surface-2); color: var(--ps-ink); }
.ps-mode[aria-selected="true"] { background: var(--ps-surface-2); color: var(--ps-ink); border-color: var(--ps-line-strong); }
.ps-mode[aria-selected="true"]:before { content: ""; width: 2px; height: 16px; margin-right: 7px; background: var(--ps-type, var(--ps-accent)); }
.ps-navsec { margin-top: 18px; padding-top: 14px; border-top: 1px solid var(--ps-line); }
.ps-navsec .ps-muted, .ps-navsec p.muted { margin: 0; color: var(--ps-muted); font-size: 12px; line-height: 1.5; }
.ps-navfilter { border: 1px solid var(--ps-line); border-radius: 8px; background: var(--ps-surface); padding: 8px; }
.ps-navfilter .t { font-size: 12.5px; font-weight: 650; line-height: 1.35; margin: 6px 0; overflow-wrap: anywhere; }
.ps-navfilter .ps-meta { white-space: normal; display: block; margin-top: 4px; }
.ps-navfoot { margin-top: 18px; color: var(--ps-muted); font-size: 11px; line-height: 1.5; }
.ps-mail { display: inline-flex; align-items: center; gap: 4px; color: var(--ps-muted); font-size: 11px; }
.ps-rail { min-width: 0; min-height: 0; overflow: auto; border-left: 1px solid var(--ps-line); background: var(--ps-surface); padding: 14px 14px 24px; scrollbar-width: thin; }
.ps-rail > .ps-drawer { border: 0; background: transparent; padding: 0; min-height: 0; overflow: visible; }
.ps-rail .ps-meta, .ps-railreq .ps-meta { white-space: normal; }
.ps-railhead { display: flex; align-items: center; gap: 8px; margin: 0 0 10px; }
.ps-railhead .ps-kicker { margin: 0; }
.ps-railhead .ps-spacer { flex: 1; }
.ps-railreq { border-bottom: 1px solid var(--ps-line); padding-bottom: 10px; margin-bottom: 12px; }
.ps-railreq .t { font-size: 14px; font-weight: 650; line-height: 1.35; margin: 6px 0 0; overflow-wrap: anywhere; }
.ps-railsec { margin: 0 0 14px; }
.ps-railsec h3 { margin: 0 0 5px; font: 700 11px/1.4 var(--ps-sans, system-ui, sans-serif); letter-spacing: .1em; text-transform: uppercase; color: var(--ps-muted); }
.ps-evrow { display: flex; align-items: flex-start; gap: 6px; flex-wrap: wrap; padding: 6px 0; border-bottom: 1px solid var(--ps-line); }
.ps-evrow:last-child { border-bottom: 0; }
.ps-evrow .cmd { flex: 1 1 100%; min-width: 0; color: var(--ps-muted); font: 11px/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ps-evsum { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin: 0 0 12px; }
.ps-evsum .cell { border: 1px solid var(--ps-line); border-radius: 6px; background: var(--ps-surface-2); padding: 7px 8px; }
.ps-evsum .n { display: block; color: var(--ps-ink); font: 700 18px/1.1 var(--ps-sans, system-ui, sans-serif); font-variant-numeric: tabular-nums; }
.ps-evsum .l { display: block; color: var(--ps-muted); font-size: 11px; margin-top: 2px; }
.ps-railnote { margin: 12px 0 0; color: var(--ps-muted); font-size: 11.5px; line-height: 1.5; }
.ps-root .dmv {
  --dmv-surface: var(--ps-paper);
  --dmv-surface-2: var(--ps-surface);
  --dmv-surface-3: var(--ps-surface-2);
  --dmv-ink: var(--ps-ink);
  --dmv-muted: var(--ps-muted);
  --dmv-line: var(--ps-line);
  --dmv-line-strong: var(--ps-line-strong);
  --dmv-accent: var(--ps-accent);
  --dmv-accent-ink: var(--ps-paper);
  --dmv-ok: var(--ps-ok);
  --dmv-warn: var(--ps-warn);
  --dmv-danger: var(--ps-bad);
}
.ps-root .ps-status.info { color: var(--ps-info); }
.ps-root .ps-kicker { font-size: 11px; letter-spacing: .1em; }
.ps-root .ps-status { font-size: 11px; }
.ps-root .ps-col h2, .ps-root .ps-table th, .ps-root .ps-drawer h3, .ps-root .ps-sec h3 { font-size: 11px; }
.ps-root .ps-meta { font-size: 11px; }
.ps-root .ps-btn { background: var(--ps-surface-2); border-color: var(--ps-line-strong); }
.ps-root .ps-btn:hover { background: var(--ps-surface-3); }
.ps-root .ps-btn.small { min-height: 24px; }
.ps-root .ps-ro { background: color-mix(in srgb, var(--ps-ok) 10%, transparent); }
.ps-root .ps-chip { background: color-mix(in srgb, var(--ps-type) 18%, var(--ps-surface-2)); }
.ps-root .ps-chip:hover { background: color-mix(in srgb, var(--ps-type) 28%, var(--ps-surface-2)); }
.ps-root .ps-reqrow { background: var(--ps-surface-2); }
.ps-root .ps-reqrow.sel { background: color-mix(in srgb, var(--ps-accent) 8%, var(--ps-surface-2)); }
.ps-root .ps-col, .ps-root .ps-card, .ps-root .ps-table tbody tr:hover { background: var(--ps-surface-2); }
.ps-root .ps-card { background: var(--ps-surface); }
.ps-root .ps-pre { background: var(--ps-paper); }
@container (max-width: 1000px) {
  /* BOTH SPELLINGS: .ps-shell.ps-no-rail (two classes) beats a query's single .ps-shell rule
 whatever the order, so the narrow layout used to lose to the desktop grid and the content
 column stayed 308px wide at a 520px panel. */
  .ps-shell, .ps-shell.ps-no-rail { grid-template-columns: 196px minmax(0, 1fr); }
  .ps-rail { position: fixed; top: 0; right: 0; bottom: 0; width: min(420px, 94vw); max-height: none; overflow-y: auto; z-index: 30; border-left: 1px solid var(--ps-line); box-shadow: -8px 0 24px rgb(0 0 0 / 22%); }
}
@container (max-width: 760px) {
  .ps-shell, .ps-shell.ps-no-rail { grid-template-columns: minmax(0, 1fr); }
  .ps-nav { border-right: 0; border-bottom: 1px solid var(--ps-line); overflow: visible; }
  /* THE MODES WRAP, THEY DO NOT SCROLL OUT OF REACH. A horizontal strip hid "Plan" and
 "Documents" behind a scrollbar nobody saw; two short rows keep every mode visible. */
  .ps-modes { flex-direction: row; flex-wrap: wrap; overflow: visible; padding-bottom: 2px; }
  .ps-mode { flex: 0 0 auto; width: auto; }
  .ps-mode[aria-selected="true"]:before { display: none; }
  .ps-navsec, .ps-navfoot { display: none; }
  .ps-rail { width: min(420px, 100vw); }
}
/* ── the owner's Edit mode ──────────────────────────────────────────────────────────────
   The form is the drawer's third tab. A field the owner has taken over keeps a badge and a
   release action on the same row, so "why did my text not move?" is answered where it happened. */
.ps-edit-form { display: grid; gap: 10px; margin: 0 0 12px; }
.ps-edit-field { display: grid; gap: 3px; }
.ps-edit-field > .ps-edit-label { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: 11px; letter-spacing: .06em; text-transform: uppercase; color: var(--ps-muted); }
.ps-edit-field input[type="text"], .ps-edit-field input[type="number"], .ps-edit-field textarea, .ps-edit-field select {
  width: 100%; box-sizing: border-box; padding: 6px 8px; border-radius: 8px;
  border: 1px solid var(--ps-line); background: var(--ps-surface); color: var(--ps-ink);
  font: 12.5px/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
.ps-edit-field textarea { resize: vertical; min-height: 34px; }
.ps-edit-field input:focus-visible, .ps-edit-field textarea:focus-visible, .ps-edit-field select:focus-visible {
  outline: 2px solid var(--ps-accent); outline-offset: 1px;
}
.ps-edit-field .ps-edit-hint { color: var(--ps-muted); font-size: 11px; }
.ps-edit-field.manual > .ps-edit-label { color: var(--ps-ink); }
.ps-manual-badge { display: inline-flex; align-items: center; gap: 4px; padding: 0 6px; border-radius: 999px; font-size: 9.5px; letter-spacing: .04em; text-transform: none; border: 1px solid color-mix(in srgb, #FFB020 55%, var(--ps-line)); background: color-mix(in srgb, #FFB020 16%, transparent); color: var(--ps-ink); }
.ps-edit-actions { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin: 0 0 10px; }
.ps-edit-actions .ps-btn.primary { background: var(--ps-accent); border-color: var(--ps-accent); color: var(--ps-accent-ink, #fff); }
.ps-edit-note { border-radius: 8px; padding: 7px 9px; font-size: 11.5px; margin: 0 0 10px; border: 1px solid var(--ps-line); background: var(--ps-surface); }
.ps-edit-note.bad { border-color: color-mix(in srgb, var(--ps-bad) 55%, var(--ps-line)); color: var(--ps-bad); }
.ps-edit-note.ok { border-color: color-mix(in srgb, var(--ps-ok) 55%, var(--ps-line)); }
.ps-edit-readonly { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 2px 10px; font-size: 11px; color: var(--ps-muted); margin: 0; }
.ps-edit-readonly dt { white-space: nowrap; }
.ps-edit-readonly dd { margin: 0; overflow-wrap: anywhere; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }

`
