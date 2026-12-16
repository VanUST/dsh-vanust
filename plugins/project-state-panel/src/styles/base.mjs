/* The base block of the panel stylesheet. */
export const BASE = `.ps-root {
  /* The panel owns no palette of its own: every surface, label, border and state colour is
 a shell alias token, so the same rules follow the light and the dark theme. Entity
 accents (TYPE_COLOR: REQ/TASK/TEST/DEC) stay semantic and are deliberately not themed.
 State colours are mixed with the theme ink so a saturated token keeps a readable text
 contrast on both backgrounds instead of being used raw. */
  --ps-paper: var(--dsw-alias-bg-base);
  --ps-surface: var(--dsw-alias-bg-layer-1);
  --ps-surface-2: color-mix(in srgb, var(--dsw-alias-label-primary) 4%, var(--dsw-alias-bg-base));
  --ps-surface-3: color-mix(in srgb, var(--dsw-alias-label-primary) 8%, var(--dsw-alias-bg-base));
  --ps-open: #93C5FD;
  /* THE TWO SMALL-TEXT INKS. --ps-open and --ps-ok stay the accent colours for dots, borders and
 card edges, where no contrast minimum applies; as 10.5-11 px text they read at 1.8:1 and
 4.3:1 on the light theme (axe: color-contrast). Each ink is the same colour mixed with the
 theme ink, so it darkens on light and lightens on dark and keeps following the shell theme
 instead of pinning a hex. */
  --ps-open-ink: color-mix(in srgb, var(--ps-open) 50%, var(--ps-ink));
  --ps-violet-ink: color-mix(in srgb, var(--ps-violet) 50%, var(--ps-ink));
  --ps-ok-ink: color-mix(in srgb, var(--ps-ok) 85%, var(--ps-ink));
  --ps-violet: #C4B5FD;
  --ps-ink: var(--dsw-alias-label-primary);
  --ps-muted: var(--dsw-alias-label-secondary);
  /* THE TRACK IS A TOKEN, not a mix picked for one theme: 45 % ink on the light surface, 30 % on
 the dark one, so the 3:1 floor holds after a theme swap. */
  --ps-track: color-mix(in srgb, var(--ps-ink) 50%, var(--ps-surface));
  --ps-line: var(--dsw-alias-border-l1);
  --ps-line-strong: var(--dsw-alias-border-l2);
  --ps-accent: var(--dsw-alias-brand-primary);
  --ps-accent-hover: var(--dsw-alias-button-primary-hover);
  --ps-accent-ink: var(--dsw-alias-label-primary-inverted);
  --ps-ok: color-mix(in srgb, var(--dsw-alias-state-success-primary) 62%, var(--dsw-alias-label-primary));
  --ps-warn: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 50%, var(--dsw-alias-label-primary));
  --ps-bad: color-mix(in srgb, var(--dsw-alias-state-error-primary) 78%, var(--dsw-alias-label-primary));
  --ps-info: color-mix(in srgb, var(--dsw-alias-state-business-primary) 68%, var(--dsw-alias-label-primary));
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: var(--ps-paper);
  color: var(--ps-ink);
  font-family: inherit; font-size: 13.5px; line-height: 1.45;
  container-type: inline-size;
}
.ps-root * { box-sizing: border-box; }
.ps-root :focus-visible { outline: 2px solid var(--ps-accent); outline-offset: 2px; border-radius: 4px; }
/* ONE ROW. The header used to wrap and push "Refresh views" onto a second line at 1000px;
   the title truncates instead and the buttons keep their place at the right. */
.ps-top { display: flex; align-items: center; gap: 10px; padding: 10px 14px; border-bottom: 1px solid var(--ps-line); flex: none; flex-wrap: nowrap; min-height: 48px; min-width: 0; }
.ps-title { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ps-title { font-size: 16px; font-weight: 700; letter-spacing: -.01em; margin: 0; }
.ps-modebar { display: inline-flex; align-items: center; gap: 2px; padding: 2px; border: 1px solid var(--ps-line); border-radius: 8px; background: var(--ps-surface-2); }
.ps-mode { border: 0; background: transparent; color: var(--ps-muted); border-radius: 6px; padding: 4px 9px; font: inherit; font-size: 12px; font-weight: 650; cursor: pointer; white-space: nowrap; }
.ps-mode[aria-selected="true"] { background: var(--ps-surface); color: var(--ps-ink); box-shadow: 0 0 0 1px var(--ps-line); }
.ps-mode:focus-visible { outline: 2px solid var(--ps-accent); outline-offset: 1px; }
.ps-spacer { flex: 1; }
.ps-ro { display: inline-flex; align-items: center; gap: 5px; border: 1px solid color-mix(in srgb, var(--ps-ok) 38%, var(--ps-line)); background: color-mix(in srgb, var(--ps-ok) 8%, transparent); color: var(--ps-ok-ink); border-radius: 999px; padding: 2px 8px; font-size: 10.5px; font-weight: 700; white-space: nowrap; }
.ps-ro:before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.ps-meta { color: var(--ps-muted); font-size: 11px; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
.ps-counts { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.ps-count { display: inline-flex; align-items: center; gap: 4px; color: var(--ps-muted); font-size: 11px; white-space: nowrap; }
.ps-count b { color: var(--ps-ink); font-variant-numeric: tabular-nums; }
  .ps-count.debt { border: 0; background: transparent; padding: 0; font: inherit; color: var(--ps-muted); cursor: pointer; }
  .ps-count.debt b { color: var(--ps-ink); text-decoration: underline; text-decoration-style: dotted; text-underline-offset: 2px; }
  .ps-count.debt:hover b, .ps-count.debt:focus-visible b { text-decoration-style: solid; }
  .ps-debt { position: fixed; inset: 0; z-index: 60; display: grid; place-items: center; padding: 24px; background: rgba(0, 0, 0, .35); }
  .ps-debtcard { width: min(760px, 100%); max-height: min(80vh, 720px); overflow: auto; background: var(--ps-surface-1, var(--ps-surface-2)); border: 1px solid var(--ps-line); border-radius: 10px; padding: 16px 18px 22px; box-shadow: 0 18px 48px rgba(0, 0, 0, .3); }
  .ps-debtcard h2 { font-size: 16px; margin: 0 0 4px; }
  .ps-debtcard ul { list-style: none; margin: 12px 0 0; padding: 0; display: grid; gap: 10px; }
  .ps-debtcard li { border-top: 1px solid var(--ps-line); padding-top: 10px; }
  .ps-debtcard li:first-child { border-top: 0; padding-top: 0; }
  .ps-debtrow { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
  .ps-debttext { margin: 3px 0 0; color: var(--ps-muted); }
.ps-dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; flex: none; }
.ps-btn { display: inline-flex; align-items: center; gap: 5px; border: 1px solid var(--ps-line); background: var(--ps-surface-2); color: var(--ps-ink); border-radius: 7px; padding: 4px 9px; font: inherit; font-size: 12px; font-weight: 650; cursor: pointer; white-space: nowrap; }
.ps-btn:hover { background: var(--ps-surface-3); }
.ps-btn:focus-visible { outline: 2px solid var(--ps-accent); outline-offset: 1px; }
.ps-btn.small { min-height: 24px; padding: 3px 7px; font-size: 11px; font-weight: 600; }
.ps-btn.icon { min-width: 24px; min-height: 24px; padding: 3px 7px; font-size: 13px; line-height: 1.2; }
.ps-filterbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 7px 14px; border-bottom: 1px solid var(--ps-line); background: color-mix(in srgb, var(--ps-accent) 6%, var(--ps-surface)); flex: none; font-size: 11.5px; }
.ps-filterbar b { font-weight: 700; }
.ps-filterbar .ps-gap { margin-left: 0; }
.ps-body { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr); }
.ps-body.with-drawer { grid-template-columns: minmax(0, 1fr) 390px; }
.ps-main { min-width: 0; min-height: 0; overflow-y: auto; overflow-x: hidden; padding: 12px 14px 28px; scrollbar-width: thin; }
.ps-drawer { border-left: 1px solid var(--ps-line); background: var(--ps-surface-2); min-height: 0; overflow: auto; padding: 12px 14px 28px; scrollbar-width: thin; }
@container (max-width: 760px) {
  .ps-body.with-drawer { grid-template-columns: minmax(0, 1fr); }
  .ps-drawer { border-left: 0; border-top: 1px solid var(--ps-line); max-height: 55vh; }
  .ps-top { align-items: flex-start; }
}
.ps-kicker { font-size: 10px; letter-spacing: .12em; text-transform: uppercase; color: var(--ps-muted); font-weight: 700; margin: 0 0 3px; }
.ps-h2 { font-size: 14px; line-height: 1.3; margin: 0 0 6px; overflow-wrap: anywhere; }
.ps-chip { display: inline-flex; align-items: center; gap: 5px; max-width: 100%; min-height: 24px; border: 1px solid color-mix(in srgb, var(--ps-type) 55%, var(--ps-line)); background: color-mix(in srgb, var(--ps-type) 15%, var(--ps-surface)); color: var(--ps-ink); border-radius: 6px; padding: 3px 6px 3px 4px; font: 11px/1.55 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-weight: 650; cursor: pointer; }
.ps-chip .mark { width: 7px; height: 7px; flex: none; background: var(--ps-type); }
.ps-chip code { font: inherit; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ps-chip.static { cursor: default; }
.ps-chip:hover { background: color-mix(in srgb, var(--ps-type) 24%, var(--ps-surface)); }
.ps-chip:focus-visible { outline: 2px solid var(--ps-accent); outline-offset: 1px; }
.ps-chip.evidence { border-style: dashed; }
.ps-status { display: inline-flex; align-items: center; gap: 4px; border: 1px solid var(--ps-line); border-radius: 999px; padding: 1px 7px; font-size: 10.5px; font-weight: 650; color: var(--ps-muted); background: var(--ps-surface); white-space: nowrap; }
.ps-status.ok { color: var(--ps-ok); border-color: color-mix(in srgb, var(--ps-ok) 35%, var(--ps-line)); background: color-mix(in srgb, var(--ps-ok) 8%, transparent); }
.ps-status.bad { color: var(--ps-bad); border-color: color-mix(in srgb, var(--ps-bad) 35%, var(--ps-line)); background: color-mix(in srgb, var(--ps-bad) 8%, transparent); }
.ps-status.warn { color: var(--ps-warn); border-color: color-mix(in srgb, var(--ps-warn) 35%, var(--ps-line)); background: color-mix(in srgb, var(--ps-warn) 8%, transparent); }
.ps-status.info { color: var(--ps-accent); border-color: color-mix(in srgb, var(--ps-accent) 35%, var(--ps-line)); background: color-mix(in srgb, var(--ps-accent) 8%, transparent); }
.ps-status.muted { color: var(--ps-muted); border-style: dashed; }
.ps-status.open { color: var(--ps-open-ink); border-color: color-mix(in srgb, var(--ps-open) 40%, var(--ps-line)); background: color-mix(in srgb, var(--ps-open) 10%, transparent); }
.ps-status.proposed { color: var(--ps-violet-ink); border-color: color-mix(in srgb, var(--ps-violet) 40%, var(--ps-line)); background: color-mix(in srgb, var(--ps-violet) 10%, transparent); }
.ps-status.unverified { color: var(--ps-open-ink); border-color: color-mix(in srgb, var(--ps-open) 40%, var(--ps-line)); background: color-mix(in srgb, var(--ps-open) 10%, transparent); }
.ps-status.active, .ps-status.running { color: var(--ps-accent); border-color: color-mix(in srgb, var(--ps-accent) 45%, var(--ps-line)); background: color-mix(in srgb, var(--ps-accent) 12%, transparent); }
.ps-status.review, .ps-status.stale { color: var(--ps-warn); border-color: color-mix(in srgb, var(--ps-warn) 45%, var(--ps-line)); background: color-mix(in srgb, var(--ps-warn) 10%, transparent); }
.ps-status.blocked, .ps-status.failing, .ps-status.rejected { color: var(--ps-bad); border-color: color-mix(in srgb, var(--ps-bad) 45%, var(--ps-line)); background: color-mix(in srgb, var(--ps-bad) 10%, transparent); }
.ps-status.done, .ps-status.verified, .ps-status.accepted { color: var(--ps-ok-ink); border-color: color-mix(in srgb, var(--ps-ok) 45%, var(--ps-line)); background: color-mix(in srgb, var(--ps-ok) 10%, transparent); }
.ps-status.cancelled, .ps-status.superseded, .ps-status.dropped { color: var(--ps-muted); border-style: dashed; }
.ps-gap { display: inline-flex; align-items: center; gap: 4px; min-height: 24px; border: 1px dashed color-mix(in srgb, var(--ps-warn) 55%, var(--ps-line)); background: color-mix(in srgb, var(--ps-warn) 6%, transparent); color: var(--ps-ink); border-radius: 6px; padding: 3px 6px; font: 11px/1.55 inherit; font-weight: 600; cursor: pointer; }
.ps-gap:before { content: "△"; color: var(--ps-warn); font-size: 10px; }
.ps-gap:hover { background: color-mix(in srgb, var(--ps-warn) 12%, transparent); }
.ps-gap.static { cursor: default; }
/* THE REQUIREMENT CARD, from the approved prototype: title and id, the status/tier/debt chips
   with the meta line, and what the owner needs. Requirements and the Plan groups share it. */
.ps-reqlist { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.ps-reqrow { display: block; width: 100%; box-sizing: border-box; text-align: left; border: 1px solid var(--ps-line); background: var(--ps-surface-2); border-radius: 10px; padding: 10px 12px; color: inherit; font: inherit; cursor: pointer; }
.ps-reqrow:hover { border-color: var(--ps-line-strong); }
.ps-reqrow:focus-visible { outline: 2px solid var(--ps-accent); outline-offset: 1px; }
.ps-reqrow.sel { border-color: var(--ps-accent); box-shadow: inset 3px 0 0 var(--ps-accent); }
.ps-reqline1 { display: flex; gap: 10px; align-items: baseline; flex-wrap: wrap; }
.ps-reqtitle { font-weight: 600; font-size: 15px; line-height: 1.35; overflow-wrap: anywhere; }
.ps-reqid { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; color: var(--ps-muted); }
.ps-reqline2 { display: flex; gap: 7px; flex-wrap: wrap; align-items: center; margin-top: 6px; font-size: 12px; color: var(--ps-muted); }
.ps-reqsep { color: var(--ps-line-strong); }
.ps-reqneed { display: block; margin-top: 7px; font-size: 13px; line-height: 1.4; color: var(--ps-ink); }
.ps-reqneed b { font-weight: 600; }
.ps-criteria { margin: 6px 0 0; padding: 0 0 0 18px; color: var(--ps-muted); font-size: 12px; }
/* The basis and the case's limit are read in place: the owner's own words as a quote, and the
   document/section as a definition list, like every other fact on the card. */
.ps-quote { margin: 8px 0 0; padding: 6px 10px; border-left: 3px solid var(--ps-line-strong); color: var(--ps-muted); font-size: 12.5px; line-height: 1.45; overflow-wrap: anywhere; }
.ps-basis dd, .ps-caselimit dd { overflow-wrap: anywhere; }
.ps-caselimit { margin-top: 10px; }
.ps-caselimit h4 { margin: 0 0 4px; font-size: 12px; color: var(--ps-muted); }
.ps-whyunverified { border: 1px solid color-mix(in srgb, var(--ps-warn) 45%, var(--ps-line)); background: color-mix(in srgb, var(--ps-warn) 10%, transparent); border-radius: 8px; padding: 6px 9px; white-space: normal; overflow-wrap: anywhere; }
.ps-criteria li { margin: 1px 0; }
.ps-rowmeta { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; margin-top: 5px; }
/* THE BOARD WRAPS INSTEAD OF SCROLLING SIDEWAYS. Six fixed 186px columns only fit a wide
   window, so a narrower panel cut the last ones off. A grid of at least 210px columns fills the
   width it is given and puts the rest on the next row. */
.ps-board { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 8px; align-items: start; }
.ps-col { min-width: 0; border: 1px solid var(--ps-line); border-radius: 10px; background: var(--ps-surface-2); padding: 8px; min-height: 120px; }
.ps-col h2 { display: flex; align-items: center; gap: 6px; margin: 0 0 7px; font-size: 10px; letter-spacing: .08em; text-transform: uppercase; color: var(--ps-muted); font-weight: 700; }
.ps-col h2:before { content: ""; width: 7px; height: 7px; border-radius: 50%; flex: none; background: var(--ps-line-strong); }
.ps-col[data-status="open"] h2:before { background: var(--ps-open); }
.ps-col[data-status="active"] h2:before { background: var(--ps-accent); }
.ps-col[data-status="review"] h2:before { background: var(--ps-warn); }
.ps-col[data-status="blocked"] h2:before { background: var(--ps-bad); }
.ps-col[data-status="done"] h2:before { background: var(--ps-ok); }
.ps-col h2 .n { margin-left: auto; color: var(--ps-muted); font-weight: 500; letter-spacing: 0; font-variant-numeric: tabular-nums; }
.ps-card { display: block; width: 100%; text-align: left; border: 1px solid var(--ps-line); border-left: 3px solid var(--ps-line); background: var(--ps-surface); border-radius: 8px; padding: 7px 8px; margin: 0 0 6px; font: inherit; color: inherit; cursor: pointer; }
.ps-card[data-status="open"] { border-left-color: var(--ps-open); }
.ps-card[data-status="active"] { border-left-color: var(--ps-accent); }
.ps-card[data-status="review"] { border-left-color: var(--ps-warn); }
.ps-card[data-status="blocked"] { border-left-color: var(--ps-bad); }
.ps-card[data-status="done"] { border-left-color: var(--ps-ok); }
.ps-card[data-status="cancelled"] { border-left-color: var(--ps-muted); }
.ps-card:hover { background: var(--ps-surface-3); }
.ps-card .ps-cardopen { display: block; width: 100%; text-align: left; border: 0; background: transparent; color: inherit; font: inherit; padding: 0; cursor: pointer; }
.ps-card .ps-cardopen:focus-visible { outline: 2px solid var(--ps-accent); outline-offset: 2px; border-radius: 4px; }
.ps-cardfoot { display: flex; align-items: center; margin-top: 5px; }
/* THE BADGE IS THE SELECT: a native dropdown wearing the status chip, with a CSS caret. */
.ps-statuswrap { position: relative; display: inline-flex; align-items: center; }
.ps-statuswrap::after { content: "▾"; position: absolute; right: 5px; pointer-events: none; font-size: 9px; line-height: 1; color: var(--ps-muted); }
.ps-status.ps-statusselect { display: inline-block; appearance: none; -webkit-appearance: none; padding: 1px 16px 1px 7px; line-height: 1.6; cursor: pointer; font-family: inherit; /* THE STATUS CHIP IS A NATIVE SELECT, and its popup is drawn by the browser: a translucent
   chip background left the option list on the default WHITE sheet while the option text
   inherited the status colour (amber/green), which is the unreadable white-on-yellow the
   owner reported. An opaque surface plus explicit option colours keep the list inside the
   theme; the status colour stays in the chip's own text and border. */
  background: var(--ps-surface); }
.ps-status.ps-statusselect:disabled { cursor: progress; opacity: .7; }
.ps-status.ps-statusselect option { background-color: var(--ps-surface); color: var(--ps-ink); }
.ps-statuscontrol { display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.ps-input { border: 1px solid var(--ps-line); background: var(--ps-surface); color: var(--ps-ink); border-radius: 6px; padding: 3px 6px; font: inherit; font-size: 12px; width: 100%; }
.ps-input:focus-visible { outline: 2px solid var(--ps-accent); outline-offset: 1px; }
.ps-reason { width: 170px; font-size: 11px; padding: 2px 6px; }
.ps-notice { border: 1px solid var(--ps-line); border-radius: 8px; padding: 6px 9px; margin-bottom: 10px; font-size: 12px; line-height: 1.4; }
.ps-notice.ok { border-color: color-mix(in srgb, var(--ps-ok) 45%, var(--ps-line)); background: color-mix(in srgb, var(--ps-ok) 10%, transparent); color: var(--ps-ok-ink); }
.ps-notice.bad { border-color: color-mix(in srgb, var(--ps-bad) 45%, var(--ps-line)); background: color-mix(in srgb, var(--ps-bad) 10%, transparent); color: var(--ps-bad); }
.ps-notice code { font-weight: 700; }
/* A RESULT IS ANNOUNCED OVER THE PAGE, NOT INSERTED INTO IT. The status notice used to be
   laid out in the header stack: every row of the board moved down while the panel was
   answering, which the owner read as the list jumping. It is a fixed-position toast now, so
   the rows keep their place. A read in flight draws no line of its own: that line is gone by
   the owner's word, and the rows must not move while the panel answers. */
.ps-toast { position: fixed; right: 16px; bottom: 16px; z-index: 30; max-width: min(520px, calc(100vw - 340px)); margin: 0; box-shadow: 0 8px 24px color-mix(in srgb, var(--ps-ink) 18%, transparent); }
.ps-card .t { font-size: 12.4px; font-weight: 650; line-height: 1.3; overflow-wrap: anywhere; }
.ps-card .m { display: flex; gap: 4px; flex-wrap: wrap; align-items: center; margin-top: 5px; }
.ps-card .none { color: var(--ps-muted); font-size: 11px; }
.ps-table { width: 100%; border-collapse: collapse; table-layout: fixed; }
.ps-table th { white-space: nowrap; overflow-wrap: normal; text-align: left; font-size: 10px; letter-spacing: .08em; text-transform: uppercase; color: var(--ps-muted); font-weight: 700; padding: 6px 8px; border-bottom: 1px solid var(--ps-line); }
.ps-table td { padding: 7px 8px; border-bottom: 1px solid var(--ps-line); vertical-align: top; font-size: 12px; overflow-wrap: anywhere; }
.ps-table tbody tr { cursor: pointer; }
.ps-table tbody tr:hover { background: var(--ps-surface-2); }
.ps-table tbody tr:focus-visible { outline: 2px solid var(--ps-accent); outline-offset: -2px; }
.ps-table .nowrap { white-space: nowrap; }
.ps-table th:nth-child(1), .ps-table td:nth-child(1) { width: 37%; }
.ps-table th:nth-child(2), .ps-table td:nth-child(2) { width: 25%; }
.ps-table th:nth-child(3), .ps-table td:nth-child(3) { width: 16%; }
.ps-table th:nth-child(4), .ps-table td:nth-child(4) { width: 22%; }
.ps-tablewrap { overflow-x: auto; max-width: 100%; width: 100%; overscroll-behavior-x: contain; }
.ps-tablewrap:focus-visible { outline: 2px solid var(--ps-accent); outline-offset: 2px; }
/* The coverage matrix is wide by nature: the scroll is on its own wrapper and the table keeps
   eight readable columns. The fingerprint is a full 64-hex string, wrapped rather than cut. */
.ps-table.ps-coverage-table { table-layout: auto; min-width: 1040px; }
.ps-table.ps-coverage-table th:nth-child(n), .ps-table.ps-coverage-table td:nth-child(n) { width: auto; }
.ps-table.ps-coverage-table td[data-field="fingerprint"] { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 10px; overflow-wrap: anywhere; }
.ps-table.ps-coverage-table tbody tr, .ps-table.ps-unresolved-table tbody tr { cursor: default; }
/* THE TESTS TABLE: five fixed columns, a button in every sortable header (W3C APG sortable
   table), and the edit action in its own narrow column. The two secondary columns drop out by
   container width, so the table never needs a horizontal scroll. */
.ps-table.ps-tests { table-layout: fixed; width: 100%; }
.ps-table.ps-tests th:nth-child(1), .ps-table.ps-tests td:nth-child(1) { width: auto; }
.ps-table.ps-tests th:nth-child(2), .ps-table.ps-tests td:nth-child(2) { width: 136px; }
.ps-table.ps-tests th:nth-child(3), .ps-table.ps-tests td:nth-child(3) { width: 104px; }
.ps-table.ps-tests th:nth-child(4), .ps-table.ps-tests td:nth-child(4) { width: 92px; }
.ps-table.ps-tests th:nth-child(5), .ps-table.ps-tests td:nth-child(5) { width: 62px; }
.ps-sorthead { display: inline-flex; align-items: center; gap: 4px; border: 0; background: transparent; color: inherit; font: inherit; letter-spacing: inherit; text-transform: inherit; padding: 0; cursor: pointer; }
.ps-sorthead:hover, .ps-sorthead.on { color: var(--ps-ink); }
.ps-sorthead:focus-visible { outline: 2px solid var(--ps-accent); outline-offset: 2px; border-radius: 3px; }
.ps-sortmark { opacity: .55; font-size: 10px; }
.ps-sorthead.on .ps-sortmark { opacity: 1; }
.ps-table.ps-tests .ps-rowaction { text-align: right; white-space: nowrap; }
.ps-table .ps-gap { font-size: 10.5px; padding: 2px 5px; white-space: nowrap; }
.ps-table.ps-tests .ps-command code { display: block; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
@container (max-width: 620px) {
  .ps-table.ps-tests .ps-col-updated { display: none; }
  .ps-table.ps-tests th:nth-child(2), .ps-table.ps-tests td:nth-child(2) { width: 120px; }
}
.ps-table.ps-unresolved-table { table-layout: auto; min-width: 360px; }
.ps-table.ps-unresolved-table th:nth-child(n), .ps-table.ps-unresolved-table td:nth-child(n) { width: auto; }
.ps-coverage-region + .ps-coverage-region { margin-top: 18px; }
.ps-sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
.ps-planh { margin: 2px 0 6px; font-size: 16px; line-height: 1.3; }
.ps-plansec { margin: 16px 0 0; }
.ps-plansec h3 { margin: 0 0 6px; }
.ps-planlist { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
.ps-planlist li { border-bottom: 1px solid var(--ps-line); padding-bottom: 6px; }
/* THE PLAN READS AS THREE LEVELS: a card (initiative), a row (requirement), a monospace line
   (case). Rhythm is 8 px; metadata is smaller and dimmer than the title it sits under. */
.ps-plan { display: grid; gap: 8px; align-content: start; }
.ps-planlead { margin: 0 0 8px; }
.ps-igrid { display: grid; gap: 8px; }
.ps-icard { border: 1px solid var(--ps-line); border-radius: 10px; background: var(--ps-surface); padding: 12px 12px 8px; display: grid; gap: 8px; }
.ps-ititle { margin: 0; font-size: 14px; line-height: 1.4; font-weight: 650; white-space: normal; overflow-wrap: anywhere; }
.ps-imetro { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.ps-iid { font-size: 10.5px; color: var(--ps-muted); }
.ps-iprog { display: flex; align-items: center; gap: 8px; }
.ps-iprog-n { font-size: 15px; font-variant-numeric: tabular-nums; letter-spacing: -.01em; }
.ps-bar { flex: 1; max-width: 220px; height: 6px; border-radius: 999px; background: var(--ps-surface-3); overflow: hidden; }
.ps-bar i { display: block; height: 100%; background: var(--ps-accent); border-radius: 999px; }
.ps-ibtn { justify-self: start; border: 1px solid var(--ps-line); background: var(--ps-surface-2); color: var(--ps-ink); border-radius: 8px; padding: 4px 10px; min-height: 28px; font: inherit; font-size: 11.5px; cursor: pointer; }
.ps-ibtn:hover { background: var(--ps-surface-3); }
.ps-ibody { display: grid; gap: 8px; padding-top: 8px; border-top: 1px solid var(--ps-line); }
.ps-rrow { border-bottom: 1px solid var(--ps-line); }
.ps-rbtn { display: block; width: 100%; text-align: left; border: 0; background: transparent; color: inherit; font: inherit; padding: 8px 4px; cursor: pointer; border-radius: 6px; }
.ps-rbtn:hover { background: var(--ps-surface-2); }
.ps-rtitle { display: block; font-size: 12.5px; line-height: 1.45; white-space: normal; overflow-wrap: anywhere; }
.ps-rmeta { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 6px; margin-top: 5px; }
.ps-rid { font-size: 10.5px; color: var(--ps-muted); }
.ps-countchip { border: 1px solid var(--ps-line); border-radius: 999px; padding: 0 6px; font-size: 10.5px; line-height: 1.5; color: var(--ps-muted); }
.ps-noproof { font-size: 10.5px; font-weight: 650; color: var(--ps-bad); }

/* THE TWO PANES: a table of contents that scrolls on its own and one initiative to read. */
.ps-crumbs { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 8px; margin: 0 0 8px; font-size: 11.5px; color: var(--ps-muted); }
.ps-crumb { border: 0; background: transparent; color: var(--ps-ink); font: inherit; font-size: 11.5px; padding: 2px 4px; border-radius: 6px; cursor: pointer; text-align: left; white-space: normal; }
.ps-crumb:hover { background: var(--ps-surface-2); }
.ps-crumb-current { font-size: 11.5px; color: var(--ps-ink); }
/* BALANCE: the table of contents takes at least 45 % of the frame; the content gets the rest
   with a floor wide enough to wrap text, never to clip it. */
.ps-navframe { display: grid; grid-template-columns: minmax(220px, 47fr) minmax(320px, 53fr); gap: 12px; height: min(72vh, 760px); min-height: 320px; min-width: 0; }
.ps-navpane { min-width: 0; min-height: 0; display: grid; grid-template-rows: auto minmax(0, 1fr); gap: 4px; }
.ps-sortbar { display: flex; flex-wrap: wrap; gap: 2px 4px; align-items: center; }
.ps-sortbtn { border: 1px solid transparent; background: transparent; color: var(--ps-muted); font: inherit; font-size: 10.5px; padding: 2px 6px; border-radius: 999px; cursor: pointer; }
.ps-sortbtn:hover { background: var(--ps-surface-2); color: var(--ps-ink); }
.ps-sortbtn.on { border-color: var(--ps-line-strong); background: var(--ps-surface-2); color: var(--ps-ink); }
.ps-navlist { overflow: auto; display: block; border: 1px solid var(--ps-line); border-radius: 10px; padding: 6px; background: var(--ps-surface); }
.ps-navgroupwrap { display: block; }
.ps-navgrouprows { display: grid; grid-template-columns: 1fr 1fr; grid-auto-rows: min-content; align-content: start; gap: 2px 6px; }
.ps-navitem { display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(2.7em, auto) auto; gap: 2px; width: 100%; border: 0; background: transparent; color: inherit; font: inherit; padding: 8px; border-radius: 8px; cursor: pointer; text-align: left; }
.ps-navtitle { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: 13.5px; font-weight: 500; line-height: 1.35; white-space: normal; overflow-wrap: anywhere; }
/* ONE METADATA LINE: the stage word gives way with an ellipsis, N/M and the track keep their
   length, so every row has the same rhythm. */
.ps-navmeta { display: flex; flex-wrap: nowrap; align-items: center; gap: 8px; font-size: 11.5px; min-width: 0; }
.ps-navstage { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11.5px; color: var(--ps-muted); }
.ps-navmeta { display: flex; align-items: center; gap: 8px; font-size: 11.5px; }
/* THE TRACK IS VISIBLE AT ZERO TOO: 4 px, a solid rule colour, the same width in every row; the
   fill is the accent. N/M sits right before the track, so the pair reads as one value. */
.ps-navbar { flex: 0 0 64px; width: 64px; height: 4px; border-radius: 999px; background: var(--ps-track); overflow: hidden; }
.ps-navbar i { display: block; height: 100%; background: var(--ps-accent); border-radius: 999px; }
.ps-navmeta .ps-navcount { margin-left: auto; font-variant-numeric: tabular-nums; color: var(--ps-muted); }
.ps-navgroup { position: sticky; top: -6px; z-index: 2; margin: 8px 0 2px; padding: 3px 4px; font-size: 10.5px; letter-spacing: .08em; text-transform: uppercase; color: var(--ps-muted); background: var(--ps-surface); }
.ps-navitem > .ps-navmeta .ps-navcount { color: var(--ps-muted); }
.ps-navitem:hover { background: var(--ps-surface-2); }
/* THE RING IS PAINTED INSIDE THE ROW: the browser outline drew a heavy frame that escaped the
   row's edges on the screenshot, so it is removed and 2 px of inset shadow replace it. */
.ps-navitem:focus, .ps-navitem:focus-visible { outline: none; box-shadow: inset 0 0 0 2px var(--ps-accent); }
.ps-navitem.sel:focus, .ps-navitem.sel:focus-visible { box-shadow: inset 0 0 0 2px var(--ps-accent), inset 0 0 0 1px var(--ps-line-strong); }
.ps-navitem.sel { background: color-mix(in srgb, var(--ps-accent) 14%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ps-accent) 40%, transparent); }
.ps-navcount { flex: 0 0 auto; font-variant-numeric: tabular-nums; color: var(--ps-muted); font-size: 10px; }
.ps-navitem.sel .ps-navcount, .ps-navitem.sel .ps-navstage { color: var(--ps-ink); }
/* DARK THEME: the track keeps its 3:1 floor and the chip keeps its 4.5:1 floor on the dark
   surface, both by token rather than by eye. Measured in .tmp/plan-balance (chip 5.16,
   metadata 15.03, track 4.18 with these values). */
body[data-ds-dark-theme] .ps-root { --ps-track: color-mix(in srgb, var(--ps-ink) 50%, var(--ps-surface)); }
.ps-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--ps-muted); display: inline-block; }
.ps-dot-broken { background: var(--ps-bad); }
.ps-dot-in-work { background: var(--ps-accent); }
.ps-dot-waiting { background: var(--ps-warn); }
.ps-dot-verified { background: var(--ps-ok); }
.ps-dot-proposed { background: var(--ps-violet); }
.ps-dot-none { background: var(--ps-line-strong); }
.ps-planbody { overflow-y: auto; overflow-x: hidden; min-width: 0; max-width: 100%; border: 1px solid var(--ps-line); border-radius: 10px; padding: 12px; background: var(--ps-surface); }
.ps-planbody-h { margin: 0 0 6px; font-size: 15px; line-height: 1.35; overflow-wrap: anywhere; }
.ps-bodyhead { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin: 0 0 8px; min-width: 0; }
.ps-rrow, .ps-rbtn, .ps-rtitle, .ps-rmeta, .ps-planlist li { max-width: 100%; min-width: 0; overflow-wrap: anywhere; }
.ps-rbody { overflow-wrap: anywhere; }
/* AN EMPTY STATE INSIDE A REQUIREMENT BODY IS A LINE OR TWO: .ps-empty pads 26 px for a
   full-pane placeholder, which left ~52 px of dead height between the heading and the text. */
.ps-rbody .ps-empty { padding: 0 4px; margin: 0; }
/* 8 px rhythm inside the body: the default h5 margin left 19 px between a heading and its text. */
.ps-rbody h5 { margin: 12px 0 4px; }
.ps-rbody h5:first-child { margin-top: 0; }
.ps-rbody .ps-empty + .ps-empty { margin-top: 4px; }
/* THE RETURNED-PROOF LINE WRAPS: it inherits .ps-meta's nowrap and a case id is a long token, so
   the line used to run past the pane's right edge. */
/* THE PANEL BODY WRAPS ITS METADATA. .ps-meta is nowrap by default (short labels in a
   row), and a case note inside a requirement body inherited it: the paragraph's min-content
   width became the row's floor (554 px), so the row could not shrink and the pane scrolled.
   Inside the plan body every meta paragraph wraps, and long identifiers break. */
.ps-planbody .ps-meta { white-space: normal; overflow-wrap: anywhere; }
.ps-planbody .ps-meta code { white-space: normal; overflow-wrap: anywhere; text-overflow: clip; overflow: visible; }
.ps-returned { white-space: normal; overflow-wrap: anywhere; }
.ps-returned code { white-space: normal; overflow-wrap: anywhere; text-overflow: clip; overflow: visible; }
.ps-planbody .ps-meta, .ps-planbody p { overflow-wrap: anywhere; }
.ps-bodyhead .ps-iprog-n { font-size: 14px; font-variant-numeric: tabular-nums; }
.ps-fold { border-top: 1px solid var(--ps-line); padding: 6px 0 0; margin: 8px 0 0; }
.ps-fold summary { cursor: pointer; font-size: 11.5px; color: var(--ps-muted); }
.ps-stagecount-quiet { color: var(--ps-muted); }
.ps-stagecount-quiet b { font-size: 15px; font-weight: 500; color: var(--ps-muted); }
.ps-stagecount-quiet { color: color-mix(in srgb, var(--ps-muted) 80%, var(--ps-ink)); }
.ps-stagecount.on { border-radius: 8px; background: var(--ps-surface-2); box-shadow: inset 0 0 0 1px var(--ps-line-strong); }
.ps-stagecount { border: 1px solid transparent; background: transparent; font: inherit; padding: 2px 8px 2px 4px; border-radius: 8px; cursor: pointer; color: var(--ps-muted); font-size: 11.5px; max-width: 100%; white-space: normal; overflow-wrap: anywhere; }
.ps-stagecount b { font-size: 18px; font-variant-numeric: tabular-nums; color: var(--ps-ink); margin-right: 4px; }
.ps-stages { display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px 16px; margin: 0 0 8px; font-size: 11.5px; color: var(--ps-muted); min-width: 0; max-width: 100%; }
.ps-stagecount-broken b { color: var(--ps-bad); }
.ps-stagecount b { font-size: 18px; font-variant-numeric: tabular-nums; color: var(--ps-ink); margin-right: 4px; }
.ps-stagechip { display: inline-flex; align-items: center; gap: 4px; border-radius: 999px; padding: 0 7px; font-size: 10.5px; line-height: 1.6; font-weight: 650; border: 1px solid var(--ps-line); background: var(--ps-surface-2); color: var(--ps-ink); }
.ps-stage-in-work { border-color: color-mix(in srgb, var(--ps-accent) 45%, var(--ps-line)); color: var(--ps-accent); background: color-mix(in srgb, var(--ps-accent) 10%, transparent); }
.ps-stage-not-started { color: var(--ps-muted); border-color: var(--ps-line-strong); background: transparent; }
.ps-stage-waiting { border-color: color-mix(in srgb, var(--ps-warn) 45%, var(--ps-line)); color: var(--ps-warn); background: color-mix(in srgb, var(--ps-warn) 10%, transparent); }
.ps-stage-broken { border-color: color-mix(in srgb, var(--ps-bad) 50%, var(--ps-line)); color: var(--ps-bad); background: color-mix(in srgb, var(--ps-bad) 10%, transparent); }
.ps-stage-verified { border-color: color-mix(in srgb, var(--ps-ok) 45%, var(--ps-line)); color: var(--ps-ok-ink); background: color-mix(in srgb, var(--ps-ok) 10%, transparent); }
.ps-stage-proposed { color: var(--ps-violet-ink); border-color: color-mix(in srgb, var(--ps-violet) 45%, var(--ps-line)); }
.ps-casetitle { display: block; }
.ps-casemeta { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 6px; margin-top: 4px; }
.ps-rbody { padding: 0 0 8px 8px; }
.ps-caselist { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
.ps-case { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11px; line-height: 1.5; border-bottom: 1px solid var(--ps-line); padding-bottom: 4px; overflow-wrap: anywhere; }
.ps-plansec h5 { margin: 8px 0 4px; font-size: 11px; letter-spacing: .08em; text-transform: uppercase; color: var(--ps-muted); }
.ps-root .ps-plansec .ps-meta, .ps-root .ps-icard .ps-meta { font-size: 10.5px; }
.ps-searchbar { display: flex; align-items: center; gap: 8px; margin: 10px 0 4px; }
.ps-searchbar .ps-input { flex: 1; min-width: 0; }
.ps-hrow { border-bottom: 1px solid var(--ps-line); }
.ps-hbtn { display: block; width: 100%; text-align: left; border: 0; background: transparent; color: inherit; font: inherit; padding: 7px 4px; cursor: pointer; border-radius: 6px; }
.ps-hbtn:hover { background: var(--ps-surface-2); }
.ps-hbtn[aria-expanded="true"] { background: var(--ps-surface-2); }
.ps-node { padding: 4px 4px 10px 16px; border-left: 2px solid var(--ps-line-strong); margin: 0 0 6px 4px; }
.ps-node h4, .ps-plansec h3 { margin: 12px 0 5px; }
.ps-node h4 { font-size: 12px; letter-spacing: .06em; text-transform: uppercase; color: var(--ps-muted); }
.ps-run { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; font-weight: 650; }
.ps-run.ok { color: var(--ps-ok-ink); }
.ps-run.bad { color: var(--ps-bad); }
.ps-linkbtn { border: 1px solid var(--ps-line); background: var(--ps-surface-2); color: var(--ps-ink); border-radius: 6px; font: inherit; font-size: 11px; padding: 0 5px; cursor: pointer; }
.ps-planinit th:nth-child(1), .ps-planinit td:nth-child(1) { width: 58%; }
.ps-planinit th:nth-child(2), .ps-planinit td:nth-child(2) { width: 14%; }
.ps-planinit th:nth-child(3), .ps-planinit td:nth-child(3) { width: 28%; }
/* The list must FIT the panel: fixed px widths for the narrow columns, the rest to Task. */
/* The list has SEVEN columns; 690 px left the Task column ~80 px and the 84 px status
   column narrower than the needs-rebrief select, so the select painted over the TASK id
   (the owner saw "ASK-008") and every cell wrapped into its neighbour. The status column now
   fits the longest status, the Task column gets the remaining width, and the cells align on
   their middle line. */
/* Seven columns fit the wider panel; when the panel is narrower than the table the wrap
   scrolls LOCALLY and the main area never scrolls horizontally, so the last column and its
   hint cannot leave the window. */
/* FIVE COLUMNS, NO MINIMUM WIDTH. The list used to demand 880px for seven columns, so any
   narrower panel scrolled sideways and the last columns were cut. The requirement moved into the
   Task cell, and the two secondary columns drop out by container width instead. */
.ps-table.ps-tasklist { table-layout: fixed; width: 100%; }
.ps-table.ps-tasklist th:nth-child(1), .ps-table.ps-tasklist td:nth-child(1) { width: 104px; }
.ps-table.ps-tasklist th:nth-child(2), .ps-table.ps-tasklist td:nth-child(2) { width: auto; }
.ps-table.ps-tasklist th:nth-child(3), .ps-table.ps-tasklist td:nth-child(3) { width: 190px; }
.ps-table.ps-tasklist th:nth-child(4), .ps-table.ps-tasklist td:nth-child(4) { width: 88px; }
/* THE RIGHT COLUMN CARRIES A SENTENCE, NOT A NUMBER: "awaiting acceptance · 59 min" is wider than
   any column can be at a narrow window, and a nowrap cell painted it past the table edge, cut by
   the container (owner, 2026-12-10: "awaiting accep..."). The cell wraps and its words break
   rather than travel outside the row. */
.ps-table.ps-tasklist th:nth-child(5), .ps-table.ps-tasklist td:nth-child(5) { width: 104px; }
.ps-table.ps-tasklist td:nth-child(5) { white-space: normal; overflow-wrap: anywhere; line-height: 1.35; }
.ps-table.ps-tasklist td { vertical-align: middle; }
.ps-table.ps-tasklist td:nth-child(1) { white-space: nowrap; }
.ps-statuswrap, .ps-status.ps-statusselect { max-width: 100%; box-sizing: border-box; }
.ps-rolecell { font-size: 11.5px; overflow-wrap: anywhere; min-width: 0; }
.ps-rolecell b { display: block; font-weight: 650; }
.ps-rolecell .ps-meta { display: block; }
/* THE MODEL IS A FACT ABOUT THE RUN, so it keeps the code face and its own line under the role. */
.ps-model { display: inline-block; max-width: 100%; margin-top: 2px; padding: 0 4px; border: 1px solid var(--ps-line); border-radius: 4px; background: var(--ps-surface-2); color: var(--ps-muted); font: 10.5px/1.45 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; vertical-align: bottom; }
.ps-roleline { display: flex; align-items: baseline; gap: 6px; flex-wrap: wrap; margin-top: 4px; font-size: 11.5px; }
.ps-roleline b { font-weight: 650; }
/* THE QUIET TAG: side work is named beside the title, not in the slot a requirement would
   fill, so a chore cannot read as a requirement. */
.ps-tag { display: inline-block; margin-left: 6px; padding: 0 5px; border-radius: 4px; background: var(--ps-surface-3); color: var(--ps-muted); font: 650 10px/1.6 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; letter-spacing: .03em; text-transform: uppercase; vertical-align: 1px; }
.ps-tasktitle { margin-top: 3px; font-weight: 600; }
.ps-reqline { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; margin-top: 4px; }
/* THE PROGRESS CELL IS ONE LINE: a measured step count, a dot, then the live agents. */
.ps-progress { display: inline-flex; align-items: center; gap: 4px; flex-wrap: wrap; font-variant-numeric: tabular-nums; }
.ps-progress .ps-sep { color: var(--ps-line-strong); }
.ps-progress .ps-live { color: var(--ps-muted); font-size: 10.5px; }
.ps-progress .ps-live.on { color: var(--ps-ok); font-weight: 650; }
/* THE TABLE WRAP IS ITS OWN CONTAINER, so the columns answer the width the TABLE gets, not the
   width of the whole panel: a 1200px window with a 480px content column hid nothing before. */
.ps-tablewrap { container-type: inline-size; }
@container (max-width: 700px) {
  .ps-table.ps-tasklist .ps-col-progress { display: none; }
}
@container (max-width: 520px) {
  .ps-table.ps-tasklist .ps-col-updated { display: none; }
  .ps-table.ps-tasklist th:nth-child(1), .ps-table.ps-tasklist td:nth-child(1) { width: 96px; }
  /* 124px is the width where a 17-character model id such as deepseek-flash still fits the chip
 on one line; narrower truncates the one fact the model chip exists to show. */
  .ps-table.ps-tasklist th:nth-child(3), .ps-table.ps-tasklist td:nth-child(3) { width: 124px; }
}
.ps-table.ps-tasklist .ps-updated { white-space: nowrap; font-variant-numeric: tabular-nums; font-size: 11px; color: var(--ps-muted); }
/* THE ROW'S CURRENT RUN (OV-4): a working child is the live state, a finished one waits for
   acceptance; the plain updated time stays quiet beside them. */
.ps-table.ps-tasklist .ps-updated.ps-running { color: var(--ps-ok); font-weight: 600; }
.ps-run { color: var(--ps-warn); font-size: 10.5px; font-variant-numeric: tabular-nums; }
.ps-subbar .ps-count { color: var(--ps-muted); font-size: 11px; }
.ps-cellchips { display: flex; gap: 4px; flex-wrap: wrap; align-items: center; }
.ps-subbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin: 0 0 8px; }
.ps-group { display: inline-flex; align-items: center; gap: 2px; border: 1px solid var(--ps-line); border-radius: 8px; padding: 2px; background: var(--ps-surface-2); }
.ps-group button { min-height: 24px; border: 0; border-radius: 6px; background: transparent; color: var(--ps-muted); padding: 3px 8px; font: inherit; font-size: 11.5px; font-weight: 650; cursor: pointer; }
.ps-group button.on { background: var(--ps-surface); color: var(--ps-ink); box-shadow: 0 0 0 1px var(--ps-line); }
.ps-group button:disabled { opacity: .55; cursor: default; }
.ps-empty { max-width: 64ch; padding: 26px 4px; color: var(--ps-muted); }
.ps-empty h2 { margin: 0 0 5px; font-size: 15px; color: var(--ps-ink); }
.ps-empty p { margin: 0 0 6px; }
.ps-empty code, .ps-code { font: 11.5px/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; background: var(--ps-surface-2); border: 1px solid var(--ps-line); border-radius: 5px; padding: 0 4px; overflow-wrap: anywhere; }
.ps-alert { border: 1px solid color-mix(in srgb, var(--ps-bad) 40%, var(--ps-line)); background: color-mix(in srgb, var(--ps-bad) 8%, transparent); color: var(--ps-bad); border-radius: 8px; padding: 7px 9px; margin: 0 0 10px; font-size: 12px; overflow-wrap: anywhere; }
.ps-alert code { font: 11px/1.5 ui-monospace, monospace; }
.ps-warnline { border: 1px solid color-mix(in srgb, var(--ps-warn) 40%, var(--ps-line)); background: color-mix(in srgb, var(--ps-warn) 7%, transparent); color: var(--ps-ink); border-radius: 8px; padding: 6px 9px; margin: 0 0 10px; font-size: 11.5px; }
.ps-mapbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin: 0 0 8px; font-size: 11.5px; color: var(--ps-muted); }
.ps-mapstage { height: 100%; min-height: 0; border: 0; border-radius: 0; overflow: hidden; background: var(--ps-surface); }
.ps-mapstage > .dmv { height: 100%; }
/* The Design map is the one mode that is a canvas rather than a document: it takes the whole
   body (no 14px padding, no page scroll) so the editor fills the panel and grows with it. The
   620px ceiling the map used to have is what made the Excalidraw page a strip. */
.ps-main-map { display: flex; flex-direction: column; padding: 0; overflow: hidden; }
.ps-main-map .ps-mapstage { flex: 1 1 auto; }
.ps-maplist { list-style: none; margin: 8px 0 0; padding: 0; display: flex; flex-direction: column; gap: 5px; }
.ps-maplist li { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: 12px; }
.ps-nodebadge { position: absolute; min-width: 18px; height: 16px; padding: 0 4px; border-radius: 999px; border: 1px solid color-mix(in srgb, #FFB020 58%, var(--ps-line)); /* #FFB020 is TYPE_COLOR.req */ background: color-mix(in srgb, #FFB020 22%, var(--ps-surface)); color: var(--ps-ink); font: 9.5px/14px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-weight: 700; text-align: center; white-space: nowrap; pointer-events: none; }
.ps-nodefacts { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 3px 10px; margin: 0 0 12px; font-size: 12px; }
.ps-nodefacts dt { color: var(--ps-muted); }
.ps-nodefacts dd { margin: 0; overflow-wrap: anywhere; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.5px; }
.ps-drawer .ps-drawerhead { display: flex; align-items: flex-start; gap: 8px; margin: 0 0 8px; }
.ps-drawer .ps-drawerhead .grow { flex: 1; min-width: 0; }
.ps-drawer .ps-drawerhead .ps-btn.close { flex: none; }
.ps-drawer h2 { font-size: 15px; line-height: 1.3; margin: 0 0 5px; overflow-wrap: anywhere; }
.ps-drawer h3 { font-size: 10px; letter-spacing: .1em; text-transform: uppercase; color: var(--ps-muted); margin: 0 0 4px; }
.ps-sec { margin: 0 0 14px; }
.ps-sec p { margin: 0 0 5px; font-size: 12.5px; overflow-wrap: anywhere; }
.ps-sec .muted { color: var(--ps-muted); font-size: 11.5px; }
.ps-defs { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 3px 10px; margin: 0; font-size: 12px; }
.ps-defs dt { color: var(--ps-muted); }
.ps-defs dd { margin: 0; overflow-wrap: anywhere; }
.ps-pre { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; font: 11.5px/1.55 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; background: var(--ps-surface); border: 1px solid var(--ps-line); border-radius: 8px; padding: 8px; max-height: 340px; overflow: auto; }
.ps-pre .red { color: var(--ps-bad); font-weight: 700; }
.ps-pre .green { color: var(--ps-ok); font-weight: 700; }
.ps-pre .dim { color: var(--ps-muted); }
.ps-chiplist { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; }
.ps-visually-hidden { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
.ps-loading { display: inline-flex; align-items: center; gap: 7px; color: var(--ps-muted); font-size: 12px; }
.ps-loading:before { content: ""; width: 12px; height: 12px; border-radius: 50%; border: 2px solid var(--ps-line); border-top-color: var(--ps-accent); animation: ps-spin .8s linear infinite; }
@keyframes ps-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .ps-loading:before { animation: none; } }

`
