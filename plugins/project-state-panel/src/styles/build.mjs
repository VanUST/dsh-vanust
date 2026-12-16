/* The build block of the panel stylesheet. */
export const BUILD = `/* ── the build line and the corner of B3-FIX ───────────────────────────────────────────── */
.ps-buildline { margin: 2px 0 0; font-size: 11.5px; color: var(--ps-muted); }
.ps-driftsec { margin: 4px 0 0; font-size: 11px; }
.ps-driftsec summary { cursor: pointer; color: var(--ps-muted); }
.ps-driftdl { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 3px 8px; margin: 5px 0 0; }
.ps-driftdl dt { color: var(--ps-muted); white-space: nowrap; }
.ps-driftdl dd { margin: 0; overflow-wrap: anywhere; }
.ps-driftchanges { margin: 0; padding-left: 14px; }
.ps-navcounts { margin: 4px 0 0; font-size: 11px; color: var(--ps-muted); }
.ps-count.build { color: var(--ps-muted); }


/* The Requirements and Plan screens keep the panel's pre-B3 rows (.ps-reqrow, .ps-plansec);
   only the shared toolbar and the plan action tag are new. */
/* ONE GRID AT THE TOP OF EVERY MODE (owner, 2026-12-10): the title on the left, the actions on
   the right, one baseline; the search takes the full width; the counter and the filters share
   the next line. The same paddings in Requirements, Plan and Tests. */
/* THE TITLE AND THE RIGHT CELL START AT THE SAME TOP, not at a shared baseline: the right cell
   is one line in Tests, two in Plan and a button row in Requirements, and a shared baseline pushed the
   title down by that difference (7 px in Tests, 13 in Plan). The two cells own their height. */
.ps-topline { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: start; gap: 2px 12px; margin: 0 0 4px; }
.ps-topline .ps-kicker { margin: 0; }
.ps-topline .ps-rowbtns { align-items: center; gap: 6px; margin: 0; }
.ps-toolbar { margin: 6px 0 6px; }
.ps-toolbar .ps-field { width: 100%; }
.ps-toolbar input[type="search"] { width: 100%; }
.ps-filterline { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 6px 12px; margin: 0 0 8px; }
.ps-filterline .ps-summary { margin: 0; }
.ps-filterline .ps-rowbtns { align-items: center; gap: 6px; margin: 0; }
.ps-reqbar { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: end; margin: 0 0 8px; }
.ps-search input { width: 200px; }
.ps-planaction { font-size: 10.5px; color: var(--ps-muted); white-space: nowrap; }
.ps-docs { max-width: 1100px; }
.ps-doclist { list-style: none; margin: 8px 0 0; padding: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; }
.ps-docrow { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr) minmax(0, 1fr); gap: 6px 20px; overflow-wrap: anywhere; align-items: center; width: 100%; border: 1px solid var(--ps-line); border-radius: 9px; background: var(--ps-surface-2); color: var(--ps-ink); padding: 14px 16px; font: inherit; text-align: left; cursor: pointer; }
.ps-docrow:hover { border-color: var(--ps-line-strong); }
.ps-docrow:focus-visible { outline: 2px solid var(--ps-accent); outline-offset: 1px; }
.ps-docrow.sel { border-color: var(--ps-accent); box-shadow: inset 3px 0 0 var(--ps-accent); }
.ps-docpath { font-size: 12px; overflow-wrap: anywhere; }
.ps-docdate, .ps-docsize, .ps-docnext, .ps-docowner { font-size: 13px; color: var(--ps-muted); font-variant-numeric: tabular-nums; }
.ps-docstale { justify-self: start; border: 1px dashed var(--ps-warn); color: var(--ps-warn); border-radius: 999px; padding: 0 6px; font-size: 10.5px; }
.ps-docview { margin-top: 14px; border: 1px solid var(--ps-line); border-radius: 10px; padding: 10px 12px; background: var(--ps-surface); }
.ps-docview-head { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
.ps-docview-head h3 { margin: 0; font-size: 13px; overflow-wrap: anywhere; flex: 1 1 320px; }
.ps-docview-head .ps-btn { margin-left: auto; }
.ps-docpre { max-height: 60vh; overflow: auto; margin: 10px 0 0; padding: 10px; border: 1px solid var(--ps-line); border-radius: 8px; background: var(--ps-surface-2); color: var(--ps-ink); white-space: pre-wrap; overflow-wrap: anywhere; font: 12px/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
@container (max-width: 900px) { .ps-docrow { grid-template-columns: minmax(0, 1fr); gap: 4px; } }

/* ---------- the prototype's shell ----------
   The prototype (prototypes/state/index.html) is a standalone page with global classes; the
   panel is a slot in the host, so the same structure wears the kit's ps- names and every rule
   stays under .ps-root. The rail, the hero, the state strip, the metric strip, the callout and
   the sheet keep the prototype's shapes and spacing; the mode screens inside .ps-main are the
   current rendering. */
.ps-root { --ps-rail: color-mix(in srgb, var(--ps-ink) 5%, var(--ps-paper)); --ps-mint: color-mix(in srgb, var(--ps-accent) 8%, var(--ps-paper)); --ps-radius: 9px; }
.ps-root .ps-nav { background: var(--ps-rail); padding: 22px 14px 14px; display: flex; flex-direction: column; }
.ps-brand { display: flex; align-items: center; gap: 10px; margin: 0 8px 22px; min-width: 0; }
.ps-brand .mark { width: 28px; height: 28px; border-radius: 8px; background: var(--ps-accent); color: var(--ps-accent-ink); display: grid; place-items: center; font-size: 11px; font-weight: 800; letter-spacing: .02em; flex: none; }
.ps-brand strong { display: block; font-size: 13px; line-height: 1.2; }
.ps-brand small { display: block; color: var(--ps-muted); font-size: 11px; }
.ps-navlabel { margin: 0 8px 8px; }
.ps-modes { gap: 4px; }
.ps-mode { display: flex; align-items: center; gap: 10px; padding: 9px 10px; min-height: 40px; border: 1px solid transparent; border-radius: 7px; font-size: 13px; font-weight: 600; text-align: left; }
.ps-mode:hover { background: var(--ps-surface-3); }
.ps-mode[aria-selected="true"] { background: var(--ps-mint); color: var(--ps-ink); border-color: var(--ps-line); font-weight: 700; box-shadow: none; }
.ps-navfoot { margin-top: auto; padding-top: 16px; border-top: 1px solid var(--ps-line); }
.ps-top { padding: 12px max(18px, 2.2vw); gap: 12px; }
.ps-appname { font-size: 13px; font-weight: 700; white-space: nowrap; }
.ps-theme { display: flex; align-items: center; gap: 6px; white-space: nowrap; }
.ps-theme select { font: inherit; font-size: 12px; border: 1px solid var(--ps-line); border-radius: 7px; background: var(--ps-surface-2); color: var(--ps-ink); padding: 3px 6px; }
.ps-main { padding: 26px max(20px, 2.6vw) 42px; }
.ps-hero { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; margin: 0 0 18px; }
.ps-hero h1 { font-size: clamp(1.55rem, 3vw, 2.05rem); line-height: 1.12; letter-spacing: -.04em; margin: 0; }
.ps-hero p { color: var(--ps-muted); max-width: 62ch; margin-top: 7px; }
.ps-hero-actions { padding-bottom: 2px; flex: none; }
.ps-btn.primary { background: var(--dsw-alias-button-primary-fill, var(--ps-accent)); border-color: var(--dsw-alias-button-primary-fill, var(--ps-accent)); color: var(--ps-accent-ink); }
.ps-btn.primary:hover { background: var(--ps-accent-hover); }
.ps-metric-links { display: flex; flex-wrap: wrap; gap: 6px 14px; font-size: 12px; }
.ps-metric-links .ps-metric-link { color: var(--ps-accent); }
.ps-state-strip { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin: 0 0 14px; color: var(--ps-muted); font-size: 12px; }
.ps-badge { display: inline-flex; align-items: center; gap: 4px; padding: 1px 7px; border-radius: 5px; background: var(--ps-surface-2); color: var(--ps-muted); font-size: 11px; font-weight: 650; }
.ps-badge.warn { background: color-mix(in srgb, var(--ps-warn) 12%, var(--ps-paper)); color: var(--ps-warn); }
.ps-metrics { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin: 0 0 20px; padding: 0; background: var(--ps-mint); border: 1px solid var(--ps-line); border-radius: var(--ps-radius); overflow: hidden; }
.ps-metric { padding: 12px 15px 14px; min-width: 0; }
.ps-metric + .ps-metric { border-left: 1px solid var(--ps-line); }
.ps-metric-label { display: block; font-size: 12px; font-weight: 650; }
.ps-metric-value { font-size: 1.5rem; line-height: 1.2; font-weight: 730; letter-spacing: -.03em; margin: 3px 0 2px; font-variant-numeric: tabular-nums; }
.ps-metrics progress { display: block; width: 100%; height: 5px; margin-top: 7px; accent-color: var(--ps-accent); }
.ps-callout { border: 1px solid var(--ps-line); background: var(--ps-surface-2); border-radius: 8px; padding: 10px 12px; margin: 0 0 14px; }
.ps-callout p + p { margin-top: 4px; }
.ps-callout.warn { background: color-mix(in srgb, var(--ps-warn) 10%, var(--ps-paper)); }
.ps-callout.bad { background: color-mix(in srgb, var(--ps-bad) 10%, var(--ps-paper)); color: var(--ps-bad); }
.ps-sheet-backdrop { position: fixed; inset: 0; z-index: 70; display: grid; place-items: center; padding: 24px; background: rgba(0, 0, 0, .38); }
.ps-sheet { width: min(560px, 100%); max-height: min(88vh, 760px); overflow: auto; background: var(--ps-paper); color: var(--ps-ink); border: 1px solid var(--ps-line); border-radius: 12px; box-shadow: 0 18px 48px rgba(0, 0, 0, .32); }
.ps-sheet-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; padding: 14px 16px 10px; border-bottom: 1px solid var(--ps-line); }
.ps-sheet-head h2 { margin: 2px 0 0; font-size: 1.15rem; }
.ps-sheet-body { display: grid; gap: 12px; padding: 14px 16px 16px; }
.ps-field { display: grid; gap: 5px; font-size: 12px; font-weight: 650; }
.ps-field select, .ps-field textarea { font: inherit; font-weight: 400; font-size: 13px; border: 1px solid var(--ps-line); border-radius: 7px; background: var(--ps-surface-2); color: var(--ps-ink); padding: 6px 8px; width: 100%; }
.ps-field textarea { resize: vertical; min-height: 58px; }
.ps-sheet-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 2px; }
@container (max-width: 760px) {
  .ps-hero { align-items: flex-start; flex-direction: column; gap: 10px; }
  .ps-metrics { grid-template-columns: minmax(0, 1fr); }
  .ps-metric + .ps-metric { border-left: 0; border-top: 1px solid var(--ps-line); }
  .ps-main { padding: 18px 14px 30px; }
  .ps-sheet-backdrop { padding: 10px; }
}



`
