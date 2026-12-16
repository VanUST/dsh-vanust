/* The requirements block of the panel stylesheet. */
export const REQUIREMENTS = `/* ── requirements from the analysis record ───────────────────────────────────────────────
   The row is a button; the editor opens in the list. Labels on the Requirements and Plan
   screens are Russian (the owner's language); the requirement's own words stay as written. */
.ps-filters { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: end; margin: 0 0 8px; }
.ps-field { display: grid; gap: 3px; font-size: 11px; color: var(--ps-muted); }
.ps-field > span { letter-spacing: .04em; text-transform: uppercase; }
.ps-field input[type="search"], .ps-field input[type="date"], .ps-field input[type="text"], .ps-field input:not([type]), .ps-field select, .ps-field textarea {
  padding: 5px 8px; border-radius: 8px; border: 1px solid var(--ps-line);
  background: var(--ps-surface); color: var(--ps-ink); font: 12.5px/1.45 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
.ps-field textarea { resize: vertical; width: 100%; box-sizing: border-box; }
.ps-check { grid-auto-flow: column; align-items: center; gap: 5px; }
.ps-check input { accent-color: var(--ps-accent); }
.ps-summary { color: var(--ps-muted); font-size: 11.5px; margin: 0 0 8px; }
.ps-legend { margin: 0 0 10px; font-size: 12px; }
.ps-legend summary { cursor: pointer; color: var(--ps-muted); }
.ps-legend ul { margin: 6px 0 4px; padding-left: 18px; }
.ps-legend li { margin: 2px 0; }

.ps-tier { display: inline-flex; align-items: center; padding: 0 6px; border-radius: 999px; font-size: 10px; letter-spacing: .03em; border: 1px solid var(--ps-line); color: var(--ps-ink); }
.ps-tier.must { border-color: color-mix(in srgb, #F97316 55%, var(--ps-line)); }
.ps-tier.backlog { opacity: .8; }
.ps-debtchip { display: inline-flex; align-items: center; padding: 0 6px; border-radius: 999px; font-size: 10px; border: 1px solid color-mix(in srgb, #EF4444 55%, var(--ps-line)); color: #EF4444; }
.ps-need { color: var(--ps-muted); font-size: 12px; }
.ps-need b { color: var(--ps-ink); font-weight: 600; }
.ps-status.proven { color: var(--ps-ok-ink); }
.ps-status.violated { color: #EF4444; }
.ps-status.deferred { color: #F59E0B; }
.ps-status.withdrawn { color: #94A3B8; }
.ps-status.superseded { color: #A78BFA; }
.ps-status.attention { color: #F97316; }
.ps-count.attention b { color: #F97316; }
.ps-count.drift b { color: #A78BFA; }
/* THE REQUIREMENT EDITOR IS IN THE LIST, NOT IN A DIALOG. The row keeps its place, the
   editor opens under it, and the page scrolls as one column; nothing is clipped by a viewport. */
.ps-reqitem { display: grid; min-width: 0; }
.ps-reqitem.open .ps-reqrow { border-radius: 10px 10px 0 0; border-bottom-color: transparent; }
.ps-reqeditor { border: 1px solid var(--ps-accent); border-top: 0; border-radius: 0 0 10px 10px; background: var(--ps-surface); padding: 12px 14px 14px; min-width: 0; max-height: calc(100vh - 270px); overflow: auto; overscroll-behavior: contain; }
.ps-reqeditor-head { display: flex; gap: 10px; align-items: flex-start; flex-wrap: wrap; }
.ps-reqeditor-head h2 { margin: 0; font-size: 16px; line-height: 1.35; overflow-wrap: anywhere; flex: 1 1 160px; }
.ps-reqeditor-head .ps-kicker { margin: 0; flex-basis: 100%; }
.ps-reqeditor-head .ps-btn { margin-left: auto; flex: 0 0 auto; }
.ps-reqeditor-meta { display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: center; margin: 8px 0 0; }
.ps-reqeditor .ps-sec { margin: 12px 0 0; min-width: 0; }
.ps-reqeditor .ps-sec h3 { margin: 0 0 6px; font-size: 13px; }
.ps-reqeditor .ps-sec h4 { margin: 8px 0 4px; font-size: 12px; color: var(--ps-muted); }
/* THE OPEN REQUIREMENT WRAPS ITS METADATA, like the rail and the plan body before it. .ps-meta
   is nowrap by default for short labels; in this editor the same class carries whole sentences
   ("Why: …", "Text and weight …", "One save: …"). Nowrap gave the open row an 845px-wide
   min-content, so the list column could not shrink: on a narrower panel the card and its text
   ran past the right edge and .ps-main's overflow-x: hidden cut them with no scrollbar. */
.ps-reqeditor .ps-meta { white-space: normal; overflow-wrap: anywhere; }
.ps-autogrow { width: 100%; min-height: 72px; max-height: 320px; resize: vertical; overflow: auto; }
.ps-criteria-edit { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
.ps-criterion-edit { display: grid; grid-template-columns: max-content max-content minmax(0, 1fr) max-content; gap: 6px; align-items: center; min-width: 0; }
.ps-criterion-edit input { min-width: 0; width: 100%; padding: 5px 8px; border-radius: 8px; border: 1px solid var(--ps-line); background: var(--ps-surface-2); color: var(--ps-ink); font: 12.5px/1.45 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
.ps-criterion-edit .ps-cover { white-space: nowrap; justify-self: start; width: max-content; }
.ps-reqeditor-two { display: grid; grid-template-columns: minmax(160px, 240px) minmax(0, 1fr); gap: 12px; align-items: start; }
.ps-reqeditor-foot { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 14px; padding: 10px 0 4px; border-top: 1px solid var(--ps-line); position: sticky; bottom: 0; background: var(--ps-surface); z-index: 1; }
.ps-reqeditor-foot .ps-meta { margin-left: auto; }
.ps-reqchevron { margin-left: auto; color: var(--ps-muted); font-size: 12px; }
.ps-reqactions { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin: 0 0 8px; }
.ps-intake { display: grid; gap: 8px; border: 1px solid var(--ps-line); border-radius: 10px; padding: 10px 12px; margin: 0 0 10px; background: var(--ps-surface-2); }
.ps-intake .ps-rowbtns { margin-top: 2px; }
.ps-history, .ps-startwork { margin-top: 14px; border-top: 1px solid var(--ps-line); padding-top: 8px; }
.ps-history > summary, .ps-startwork > summary { cursor: pointer; font-weight: 600; }
.ps-history-list { margin: 6px 0 0; padding-left: 18px; display: grid; gap: 5px; font-size: 12px; }
.ps-history-list p { margin: 2px 0 0; }
.ps-startwork form { display: grid; gap: 8px; margin-top: 8px; }
.ps-draftchip { display: inline-flex; padding: 0 6px; border-radius: 999px; border: 1px dashed var(--ps-warn); color: var(--ps-warn); font-size: 11px; font-weight: 600; }
.ps-decision { margin-top: 14px; border-top: 1px solid var(--ps-line); padding-top: 8px; }
.ps-decision > summary { cursor: pointer; font-weight: 600; }
.ps-answer { white-space: pre-wrap; }
.ps-defs { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 3px 12px; margin: 4px 0 0; font-size: 12px; }
.ps-defs dt { color: var(--ps-muted); white-space: nowrap; }
.ps-defs dd { margin: 0; overflow-wrap: anywhere; }
.ps-ownbox { border-left: 3px solid var(--ps-accent); padding: 6px 10px; background: color-mix(in srgb, var(--ps-accent) 7%, transparent); border-radius: 6px; }
.ps-cid { font-size: 11px; color: var(--ps-muted); }
.ps-cover.yes { color: #22C55E; font-size: 11px; }
.ps-cover.no { color: var(--ps-muted); font-size: 11px; }
.ps-editgrid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; margin-top: 6px; }
.ps-fieldblock { display: grid; gap: 6px; align-content: start; }
.ps-fieldblock.wide { grid-column: 1 / -1; }
.ps-editblock { margin-top: 8px; border-top: 1px solid var(--ps-line); padding-top: 8px; }
.ps-editblock summary { cursor: pointer; font-weight: 600; }
.ps-rowbtns { display: flex; flex-wrap: wrap; gap: 8px; align-items: end; }
.ps-plangroup { margin-top: 14px; }
.ps-plangroup h3 { font-size: 13px; margin: 0 0 6px; }
.ps-drift-head { display: flex; gap: 10px; align-items: baseline; margin: 4px 0; }
.ps-drift-num { font-size: 30px; font-weight: 700; line-height: 1; }
.ps-changes { margin: 0; padding-left: 18px; display: grid; gap: 4px; }
.ps-tag { display: inline-flex; padding: 0 6px; margin-right: 6px; border-radius: 999px; border: 1px solid var(--ps-line); font-size: 10px; color: var(--ps-muted); }
.ps-two { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; }
@media (max-width: 720px) {
  .ps-criterion-edit { grid-template-columns: max-content minmax(0, 1fr); }
  .ps-criterion-edit .ps-cid { grid-column: 1; }
  .ps-criterion-edit .ps-cover { grid-column: 2; justify-self: start; }
  .ps-criterion-edit input { grid-column: 1 / -1; }
  .ps-criterion-edit .ps-criterion-remove { grid-column: 1 / -1; justify-self: start; }
  .ps-reqeditor-two { grid-template-columns: minmax(0, 1fr); }
  .ps-reqeditor-foot .ps-meta { margin-left: 0; }
  .ps-filters { gap: 6px 8px; }
  .ps-defs { grid-template-columns: minmax(0, 1fr); }
  .ps-defs dt { margin-top: 4px; }
}


`
