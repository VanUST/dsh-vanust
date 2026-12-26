export const layout = `
.ps-root .ps-navframe.single { display:block; height:auto; min-height:0; }
.ps-root .ps-navframe.single .ps-planbody { border:0; padding:0; overflow:visible; background:transparent; }
.ps-root .ps-navframe.single .ps-planbody-h { font-size:16px; line-height:22px; }
.ps-root .ps-plan { grid-template-columns:minmax(0,1fr); gap:12px; }
.ps-root .ps-plansec h3 { font-size:16px; line-height:22px; letter-spacing:normal; text-transform:none; }
.ps-root .ps-plansec .ps-meta, .ps-root .ps-meta, .ps-root .ps-kicker { font-size:11px; line-height:16px; }
.ps-root .ps-reqrow { padding:12px 16px; background:var(--ps-surface); }
.ps-root .ps-reqrow:hover { background:var(--ps-surface-2); }
.ps-root .ps-reqline1 { display:grid; grid-template-columns:104px minmax(0,1fr) auto; grid-template-areas:"status title chevron" "status id chevron"; align-items:baseline; gap:2px 12px; }
.ps-root .ps-reqline1 .ps-execution { grid-area:status; align-self:start; }
.ps-root .ps-reqline1 .ps-reqtitle { grid-area:title; font-size:13px; line-height:18px; font-weight:600; }
.ps-root .ps-reqline1 .ps-reqid { grid-area:id; }
.ps-root .ps-reqline1 .ps-reqchevron { grid-area:chevron; }
.ps-root .ps-reqline2 { gap:4px 8px; font-size:12px; line-height:18px; margin-top:8px; }
.ps-root .ps-reqchevron { color:var(--ps-accent); font-weight:600; font-size:13px; }
.ps-root .ps-execution { color:var(--ps-ink); font-size:12px; line-height:18px; font-weight:600; }
.ps-root .ps-reqitem:not(.open) .ps-reqtitle { overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
.ps-root .ps-reqrow.sel { background:var(--ps-surface-2); }
.ps-root .ps-overview { display:grid; gap:10px; min-width:0; overflow-wrap:anywhere; }
.ps-root .ps-overview :is(h2,p,ul) { margin:0; }
.ps-root .ps-overview h2 { font-size:16px; line-height:22px; margin-top:6px; }
.ps-root .ps-overview details[open] { width:100%; }
.ps-root .ps-overview details ul { max-height:16rem; overflow:auto; }
.ps-root .ps-overview summary { cursor:pointer; margin:0; }
.ps-root .ps-overview .ps-rowbtns { gap:8px 18px; align-items:center; }
.ps-root .ps-overview details { margin:0; }
.ps-root .ps-overview .ps-planlist li { font-size:14px; }
.ps-root .ps-field select { min-width:0; max-width:100%; }
.ps-root .ps-planstats { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:12px; margin:0; }
.ps-root .ps-planstats div { display:flex; flex-direction:column-reverse; gap:4px; padding:4px 0 12px; border-bottom:1px solid var(--ps-line); }
.ps-root .ps-planstats dt { color:var(--ps-muted); font-size:14px; }
.ps-root .ps-planstats dd { margin:0; font-size:22px; font-weight:600; font-variant-numeric:tabular-nums; }
.ps-root .ps-sections { margin:12px 0; gap:6px; }
.ps-root .ps-sections [aria-pressed=true] { border-color:var(--ps-accent); color:var(--ps-ink); box-shadow:inset 0 -2px var(--ps-accent); }
@media (prefers-reduced-motion:no-preference) {
  .ps-root :is(.ps-btn,.ps-reqrow,.ps-docrow,.ps-mode,summary) { transition:background-color 120ms, border-color 120ms, box-shadow 120ms; }
  .ps-root :is(.ps-reqeditor-slot,.ps-drawer) { transition:opacity 120ms; }
  @starting-style { .ps-root :is(.ps-reqeditor-slot,.ps-drawer) { opacity:0; } }
  .ps-root details::details-content { transition:opacity 120ms,content-visibility 120ms allow-discrete; }
  .ps-root details:not([open])::details-content { opacity:0; }
}
.ps-root .ps-main, .ps-root .ps-form, .ps-root .ps-field, .ps-root .ps-reqlist, .ps-root .ps-reqeditor-slot { min-width:0; overflow-wrap:anywhere; }
.ps-root :is(input, select, textarea) { min-width:0; max-width:100%; font:inherit; }
.ps-root :is(input,textarea)::placeholder { color:var(--ps-muted); opacity:1; }
.ps-root .ps-field :is(input,textarea,select) { font-size:14px; font-weight:400; line-height:1.45; }
.ps-root .ps-btn, .ps-root .ps-mode, .ps-root summary { min-height:34px; font-size:14px; }
.ps-root summary { cursor:pointer; padding-block:6px; }
.ps-root .ps-caselist > li { padding:12px 0; }
.ps-root .ps-casehead { display:grid; grid-template-columns:auto minmax(0,1fr) auto; align-items:center; gap:10px; margin-bottom:5px; }
.ps-root .ps-casehead h2 { font-size:16px; line-height:22px; margin:0; }
.ps-root .ps-caselist .ps-defs { margin-top:12px; font-size:13px; }
.ps-root .ps-caselist h3 { margin:16px 0 8px; }
.ps-root .ps-drawer .ps-casedetail h3 { text-transform:none; letter-spacing:0; font-size:13px; color:var(--ps-ink); }
.ps-root .ps-sortbar input { width:min(440px,100%); }
.ps-root .ps-preview { line-height:1.55; overflow-wrap:anywhere; }
.ps-root .ps-model { white-space:normal; overflow-wrap:anywhere; font-size:12px; }
.ps-root .ps-preview p { margin:3px 0; }
.ps-root .ps-preview h3 { font-size:16px; line-height:22px; margin:12px 0 0; }
.ps-root .ps-preview ul { padding-inline-start:20px; }
.ps-root .ps-mode[aria-selected=true] { border-left:3px solid var(--ps-accent); color:var(--ps-ink); }
.ps-root .ps-criterion-edit .ps-cover, .ps-root .ps-cover.yes, .ps-root .ps-cover.no { color:var(--ps-ink); font-size:13px; }
.ps-root .ps-count, .ps-root .ps-iid, .ps-root .ps-tier, .ps-root .ps-navcounts { font-size:12px; }
.ps-root .ps-mode.on::before { display:none; }
.ps-root fieldset.ps-form { padding:0; border:none; }
.ps-root :focus-visible { outline:2px solid var(--ps-accent); outline-offset:2px; }
.ps-root [hidden] { display:none; }
@container (max-width:760px) {
  .ps-root .ps-shell, .ps-root .ps-shell.ps-no-rail { grid-template-rows:auto minmax(0,1fr); }
  .ps-root .ps-top { padding:8px 12px; gap:6px; flex-wrap:wrap; align-items:center; }
  .ps-root .ps-top .ps-count { white-space:normal; overflow-wrap:anywhere; }
  .ps-root .ps-nav { padding:5px 10px; }
  .ps-root .ps-navlabel { display:none; }
  .ps-root .ps-modes { gap:1px; }
  .ps-root .ps-mode { padding:5px 9px; min-height:34px; }
  .ps-root .ps-main { padding:14px 12px 30px; }
  .ps-root .ps-navframe { display:block; height:auto; }
  .ps-root .ps-reqitem { grid-template-columns:minmax(0,1fr); }
  .ps-root .ps-reqquick { grid-column:1; grid-row:auto; justify-content:flex-start; padding:6px 10px 8px; }
  .ps-root .ps-reqline1 { grid-template-columns:minmax(0,1fr) auto; grid-template-areas:"title chevron" "id chevron" "status chevron"; gap:2px 8px; }
  .ps-root .ps-reqline1 .ps-execution { grid-area:status; }
  .ps-root .ps-planstats { grid-template-columns:1fr 1fr; }
  .ps-root .ps-casehead { grid-template-columns:1fr auto; justify-items:start; }
  .ps-root .ps-casehead h2 { grid-column:1/-1; grid-row:2; }
  .ps-root .ps-reqrow { padding:10px; }
  .ps-root .ps-reqsep { display:none; }
  .ps-root .ps-reqline2 { gap:6px; }
  .ps-root .ps-hero { margin-bottom:8px; }
  .ps-root .ps-hero p { margin:4px 0; }
}

/* ---------- R-UXFEEDBACK: grouped, coloured, quick actions and the plan graph ---------- */
.ps-root .ps-tone-proven, .ps-root .ps-tone-verified, .ps-root .ps-tone-done, .ps-root .ps-tone-passing, .ps-root .ps-tone-ok { --ps-tone: var(--ps-ok); }
.ps-root .ps-tone-violated, .ps-root .ps-tone-failing, .ps-root .ps-tone-failed, .ps-root .ps-tone-blocked, .ps-root .ps-tone-bad { --ps-tone: var(--ps-bad); }
.ps-root .ps-tone-unverified, .ps-root .ps-tone-draft, .ps-root .ps-tone-info { --ps-tone: var(--ps-open); }
.ps-root .ps-tone-deferred, .ps-root .ps-tone-stale, .ps-root .ps-tone-flaky, .ps-root .ps-tone-review, .ps-root .ps-tone-attention, .ps-root .ps-tone-warn { --ps-tone: var(--ps-warn); }
.ps-root .ps-tone-withdrawn, .ps-root .ps-tone-superseded, .ps-root .ps-tone-retired, .ps-root .ps-tone-other, .ps-root .ps-tone-muted { --ps-tone: var(--ps-muted); }
.ps-root .ps-reqrow { border-left:4px solid var(--ps-tone, var(--ps-line)); }
.ps-root .ps-reqitem { display:grid; grid-template-columns:minmax(0,1fr) 300px; align-items:start; }
.ps-root .ps-reqitem > .ps-reqrow { grid-column:1; min-width:0; }
.ps-root .ps-reqquick { grid-column:2; grid-row:1; display:flex; flex-wrap:wrap; gap:6px; align-items:center; justify-content:flex-end; padding:8px 12px; border:0; background:transparent; }
.ps-root .ps-reqeditor-slot { grid-column:1 / -1; }
.ps-root .ps-reqitem.open .ps-reqquick { border-radius:0; }
.ps-root .ps-reqitem.open .ps-reqeditor-slot { border-radius:0 0 10px 10px; }
.ps-root .ps-chip { gap:6px; }
.ps-root .ps-chiplist, .ps-root .ps-casechips, .ps-root .ps-reqquick, .ps-root .ps-reqeditor-meta { gap:6px; }
.ps-root .ps-status { min-height:24px; }
.ps-root .ps-casehead { grid-template-columns:auto minmax(0,1fr) auto; }
.ps-root .ps-reqfilter { display:flex; flex-wrap:wrap; gap:8px 10px; align-items:end; margin:0 0 10px; min-width:0; }
.ps-root .ps-reqfilter .ps-search { flex:1 1 220px; min-width:0; }
.ps-root .ps-reqfilter .ps-field { min-width:0; }
.ps-root .ps-reqfilter .ps-summary { flex:1 1 100%; margin:0; }
.ps-root .ps-reqgroup, .ps-root .ps-casegroup { border-left:3px solid var(--ps-tone, var(--ps-line)); padding-left:12px; margin:16px 0 0; min-width:0; }
.ps-root .ps-reqgroup > h3, .ps-root .ps-casegroup > h3 { font-size:12px; line-height:18px; font-weight:600; color:var(--ps-ink); margin:0 0 8px; }
.ps-root .ps-caseitem { padding:10px 0; border-top:1px solid var(--ps-line); }
.ps-root .ps-caseitem:first-child { border-top:0; }
.ps-root .ps-casechips { display:flex; flex-wrap:wrap; gap:6px; margin-top:4px; }
.ps-root .ps-casechips .ps-chip { font-size:11px; }
.ps-root .ps-reqeditor { max-height:none; overflow:visible; width:100%; box-sizing:border-box; }
.ps-root .ps-reqeditor-slot { min-width:0; }
.ps-root .ps-reqeditor-head { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:6px 12px; align-items:start; }
.ps-root .ps-reqeditor-head .ps-kicker { grid-column:1 / -1; margin:0; }
.ps-root .ps-reqeditor-head h2 { margin:0; min-width:0; overflow-wrap:anywhere; }
.ps-root .ps-reqeditor-head .ps-btn { grid-column:2; grid-row:2; margin:0; justify-self:end; }
.ps-root .ps-reqeditor-meta { display:flex; flex-wrap:wrap; gap:6px 8px; margin:8px 0 0; min-width:0; }
.ps-root .ps-reqeditor-meta > * { flex:0 0 auto; max-width:100%; }
.ps-root .ps-reqeditor-meta .ps-btn { white-space:normal; height:auto; }
.ps-root .ps-reqeditor .ps-sections { display:flex; flex-wrap:wrap; gap:6px; margin:10px 0 4px; }
.ps-root .ps-reqeditor-foot { position:static; flex-wrap:wrap; gap:8px; }
.ps-root .ps-criterion-edit { min-width:0; }
.ps-root .ps-criterion-edit input { min-width:0; width:100%; }
.ps-root .ps-form { display:grid; gap:10px; align-items:start; }
.ps-root .ps-form > .ps-field { margin:0; min-width:0; }
.ps-root .ps-form textarea { width:100%; box-sizing:border-box; }
.ps-root .ps-form > .ps-btn { justify-self:start; }
.ps-root .ps-docform { display:grid; gap:10px; border:1px solid var(--ps-line); border-radius:10px; padding:12px; background:var(--ps-surface-2); margin:12px 0; min-width:0; }
.ps-root .ps-docform h3 { margin:0; font-size:13px; }
.ps-root .ps-docform-grid { display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:10px; min-width:0; }
.ps-root .ps-docform-wide { grid-column:1 / -1; }
.ps-root .ps-docform .ps-field { min-width:0; }
.ps-root .ps-docform .ps-btn { justify-self:start; }
.ps-root .ps-graph { display:grid; gap:8px; min-width:0; }
.ps-root .ps-graphlegend { display:flex; flex-wrap:wrap; gap:6px 12px; align-items:center; margin:0; font-size:11px; line-height:16px; color:var(--ps-muted); }
.ps-root .ps-graphlegenditem { display:inline-flex; align-items:center; gap:4px; }
.ps-root .ps-graphswatch { width:12px; height:12px; border:0; display:inline-block; }
.ps-root .ps-graphswatch.ps-gkind-plan { background:var(--ps-accent); border-radius:3px; }
.ps-root .ps-graphswatch.ps-gkind-req { background:#FFB020; border-radius:2px; height:8px; }
.ps-root .ps-graphswatch.ps-gkind-case { background:#A3E635; border-radius:50%; }
.ps-root .ps-graphswatch.ps-gkind-task { background:#38BDF8; border-radius:2px; }
.ps-root .ps-graphtools { display:flex; flex-wrap:wrap; gap:6px; align-items:center; }
.ps-root .ps-graphtools .ps-btn { min-height:30px; }
.ps-root .ps-graphscroll { min-width:0; overflow-x:auto; }
.ps-root .ps-graphsvg { display:block; box-sizing:content-box; width:1112px; height:auto; max-width:none; min-width:1112px; border:1px solid var(--ps-line); border-radius:10px; background:var(--ps-surface); }
.ps-root .ps-graphcol { font-size:11px; line-height:16px; font-weight:600; letter-spacing:.06em; text-transform:uppercase; fill:var(--ps-muted); }
.ps-root .ps-graphedge { fill:none; stroke:var(--ps-line-strong); stroke-width:1.5; }
.ps-root .ps-graphedge-extra { stroke-dasharray:5 4; }
.ps-root .ps-grapharrowhead { fill:var(--ps-line-strong); }
.ps-root .ps-gnode { cursor:pointer; }
.ps-root .ps-gnodebox { fill:var(--ps-surface-2); stroke-width:1.5; }
.ps-root .ps-gkind-plan .ps-gnodebox { stroke:var(--ps-accent); }
.ps-root .ps-gkind-req .ps-gnodebox { stroke:#FFB020; }
.ps-root .ps-gkind-case .ps-gnodebox { stroke:#A3E635; }
.ps-root .ps-gkind-task .ps-gnodebox { stroke:#38BDF8; }
.ps-root .ps-gkind-plan .ps-gmark { fill:var(--ps-accent); }
.ps-root .ps-gkind-case .ps-gmark { fill:#A3E635; }
.ps-root .ps-gkind-task .ps-gmark { fill:#38BDF8; }
.ps-root .ps-gnode.sel .ps-gnodebox, .ps-root .ps-gnode:hover .ps-gnodebox { stroke-width:2.5; }
.ps-root .ps-gnode:focus-visible { outline:2px solid var(--ps-accent); outline-offset:2px; border-radius:6px; }
.ps-root .ps-gnode:focus-visible .ps-gnodebox { stroke-width:3; }
.ps-root .ps-gnode text { fill:var(--ps-ink); }
.ps-root .ps-graphid { font:600 12px/16px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill:var(--ps-muted); }
.ps-root .ps-graphlabel { font-size:13px; line-height:18px; font-weight:600; }
.ps-root .ps-graphchipbox { fill:var(--ps-surface-3); stroke:var(--ps-line); stroke-width:1; }
.ps-root .ps-graphchipdot { fill:var(--ps-tone, var(--ps-muted)); }
.ps-root .ps-graphchiptext { font-size:11px; line-height:16px; fill:var(--ps-ink); }
.ps-root .ps-graphlist { list-style:none; margin:0; padding:0; display:grid; gap:8px; }
.ps-root .ps-graphlistitem { display:flex; flex-wrap:wrap; gap:6px 8px; align-items:center; width:100%; text-align:left; border:1px solid var(--ps-line); border-left:3px solid var(--ps-kind, var(--ps-tone, var(--ps-line))); border-radius:8px; background:var(--ps-surface-2); color:var(--ps-ink); padding:8px 10px; font:inherit; cursor:pointer; }
.ps-root .ps-graphlistitem.ps-gkind-plan { --ps-kind: var(--ps-accent); }
.ps-root .ps-graphlistitem.ps-gkind-req { --ps-kind: #FFB020; }
.ps-root .ps-graphlistitem.ps-gkind-case { --ps-kind: #A3E635; }
.ps-root .ps-graphlistitem.ps-gkind-task { --ps-kind: #38BDF8; }
.ps-root .ps-graphlistitem.sel { border-color:var(--ps-accent); }
.ps-root .ps-graphkind { font-size:11px; line-height:16px; text-transform:uppercase; letter-spacing:.05em; color:var(--ps-muted); font-weight:600; }
.ps-root .ps-graphlisttitle { font-size:13px; line-height:18px; font-weight:600; }
.ps-root .ps-graphstatus { font-size:11px; line-height:16px; color:var(--ps-muted); margin-left:auto; }
.ps-root .ps-graphlistdetail { flex:1 1 100%; font-size:11px; line-height:16px; color:var(--ps-muted); }
.ps-root .ps-graphdetail { border:1px solid var(--ps-line); border-radius:10px; padding:12px; background:var(--ps-surface-2); display:grid; gap:4px; justify-items:start; }
.ps-root .ps-graphdetail h3 { margin:0; font-size:16px; line-height:22px; overflow-wrap:anywhere; }
.ps-root .ps-graphdetail p { margin:0; }
.ps-root .ps-chrono { display:grid; gap:8px; min-width:0; }
.ps-root .ps-chrononav { display:flex; flex-wrap:wrap; gap:6px; align-items:center; }
.ps-root .ps-chronosvg { width:1084px; min-width:1084px; }
.ps-root .ps-chronogroupbar { fill:var(--ps-accent); }
.ps-root .ps-chronogroup { font-size:12px; line-height:18px; font-weight:600; fill:var(--ps-ink); }
.ps-root .ps-chronocard { cursor:pointer; }
.ps-root .ps-cardbox { fill:var(--ps-surface-2); stroke:var(--ps-line-strong); stroke-width:1.5; }
.ps-root .ps-chronoitem .ps-cardbox { stroke:var(--ps-accent); }
.ps-root .ps-chronoreq .ps-cardbox { stroke:#FFB020; }
.ps-root .ps-chronoitem.planned .ps-cardbox { stroke-dasharray:5 4; }
.ps-root .ps-chronocard.sel .ps-cardbox, .ps-root .ps-chronocard:hover .ps-cardbox { stroke-width:2.5; }
.ps-root .ps-chronocard:focus-visible { outline:2px solid var(--ps-accent); outline-offset:2px; border-radius:6px; }
.ps-root .ps-chronocard:focus-visible .ps-cardbox { stroke-width:3; }
.ps-root .ps-chronoid { font:600 11px/15px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill:var(--ps-muted); }
.ps-root .ps-chronotitle { font-size:13px; line-height:17px; font-weight:600; fill:var(--ps-ink); }
.ps-root .ps-chronoprogress, .ps-root .ps-chronobadge { font-size:11px; line-height:16px; fill:var(--ps-muted); }
.ps-root .ps-chronobadge { font-weight:600; fill:var(--ps-ink); }
.ps-root .ps-chronodetail { border:1px solid var(--ps-line); border-radius:10px; padding:12px; background:var(--ps-surface-2); display:grid; gap:4px; justify-items:start; min-width:0; }
.ps-root .ps-chronodetail h3 { font-size:16px; line-height:22px; margin:0; overflow-wrap:anywhere; }
.ps-root .ps-chronodetail h4 { font-size:12px; line-height:18px; margin:8px 0 0; }
.ps-root .ps-chronodetail p { margin:0; }
.ps-root .ps-chronolist .ps-graphlistitem { flex-wrap:wrap; }

`
