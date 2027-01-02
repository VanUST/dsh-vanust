'use strict'
// One trusted viewer for the DSH slot and offline exports. Never interpolate workspace HTML into its DOM.
;(() => {
const PLUGIN = '@cc/dsh-workspace-plan'
const ROOT = 'state/workspace'
const PLAN_LIMIT = 128 * 1024 * 1024, OVERVIEW_LIMIT = 512 * 1024
const SHELL = String.raw`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; frame-src about:; base-uri 'none'; form-action 'none'">
<title>Project plan</title>
<style>
:root{
 --bg:#fff;--paper:#fff;--ink:#0f1115;--sub:#61666b;--stroke:rgb(0 0 0 / 10%);--rail:rgb(0 0 0 / 18%);--hover:#f1f3f5;
 --accent:#4176e6;--primary:#0f1115;--texton:#fff;--green:#108364;--red:#cb3744;--violet:#7651c9;--amber:#9a640b;
 --label:152px;--font:-apple-system,BlinkMacSystemFont,'Segoe UI','Helvetica Neue',Helvetica,Arial,sans-serif;
 --mono:'SF Mono','JetBrains Mono','Fira Code',Consolas,'Liberation Mono',Menlo,monospace;
 --content-size:14px;--code-size:11px;--ease:cubic-bezier(.4,0,.2,1);
 --soft:color-mix(in srgb,var(--ink) 4%,var(--bg));--ghost:color-mix(in srgb,var(--ink) 1.8%,var(--bg));
 --wire:color-mix(in srgb,var(--sub) 62%,var(--bg));--wash:color-mix(in srgb,var(--accent) 10%,var(--bg));
 --blue:color-mix(in srgb,var(--accent) 82%,var(--ink));--teal:color-mix(in srgb,var(--green) 68%,var(--ink));
}
:root[data-scheme=dark]{--bg:#151517;--paper:#232324;--ink:#f9fafb;--sub:#cfd3d6;--stroke:rgb(255 255 255 / 12%);--rail:rgb(255 255 255 / 19%);--hover:#353638;--accent:#7aaaff;--primary:#f9fafb;--texton:#151517;--green:#53c99b;--red:#ff818a;--violet:#b59aff;--amber:#ffb94e}
:root[data-scheme=light]{color-scheme:light}:root[data-scheme=dark]{color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;color:var(--ink);background:var(--bg);font:14px/1.48 var(--font);-webkit-font-smoothing:antialiased;min-height:100dvh;display:flex;flex-direction:column}
button,input,select{font:inherit;color:inherit}button{background:none;border:0;text-align:left;cursor:pointer;padding:0;line-height:1.32}
button:disabled{opacity:.42;cursor:default}button:hover:not(:disabled){color:var(--ink)}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}::selection{background:var(--primary);color:var(--texton)}
[hidden]{display:none!important}svg{display:block;flex-shrink:0}p,h1,h2,h3{margin:0}h1,h2,h3{letter-spacing:-.02em;line-height:1.28}
h1{font-size:20px;font-weight:600}h2{font-size:18px}h3{font-size:15px}
small,.muted{color:var(--sub);font-size:13px}.mono,time{font-family:var(--mono);font-variant-numeric:tabular-nums}
.wrap{width:min(100% - 24px,1840px);margin-inline:auto}.row,.btn,.nav,.badge,.controls,.choice,.actor,.meta,.trackTitle,.icon,.brand,.crumb,.tool,.tabs{display:flex;align-items:center;gap:7px}
.spacer{margin-left:auto}.row{flex-wrap:wrap}.btn,.icon,.nav,.choice button,.tool{justify-content:center;min-height:32px;border-radius:8px;font-size:13px;font-weight:500;white-space:nowrap}
.btn{padding:6px 11px;border:1px solid var(--stroke);background:var(--paper)}
.icon{width:32px;flex-shrink:0}.nav{padding:6px 10px}.btn:hover:not(:disabled),.nav:hover,.icon:hover:not(:disabled),.tool:hover:not(:disabled){background:var(--hover)}
.btn.primary{background:var(--primary);color:var(--texton);border-color:transparent}.btn.primary:hover:not(:disabled){background:color-mix(in srgb,var(--primary) 88%,var(--bg));color:var(--texton)}
header{background:var(--bg);border-bottom:1px solid var(--stroke)}.crumb{gap:16px;min-height:52px}.brand{min-width:0;font-size:15px;font-weight:600;letter-spacing:-.015em;gap:9px}
.mark{display:grid;place-items:center;color:var(--accent)}#project{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tabs{gap:2px;flex:none}.tabs .nav{color:var(--sub)}.tabs .nav:hover{color:var(--ink)}
main.wrap{flex:1;display:flex;flex-direction:column;min-height:0}
.shell{background:var(--bg);border:1px solid var(--stroke);border-radius:12px;overflow:clip;display:flex;flex-direction:column;flex:1;min-height:0}
.controls{padding:7px 0;justify-content:space-between;gap:8px;flex-wrap:wrap}.controls .row{gap:4px}
.choice{border-radius:9px;background:var(--soft);padding:3px;gap:2px}.choice button{padding:5px 12px;color:var(--sub);min-height:26px;border-radius:7px}
.choice button[aria-pressed=true]{color:var(--ink);background:var(--paper);box-shadow:0 1px 3px #0001,0 0 0 1px var(--stroke)}
.tool{padding:6px 9px;color:var(--sub);gap:6px}.tool.active{background:var(--wash);color:var(--blue)}.tool strong{font-weight:600}
.zoom{display:flex;align-items:center;margin-left:8px;border:1px solid var(--stroke);border-radius:8px}.zoom .icon{min-height:30px;width:30px}.zoom .tool{padding:4px;min-height:30px;min-width:48px;font-variant-numeric:tabular-nums}
.divider{height:22px;border-right:1px solid var(--stroke);margin:0 5px}
#focusbar{background:var(--wash);padding:6px 17px;min-height:42px;border-bottom:1px solid var(--stroke);font-size:13px;color:var(--accent)}
#focusbar button{font-size:13px}.timeline{display:grid;grid-template-columns:var(--label) minmax(0,1fr);grid-template-rows:minmax(0,1fr);position:relative;flex:1 1 0;min-height:254px}
#labels{border-right:1px solid var(--stroke);background:var(--bg);z-index:3;position:relative;overflow:hidden}
#canvas{overflow:auto;overscroll-behavior:contain;position:relative;cursor:grab;scrollbar-color:var(--rail) transparent;scrollbar-width:thin;touch-action:pan-x pan-y;outline:none;scroll-padding:54px 8px 8px}
#canvas.grabbing,#canvas.grabbing *{cursor:grabbing!important;user-select:none}#stage{position:relative;isolation:isolate;user-select:none;min-width:100%}
.cap,.trackTitle{padding:0 14px;display:flex;align-items:center;font-size:13px;font-weight:500}.cap{height:48px;color:var(--sub);background:var(--ghost);border-bottom:1px solid var(--stroke);font-size:12px;gap:7px;position:sticky;top:0;z-index:2}
.trackTitle{position:relative;align-items:flex-start;border-bottom:1px solid var(--stroke);letter-spacing:-.01em}
.trackTitle>span{display:flex;align-items:center;gap:8px;position:sticky;top:50px;padding:12px 0;max-width:100%}
.trackTitle svg{color:var(--t)}.trackTitle:last-child{border-bottom:0}.trackTitle b{font-weight:500}
.tick,.clock,.track,.horizon,.node{position:absolute}
.track{left:0;right:0;border-bottom:1px solid var(--stroke)}.track.alt{background:var(--ghost)}.track.last{border-bottom:0}
.ruler{position:sticky;top:0;z-index:6;height:48px;border-bottom:1px solid var(--stroke);background:var(--ghost);pointer-events:none}
.tick{bottom:0;height:6px;width:1px;background:var(--rail)}
.clock{top:0;height:100%;display:flex;align-items:center;gap:8px;font:12px var(--mono);color:var(--sub);transform:translateX(-50%);white-space:nowrap}
.clock .step{color:var(--ink);font-weight:600;background:var(--hover);padding:3px 6px;border-radius:5px}
.horizon{top:48px;bottom:0;z-index:1;border-left:1px dashed var(--accent);pointer-events:none}
.futureArea{position:absolute;top:48px;bottom:0;right:0;background:repeating-linear-gradient(130deg,transparent 0 9px,color-mix(in srgb,var(--rail) 11%,transparent) 9px 10px);pointer-events:none}
#links{position:absolute;inset:0;z-index:1;pointer-events:none}.wire{stroke:var(--wire);stroke-width:1.55;fill:none;stroke-linecap:round;stroke-linejoin:round}
.wire.future{stroke-dasharray:6 5}.wire.hot{stroke:var(--accent);stroke-width:2.4}.wire.dim{opacity:.32}
.node{z-index:2;display:flex;flex-direction:column;justify-content:space-between;padding:5px 10px;line-height:1.2;background:var(--paper);border:1px solid color-mix(in srgb,var(--t) 38%,var(--stroke));border-radius:9px;box-shadow:0 2px 3px #1b2f4109;cursor:pointer;transition:opacity .15s,box-shadow .15s,background .15s}
.node.isFuture{border-style:dashed;box-shadow:none;background:color-mix(in srgb,var(--paper) 89%,var(--soft))}.node:hover,.node:focus-within{box-shadow:0 0 0 2px var(--t);z-index:4}
.node.selected{box-shadow:0 0 0 2px var(--accent),0 4px 11px #234d901a;background:color-mix(in srgb,var(--paper) 88%,var(--wash));border-color:transparent}
.node.related{border-color:var(--t)}.node.faded{opacity:.35}.node.faded:hover,.node.faded:focus-within,.node.selected.faded{opacity:1}.node .hit{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;flex:1;min-height:0;min-width:0;width:100%;font-size:14px;font-weight:645;letter-spacing:-.013em;line-height:1.19;overflow-wrap:anywhere;outline-offset:0}
.meta{font-size:11px;line-height:1.25;color:var(--sub);justify-content:space-between;margin-bottom:3px;gap:3px}.meta .sid{color:var(--sub);border-radius:3px;font:11px/1.3 var(--mono);white-space:nowrap}.meta .sid:hover{text-decoration:underline;color:var(--accent)}
.flag{display:flex;gap:5px;align-items:center;font-weight:590;color:var(--t);white-space:nowrap}.flag i,.dot{display:inline-block;width:7px;height:7px;background:currentColor;border-radius:50%;flex:none}.isFuture .flag i{background:none;border:1px dashed currentColor}.node .flag svg{width:12px;height:12px}.node .flag.error{color:color-mix(in srgb,var(--red) 76%,var(--ink))}
.actor{font-size:11px;line-height:16px;justify-content:flex-start;gap:3px;white-space:nowrap;color:var(--sub);width:max-content;max-width:100%;margin-top:4px;border-radius:4px;font-weight:510}.actor:hover{background:var(--wash);color:var(--blue)}
.actor b,.idtag{background:color-mix(in srgb,var(--ac) 10%,var(--paper));border:1px solid color-mix(in srgb,var(--ac) 20%,transparent);color:var(--ac);font:650 11px/15px var(--mono);padding:0 4px;border-radius:4px}.actor .repeat{margin-left:1px;color:var(--ac);font-weight:700;font-size:12px}.actor .eff{font:11.5px var(--mono);color:var(--ink)}
.node.compact{padding:4px 7px}.compact .hit{font-size:12px}.compact .actor,.compact .actor .eff{font-size:10px}.compact .actor b{font-size:10px;padding:0 2px}.compact .actor{gap:2px}.node .actor{gap:2px}.node .actor b{padding:0 3px}.node.compact .actor b{padding:0 2px}.node .actor svg{width:10px}.compact .meta{font-size:10px}.compact .meta .flag{gap:3px}
#overview{display:grid;grid-template-columns:var(--label) minmax(0,1fr);border-top:1px solid var(--stroke);border-bottom:1px solid var(--stroke);background:var(--soft)}
.overlabel{padding:9px 14px;display:flex;align-items:center;gap:6px;font-size:12px;color:var(--sub);font-weight:550}
#mini{padding:9px 16px 9px 10px;display:flex;align-items:center;gap:14px}.mapbox{position:relative;flex:1;min-width:0;height:45px;cursor:crosshair;touch-action:none;border-radius:5px;background:var(--paper);border:1px solid var(--stroke);overflow:hidden}
#map{display:block;width:100%;height:100%;pointer-events:none}#window{position:absolute;top:0;bottom:0;border:1.7px solid var(--accent);border-radius:4px;background:color-mix(in srgb,var(--accent) 8%,transparent);pointer-events:none}
#stats{font-size:12px;color:var(--sub);min-width:92px;text-align:right;font-variant-numeric:tabular-nums}#stats strong{font-weight:650;color:var(--ink)}
#summary{padding:16px 19px;display:flex;align-items:center;gap:17px;min-height:97px}.summaryText{flex:1;min-width:190px}.summaryText p{color:var(--sub);margin-top:5px;max-width:90ch}.summaryText h2{font-size:17px;display:flex;flex-wrap:wrap;gap:9px;align-items:center}.summaryText .badge{font-size:12px;letter-spacing:0;font-weight:600;white-space:nowrap}
.summaryText .mono{font-size:12px;font-weight:500;color:var(--sub)}.summaryIcon{width:42px;height:42px;border-radius:11px;background:color-mix(in srgb,var(--t) 9%,var(--paper));display:grid;place-items:center;color:var(--t);flex-shrink:0}
footer{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:11px 4px 18px;font-size:12px;color:var(--sub)}.footlink{display:flex;align-items:center;gap:6px;font-size:13px;font-weight:580;color:var(--sub);padding:6px}
#veil{background:#0d203b3d;position:fixed;inset:0;z-index:9}.aside{position:fixed;z-index:10;right:0;top:0;bottom:0;width:min(450px,96vw);background:var(--paper);box-shadow:-10px 0 45px #0e23331c;overflow:auto;border-left:1px solid var(--stroke);padding:0;border-radius:0;margin:0;height:100dvh;max-height:100dvh;max-width:100vw;border:0;color:var(--ink)}.aside::backdrop{background:#10224245}
.aside header{display:flex;align-items:center;gap:7px;padding:17px 19px;position:sticky;top:0;z-index:3}.aside header h2{font-size:19px;flex:1}.aside header .icon{background:var(--soft)}
#body{padding:21px;overflow-wrap:anywhere}#body h3{margin-bottom:9px;font-size:16px}#body p{margin:8px 0;color:var(--sub);font-size:var(--content-size);line-height:1.58}#body p strong{color:var(--ink);font-weight:625}
#body section{padding:17px 0;border-bottom:1px solid var(--stroke)}#body>section:first-child{padding-top:0}#body>section:last-child,#runtimeTime section:last-child{border:0}.aside .btn{min-height:40px}.aside .btn.primary{flex:1}.aside .meta{font-size:13px;margin:0 0 14px}.aside .actor{font-size:14px;gap:6px}.aside .actor b,.idtag{font-size:13px;line-height:20px}
.item{background:var(--paper);width:100%;display:flex;align-items:center;gap:11px;padding:12px 9px;border-radius:8px;line-height:1.4}.item:hover,.item[aria-current=true]{background:var(--wash)}.item+.item{border-top:1px solid var(--stroke)}.item .grow{flex:1}.item b{font-weight:620}.item small{display:block;margin-top:3px;font-size:12px;line-height:1.5}.item .idtag{white-space:nowrap}.item svg{color:var(--t,var(--sub))}.badge{gap:5px}.counts{font-size:13px;white-space:nowrap;color:var(--sub)}
#body label{font-size:13px;font-weight:620;display:block;margin:16px 0 6px}#body input,#body select{display:block;max-width:100%;border:1px solid var(--rail);background:var(--paper);width:100%;padding:10px 11px;border-radius:7px;font-size:15px;min-height:43px}
#body .err{font-size:13px;color:color-mix(in srgb,var(--red) 76%,var(--ink))}#body .actions{margin-top:17px}.kickerless{font-size:22px;line-height:1.23}.sr{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}.route{color:var(--accent);font-weight:600}.measure{background:var(--soft);padding:12px 14px;border:1px solid var(--stroke);border-radius:8px;margin:11px 0}

#empty{padding:42px 25px;border:1px solid var(--stroke);border-radius:12px;background:var(--paper)}
#empty p{color:var(--sub);margin-top:8px}#project{overflow-wrap:anywhere}.tabs{flex-wrap:wrap}.crumb{flex-wrap:wrap}
#library{border:0;width:min(1180px,96vw);height:min(880px,94dvh);max-height:96dvh;max-width:98vw;padding:0;background:var(--paper);color:var(--ink);border-radius:14px;box-shadow:0 12px 64px #0e23332e}
#library[open]{display:flex;flex-direction:column}#library::backdrop{background:#10224255}
#library header{display:flex;align-items:center;padding:12px 18px;gap:12px}#library h2{flex:1;font-size:19px}
#viewer{min-height:0;flex:1;display:flex;flex-direction:column}#page{width:100%;height:100%;border:0;background:white;display:block}
#tools{display:flex;align-items:center;gap:10px;padding:13px 17px;border-bottom:1px solid var(--stroke);flex-wrap:wrap}
#query{min-width:105px;border:1px solid var(--rail);background:var(--paper);border-radius:7px;flex:1;min-height:38px;padding:7px 10px;font-size:15px}
#split{display:grid;grid-template-columns: minmax(0,43%) minmax(0,1fr);flex:1;min-height:0}
#tree,#leaf{overflow:auto;overscroll-behavior:contain;overflow-wrap:anywhere;scrollbar-color:var(--rail) transparent}
#tree{padding:10px 12px;border-right:1px solid var(--stroke);background:var(--ghost)}#tree summary{list-style:none;padding:9px 5px;cursor:pointer;font-weight:625;display:flex;align-items:center;gap:8px;border-radius:6px}
#tree summary::-webkit-details-marker{display:none}#tree summary:hover{background:var(--hover)}#tree details[open]>summary>svg{transform:rotate(90deg)}#tree summary small{margin-left:auto;font-size:12px;padding:1px 5px;color:var(--sub);font-variant-numeric:tabular-nums}
#tree .inner{margin-left:11px;padding-left:9px;border-left:1px solid var(--stroke)}.leafButton{display:flex;align-items:baseline;gap:8px;color:var(--ink);width:100%;padding:9px 8px;line-height:1.45;border-radius:6px;font-size:14px}
.leafButton:hover{background:var(--hover)}.leafButton[aria-current=true]{background:var(--wash);color:var(--blue);font-weight:600}.leafButton small{font:12px var(--mono);flex-shrink:0;max-width:88px}
#leaf{padding:24px 28px}#leaf h3{margin:12px 0;font-size:23px}#leaf .body{font-size:var(--content-size);line-height:1.63;white-space:pre-wrap}
#leaf section{border-top:1px solid var(--stroke);padding-top:17px;margin-top:23px}#leaf .source{color:var(--sub);margin-top:18px;font-size:13px;white-space:pre-wrap}
.placeholder{padding:22px;color:var(--sub)}.nav b{font-size:12px;margin-left:4px;color:var(--sub)}
#returnTree{display:none}.node .actor span:not(.eff){overflow:hidden;text-overflow:ellipsis;min-width:0}.node .actor b,.node .actor .eff{flex-shrink:0}
@media(max-width:700px){#library{width:100vw;height:100dvh;max-height:100dvh;max-width:100vw;border-radius:0}#split{display:block;overflow:hidden}#tree,#leaf{height:100%;padding:12px}#split:not(.reading) #leaf,#split.reading #tree{display:none}#returnTree{display:flex;margin-bottom:14px}#library header{padding:11px 12px}#tools{gap:6px;padding:9px}#tools button{font-size:12px;padding:6px}#query{flex-basis:100%}#tree .inner{padding-left:5px;margin-left:7px}#project{font-size:13px}.crumb{gap:6px}}

.aside:has(.variants){width:min(860px,96vw)}
#body .conflict{color:color-mix(in srgb,var(--amber) 70%,var(--ink));font-weight:650}
.variants{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:22px}
.variants article{display:flex;flex-direction:column;align-items:flex-start}
.variants .transfer{width:100%}#body .variants .actions{margin-top:auto}
@media(max-width:760px){.variants{grid-template-columns:1fr}}
#body .transfer{background:var(--soft);border:1px solid var(--stroke);border-radius:8px;padding:12px;margin:9px 0}
#body .transfer b{display:block;color:var(--ink)}#body .transfer .item{border-radius:6px;min-height:44px}
#body .transfer small{display:block;margin:6px 0}.handoff{font-size:14px;overflow-wrap:anywhere;white-space:pre-wrap}
body{height:100dvh}main.wrap{min-height:fit-content}.shell{flex:1 0 auto}.timeline{flex:1 0 254px}
.node{background:var(--paper);border-color:var(--rail);border-radius:10px;box-shadow:0 1px 3px #0000000a}
.node:hover,.node:focus-within{border-color:var(--t);box-shadow:0 2px 8px #00000012}
.node.selected{background:color-mix(in srgb,var(--accent) 7%,var(--paper));border-color:var(--accent);box-shadow:0 0 0 1px var(--accent),0 2px 7px #0000000c}
.node .hit{font-weight:550;letter-spacing:-.006em;line-height:1.24}.node .hit:focus-visible{outline-offset:1px}
.flag{font-weight:500;min-width:0;color:color-mix(in srgb,var(--t) 84%,var(--ink))}.flag span{overflow:hidden;text-overflow:ellipsis}.flag i{width:6px;height:6px}
.node .meta{margin-bottom:0}.node .sid{font-size:var(--code-size);min-width:24px;min-height:24px;flex-shrink:0;text-align:center;padding:0 3px}
.node .actor{margin-top:0;min-height:24px}.node button.actor{min-width:24px}
.actor b,.idtag{font-weight:500}.node .actor{font-weight:400}.node .actor .eff{font-size:var(--code-size)}
#overview{background:var(--ghost)}.mapbox{height:34px;background:var(--bg)}#mini{padding:7px 12px;min-width:0}
#window{background:color-mix(in srgb,var(--accent) 11%,transparent);border:1.5px solid var(--accent);min-width:3px}
#stats{font-size:11px;min-width:140px}#stats strong{font-weight:500}
#summary{padding:10px 14px;min-height:72px;gap:11px}.summaryText{min-width:0}.summaryText .context{color:var(--sub);font-size:12px;gap:10px;line-height:1.3}
.summaryText .mono{font-size:var(--code-size)}.context .badge{font-weight:500}.summaryText h2{display:block;font-size:15px;font-weight:600;letter-spacing:-.01em;line-height:1.45;margin:4px 0 0}
.summaryText p,.summaryText h2{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.summaryText p{font-size:13px;margin-top:1px}.summaryIcon{width:36px;height:36px;border-radius:10px}
#summary>.row{flex:none}#summary>.row button{min-height:34px}footer{padding:2px 0;gap:6px}.footlink{font-weight:500;font-size:12px}
#library,.aside{border:1px solid var(--stroke);box-shadow:0 8px 55px #0002;background:var(--paper)}
#library::backdrop,.aside::backdrop{background:rgb(0 0 0 / 26%)}
#library header,.aside header{background:var(--paper);padding:10px 16px}#library h2,.aside header h2{font-size:16px;font-weight:600}
.aside{width:min(440px,100vw);border-width:0 0 0 1px}.aside header .icon{background:transparent}.aside header .icon:hover{background:var(--hover)}
#body{padding:18px 20px;line-height:1.45}.kickerless{font-size:19px}#body h3{font-size:15px;font-weight:600}
.item .grow{min-width:0}.item b{font-weight:500}.item{padding:11px 8px}.item small{font-size:13px}.item .idtag{max-width:34%;white-space:normal;overflow-wrap:anywhere}
#body .transfer,.measure{background:var(--ghost)}.aside .btn{min-height:34px}.leafButton small{font-size:var(--code-size)}#leaf h3{font-size:20px}
#tools{padding:10px 14px}#query{font-size:14px;min-height:36px;background:var(--ghost)}#tree summary{font-weight:500}.leafButton[aria-current=true]{font-weight:500}
#body button,.aside .meta{white-space:normal;flex-wrap:wrap;overflow-wrap:anywhere}#body time{font-size:12px}#body .mono{overflow-wrap:anywhere}
#focusbar{overflow-wrap:anywhere}.focusName{white-space:nowrap;text-overflow:ellipsis;overflow:hidden;max-width:50%}
#empty{margin:8px 0;border-style:dashed;text-align:center;padding:clamp(28px,10vh,92px) 20px;background:var(--ghost)}
@keyframes enter{from{transform:translateY(7px);opacity:0}}
@keyframes slide{from{transform:translateX(20px);opacity:0}}
@keyframes veil{from{opacity:0}}
@media (prefers-reduced-motion:no-preference){
 button,summary,.node{transition:background-color .15s var(--ease),color .15s var(--ease),border-color .15s var(--ease),box-shadow .15s var(--ease),opacity .15s var(--ease),transform .15s var(--ease)}
 button:active:not(:disabled,.hit){transform:scale(.975)}.node:hover:not(.selected){transform:translateY(-1px)}
 .wire{transition:stroke .16s,opacity .16s}.wire.hot{stroke-width:2}.btn svg,.item>svg:last-child,summary>svg{transition:transform .18s var(--ease)}.item:hover>svg:last-child,.btn[data-act=open]:hover svg{transform:translateX(2px)}
 #library[open],#focusbar:not([hidden]){animation:enter .2s var(--ease)}.aside[open]{animation:slide .2s var(--ease)}dialog[open]::backdrop{animation:veil .18s var(--ease)}
}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
@media(max-width:900px){
 :root{--label:132px}.wrap{width:calc(100% - 24px)}.trackTitle,.cap,.overlabel{padding:0 10px;font-size:12px}.summaryIcon{display:none}
 .controls{padding:7px 9px}.summaryText .mono{display:none}
}
@media(max-width:680px){
 :root{--label:84px}.wrap{width:100%}.shell{border-radius:0;border-width:1px 0}.crumb{gap:6px;min-height:44px;padding:5px 10px}
 .brand{gap:5px;font-size:14px}.mark{display:none}.tabs .nav{font-size:12px;padding:6px}.nav svg{display:none}.tabs{gap:0}

 .controls{gap:4px;padding:5px 9px}.controls>.row{flex-wrap:nowrap;gap:4px}.tool,.choice button{font-size:12px;padding:5px 7px}.choice button{min-height:26px}
 .zoom .icon{width:30px;min-height:30px}.zoom .tool{min-width:40px}.cap{gap:4px;justify-content:center;padding:0 3px;font-size:11px}
 .trackTitle{justify-content:center;padding:0 2px;font-size:11px}.trackTitle>span{display:flex;flex-direction:column;justify-content:center;gap:2px;min-height:40px;padding:7px 0}
 .overlabel{font-size:11px;justify-content:center;padding:0 4px}.overlabel svg,#stats{display:none}#mini{padding:6px}.mapbox{height:30px}
 #summary{flex-wrap:wrap;padding:11px 12px;gap:8px}.summaryText{flex-basis:100%}.summaryText .context{font-size:11px}.summaryText h2{font-size:14px}.summaryText p{font-size:12px}
 #summary>.row{width:100%;justify-content:flex-end}#summary>.row button{font-size:12px;min-height:31px}.summaryText .mono{display:inline}
 footer{padding:6px 10px;font-size:11px}.footlink{font-size:11px}#focusbar{padding:6px 8px;gap:5px}.focusName{flex-basis:100%;max-width:100%}
 .aside{border:0}#library{border:0}.aside header,#library header{padding:9px 12px}#body{padding:14px}.aside .btn{min-height:38px}
}
@media(max-width:550px){.controls>.row{width:100%;justify-content:space-between}.controls .tool{min-height:29px}.controls .choice button{padding-inline:12px}}
@media(max-width:380px){.tabs .nav{padding:5px 4px}.crumb{padding-inline:8px}.trackTitle{font-size:10px}}
.aside{left:auto;right:0}.aside .item b{font-weight:550}
#column{position:absolute;top:48px;bottom:0;background:color-mix(in srgb,var(--accent) 4%,transparent);pointer-events:none}
.trackTitle>span{width:100%;margin-block:auto}.trackTitle small{margin-left:auto;font-size:11px;color:var(--sub);font-variant-numeric:tabular-nums}
.trackTitle.quiet{color:var(--sub)}.trackTitle.quiet svg{color:var(--sub)}
.neighbors{position:sticky;left:0;width:var(--view);height:100%;display:flex;align-items:center;padding:0 12px;gap:6px;pointer-events:none}
.near{display:inline-flex;align-items:center;gap:6px;font-size:12px;padding:7px 9px;border-radius:8px;color:var(--sub);pointer-events:auto;z-index:2;min-width:0}
.near.next{margin-left:auto}.near:hover,.near:focus-visible{background:var(--hover)}.near span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
@media (max-width:900px){.trackTitle small{display:none}}
@media (max-width:680px){.neighbors{padding:0 5px}.near{font-size:11px;padding:6px;gap:3px}.near:only-child{max-width:100%}.near:not(:only-child){max-width:48%}}
#body .transfer .mono{font-size:var(--code-size)}.summaryText p:empty{display:none}
@media (prefers-reduced-motion:no-preference){#column{transition:left .2s var(--ease)}#split.reading #leaf{animation:enter .16s var(--ease)}.near{animation:veil .16s var(--ease)}}
.timeline:has(#canvas:focus-visible)::after{content:'';position:absolute;inset:0 0 0 var(--label);box-shadow:inset 0 0 0 2px var(--accent);z-index:8;pointer-events:none}
#participants{gap:4px}#participants button{min-height:32px;font-size:13px;padding:5px 9px}#participants button:not(.primary){border:none;background:none;color:var(--sub)}#participants button:not(.primary):hover{color:var(--ink);background:var(--hover)}
@media (max-width:1020px){#participants button svg,.tool[data-act=jump] svg{display:none}#participants button,.controls .tool,.controls .choice button{padding-inline:7px;font-size:12px}.controls{gap:4px}}
@media (max-width:860px){#participants{order:-1;width:100%;justify-content:flex-end}.controls{padding:5px 8px}#participants #sessions{margin-right:auto}#participants button svg{display:block}}
@media (max-width:560px){#participants button svg,.controls #jumps svg{display:none}.controls{padding:3px 6px;gap:2px}.controls .row{width:auto;gap:2px;flex-wrap:nowrap}.controls #participants{width:100%;justify-content:space-between}.controls .tool,.controls .choice button,#participants button{padding-inline:5px}.zoom{margin-left:3px}.controls .zoom .tool{padding:3px;min-width:36px}.zoom .icon{width:25px}#summary{padding:9px 10px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px}.summaryText .mono{display:none}.summaryText .context{gap:6px}.summaryText h2{margin-top:2px}#summary>.row button{min-height:34px}.summaryText p{display:none}#summary>.row button svg{display:none}footer{padding:2px 10px}}
@media (max-width:420px){#jumps [data-val=plan]:disabled{display:none}.controls #jumps{gap:1px}.controls .choice button{padding-inline:5px}.controls .tool{padding-inline:4px}.controls #scaleGroup{margin-left:auto}}
/* Summary and graph share navigation in the exported page and the embedded viewer. */
#home .stagePlan{padding:9px 0 16px}
.stagePlan summary{font-size:15px;line-height:1.55}.stagePlan summary span{color:var(--sub);margin-left:14px;font-variant-numeric:tabular-nums;white-space:nowrap}
.stagePlan progress{display:block;width:100%;height:6px;accent-color:var(--green)}.stagePlan ol{padding:0;margin:6px 0 0;list-style:none}
.stagePlan .stage{display:grid;grid-template-columns:125px minmax(0,1fr) minmax(124px,22%);align-items:baseline;gap:14px;min-height:44px;width:100%;padding:10px 8px;border-bottom:1px solid var(--stroke);border-radius:0;text-align:left;color:var(--ink)}
.stagePlan .stage:not(:disabled):hover,.stagePlan .stage[aria-current=true]{background:var(--wash)}
.stageText b{font-weight:550}.stageText small{display:block;color:var(--sub);font-size:13px;margin-top:3px;line-height:1.4}
.stageRef{text-align:right;font-size:12px;color:var(--sub);overflow-wrap:anywhere}.stageState{font-weight:550;font-size:13px}
.stage.checked .stageState{color:var(--green)}.stage.checked .stageState:before{content:'✓ '}
.stage:is(.start,.resume,.progress,.revision) .stageState{color:color-mix(in srgb,var(--accent) 78%,var(--ink))}
.stage:is(.issue,.blocked,.invalid,.conflict) .stageState{color:var(--red)}.stage:is(.planned,.waiting) .stageState{color:var(--sub)}
@media(max-width:720px){.stagePlan .stage{grid-template-columns:1fr 1fr;gap:6px;padding:12px 3px}.stageText{grid-row:2;grid-column:1/-1}.stagePlan summary span{display:block;margin-left:17px}.stageRef{font-size:11px}}

main.wrap:has(#home:not([hidden])){min-height:0}
#home{flex:1;overflow:auto;scroll-padding:8px;padding:0 clamp(16px,4vw,48px) 36px;border-top:1px solid var(--stroke);overflow-wrap:anywhere;font-size:var(--content-size)}
#home:focus-visible{outline-offset:-3px}
#home>*{max-width:1120px;margin-inline:auto}
.homeTitle{display:flex;align-items:baseline;justify-content:space-between;gap:4px 16px;flex-wrap:wrap;padding:22px 0 16px;border-bottom:1px solid var(--stroke)}
.homeTitle h1{font-size:22px}#home p{color:var(--sub);margin-block:5px}.homeTitle strong{color:var(--ink);font-weight:550}
.workCounts{display:grid;grid-template-columns:repeat(4,1fr);gap:0;border-bottom:1px solid var(--stroke)}
.statusJump{display:flex;align-items:center;gap:8px;justify-content:center;min-height:48px;color:var(--ink);font-weight:500}
.statusJump b{font-variant-numeric:tabular-nums;font-size:17px}.statusJump:not(:disabled):hover{background:var(--wash)}
.statusJump:disabled{opacity:1;color:var(--sub);cursor:default}
#home [data-val=target] svg,#home [data-group=target] .item>svg:first-child{color:var(--accent)}
#home [data-val=check] svg,#home [data-group=check] .item>svg:first-child{color:var(--green)}
#home [data-val=test] svg,#home [data-group=test] .item>svg:first-child{color:var(--amber)}
#home [data-group=stop] .item>svg:first-child,#home [data-group=ask] .item>svg:first-child{color:var(--red)}
#home section:not([data-group=ask]):not([data-group=stop]) .item small{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
#home h2:focus{outline-offset:3px;scroll-margin-top:12px}
.workColumns{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:clamp(24px,4vw,56px)}
#home h2{font-size:17px;font-weight:600;margin-block:22px 7px}#home h2 span{color:var(--sub);font-size:14px;font-weight:500;margin-left:4px}
#home .item{border-radius:0;padding:11px 6px;background:transparent}#home .item:is(:hover,[aria-current=true]){background:var(--wash)}
#home .item[aria-current=true] b{text-decoration:underline;text-underline-offset:3px}#home .item small{font-size:max(13px,.93em);color:color-mix(in srgb,var(--sub) 82%,var(--ink))}
#home summary{cursor:pointer;padding:11px 0;font-weight:500}#home summary:hover{color:var(--blue)}#home details{border-bottom:1px solid var(--stroke)}
#home section summary{font-size:13px;color:var(--sub)}.breakdown section{padding:2px 0 14px}.breakdown section:first-child h3{display:none}
.metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;padding:15px 16px;background:var(--ghost);border-block:1px solid var(--stroke);margin-block:10px 4px;line-height:1.35}
.metric dt{color:var(--sub);font-size:13px}.metric dd{font-weight:600;letter-spacing:-.02em;font-variant-numeric:tabular-nums;font-size:18px;margin:4px 0 2px}.metric small{display:block;font-size:12px;font-weight:400;letter-spacing:normal;margin-top:3px}.metric dd.missing{font-size:15px;font-weight:500;color:var(--sub)}.attention dd,.attention small{color:color-mix(in srgb,var(--amber) 70%,var(--ink))}
.node.isCurrent{border-top:3px solid var(--t);padding-top:3px}.node.isChecked .flag svg{stroke-width:3}.node.isCurrent .flag svg,.node.isChecked .flag svg{width:14px;height:14px}
@media(max-width:860px){#views{order:-2}#participants{width:auto}#participants #sessions{margin-right:0}}
@media(max-width:720px){.workCounts{grid-template-columns:1fr 1fr}.statusJump{font-size:13px;gap:6px;min-height:38px;justify-content:start;padding:4px}.statusJump b{font-size:14px}.workColumns{display:block}.homeTitle{padding:14px 0 10px}.homeTitle h1{font-size:19px}#home h2{margin-top:17px;font-size:16px}.metrics{padding:10px 0;gap:10px}.metric dd{font-size:16px}}
@media(max-width:560px){.controls #views{flex:1}.controls #views button{flex:1;min-height:30px}.controls #participants{width:100%}.metrics{grid-template-columns:1fr}.metric{display:grid;grid-template-columns:1fr 2fr;gap:6px;align-items:baseline}.metric dd{margin:0}}
/* The read-only dashboard remains within the same scroll boundary as Summary. */
#insights{flex:1;overflow:auto;min-height:0;border-top:1px solid var(--stroke);font-size:var(--content-size);font-variant-numeric:tabular-nums;overflow-wrap:anywhere;scroll-padding-block:12px}
#insights:focus-visible{outline-offset:-3px}
.mPage{max-width:1250px;margin:auto;padding:22px clamp(14px,3vw,44px) 48px}
.mHeader,.mControls,.mSectionHead,.mGroups,.mData,.mVersions,.mInfo{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.mHeader,.mSectionHead{justify-content:space-between}
.mHeader{margin-bottom:20px;align-items:end}.mHeader h1,#insights>h1{font-size:22px;font-weight:650}
.mHeader p,.mMuted,.mData,.mPage small,.mSectionHead>span,.mRead span{color:var(--sub);font-size:max(12px,.92em);line-height:1.55}
.mHeader p{margin-top:5px}.mControls{gap:9px;min-width:0;max-width:100%}
.mSelect{display:grid;align-content:start;gap:5px;font-size:13px;font-weight:500;max-width:100%;min-width:0}
.mSelect span{color:var(--sub);font-size:12px}
.mSelect select{color:var(--ink);background:var(--paper);border:1px solid color-mix(in srgb,var(--sub) 62%,var(--paper));border-radius:7px;min-height:35px;max-width:190px;padding:4px 9px;text-overflow:ellipsis;font-family:inherit;font-weight:400}
.mSelect #m-scope{max-width:min(28vw,258px)}.mSelect select:hover{border-color:var(--blue)}
.mEmpty{padding:10px 0 18px;font-size:14px}
.mTop{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));border:1px solid var(--stroke);border-radius:12px;background:var(--paper);overflow:hidden}
.mKpi,.mLine{display:grid;align-items:start;gap:6px;position:relative;padding:16px 15px;min-width:0;overflow-wrap:anywhere}
.mKpi{grid-template-rows:auto 1fr auto}.mKpi+.mKpi{border-left:1px solid var(--stroke)}
.mKpi>span,.mLine>span{font-size:max(.94em,13px);font-weight:550;padding-right:10px}.mKpi strong{font-size:clamp(20px,1.8vw,26px);font-weight:600;letter-spacing:-.03em;align-self:end}
.mKpi:first-child{background:color-mix(in srgb,var(--green) 6%,var(--paper))}.mKpi:first-child strong{color:var(--teal)}
.mKpi svg,.mLine svg{position:absolute;right:9px;top:17px;color:var(--sub)}.mKpi:focus-visible,.mLine:focus-visible{outline-offset:-3px}
.mPage :is(.mBar,.mLegend,.mKpi,.mLine,.mGroups button):hover{background:var(--wash)}
.mData{gap:7px;margin:9px 0 18px}.mData span{flex:1}.mInfo{gap:2px;min-height:32px;font-weight:500;color:var(--blue)}
.mVisual{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(270px,1fr);gap:16px}.mPanel{background:var(--paper);padding:17px 19px;border:1px solid var(--stroke);border-radius:12px;min-width:0}
.mSectionHead{min-height:35px;gap:7px}.mSectionHead h2{font-size:16px;font-weight:600}.mPage .choice{flex-wrap:wrap}.mPage .choice button{padding:5px 10px;font-size:13px}
.mBars{display:grid;gap:3px;margin-top:12px}.mBar{display:grid;grid-template-columns:minmax(65px,1fr) minmax(60px,2fr) minmax(76px,.85fr);align-items:center;min-height:27px;font-size:13px;gap:12px;border-radius:4px}
.mBar span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mBar b{text-align:right;font-weight:550}.mBar>i{background:var(--soft);border-radius:3px}.mBar>i>i{display:block;border-radius:3px;height:9px;background:var(--blue)}
.mStrip{height:10px;display:flex;overflow:hidden;border-radius:3px;background:var(--soft);margin:14px 0 10px}
.mTone0{background:var(--teal)}.mTone1{background:var(--violet)}.mTone2{background:var(--blue)}.mTone3{background:var(--amber)}.mTone4{background:var(--sub)}
.mLegend{display:grid;width:100%;min-height:32px;grid-template-columns:8px 1fr auto 16px;align-items:center;gap:10px;padding:5px 2px;font-size:13px}.mLegend i{width:8px;height:8px;border-radius:2px}.mLegend svg{color:var(--sub)}
.mGroups{margin-top:22px;gap:6px 19px;border-bottom:1px solid var(--stroke);padding-top:4px;scroll-margin-top:12px}
.mGroups button{font-size:14px;min-height:39px;font-weight:500;color:var(--sub);border-bottom:2px solid transparent}
.mGroups button[aria-pressed=true]{color:var(--ink);border-color:var(--blue);font-weight:600}
.mLower>p{margin-top:12px}.mGrid{display:grid;grid-template-columns:1fr 1fr;column-gap:32px;margin-top:5px}
.mLine{padding:13px 24px 13px 5px;grid-template-columns:1.35fr 1fr;gap:5px 9px;border-bottom:1px solid var(--stroke);align-items:baseline}
.mLine>strong{font-size:1.02em;text-align:right;font-weight:600}.mLine>small{grid-column:1/-1}.mLine svg{right:1px;top:15px}
.mScroll{overflow:auto;max-height:380px;margin:14px 0}.mScroll table{border-collapse:collapse;font-size:13px;white-space:nowrap;width:100%;text-align:right}
.mScroll th,.mScroll td{border-bottom:1px solid var(--stroke);font-weight:400;padding:9px 13px}.mScroll thead th{position:sticky;top:0;background:var(--paper);color:var(--sub);font-weight:500}
.mScroll tr>:first-child{text-align:left;padding-left:4px}.mScroll tr:hover{background:var(--soft)}.mLink{color:var(--blue);font-weight:550;min-height:32px;overflow-wrap:anywhere}.mLink:hover{text-decoration:underline}
.mScroll small{display:block;font-size:12px}.mVersions{margin-top:12px}.mVersions .mSelect{max-width:100%;flex:1;min-width:min(100%,290px)}.mVersions select{width:100%;max-width:100%}
.mForecast summary,.mTrace summary{padding:9px 0;cursor:pointer;font-size:13px;font-weight:500}.mTrace{border-bottom:1px solid var(--stroke)}.mTrace summary{color:var(--sub)}.mTrace details{padding-left:12px}
.mRead{display:grid;gap:4px}.mRead strong{font-size:23px;font-weight:600}.mExplain{font-size:14px;margin:12px 0;color:var(--sub)}
@media(max-width:1110px){.mTop{grid-template-columns:repeat(3,minmax(0,1fr))}.mKpi:nth-child(n+4){border-top:1px solid var(--stroke)}.mKpi:nth-child(4){border-left:0}.mKpi{padding:14px 15px}.mKpi svg{top:15px}}
@media(max-width:790px){.mVisual,.mGrid{grid-template-columns:1fr}.mControls{width:100%}.mSelect{flex:1}.mSelect select,.mSelect #m-scope{width:100%;max-width:100%}.mPage{padding-top:16px}.mBar{min-height:32px}.mPanel{padding:12px 14px}.mLegend{min-height:36px}}
@media(max-width:540px){.mHeader h1{font-size:20px}.mHeader{margin-bottom:14px}.mPage{padding:15px 9px 28px}.mTop{grid-template-columns:repeat(2,minmax(0,1fr))}.mKpi{gap:4px;padding:12px 11px}.mKpi:nth-child(3){border-top:1px solid var(--stroke)}.mKpi:nth-child(odd){border-left:0}.mKpi:nth-child(4){border-left:1px solid var(--stroke)}.mKpi svg{top:14px;right:4px}.mKpi>span{font-size:12px}.mKpi strong{font-size:20px}.mKpi small{font-size:12px}.mControls{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.mControls label:first-child{grid-column:1/-1}.mSelect select{min-height:38px}.mBar{font-size:12px;gap:6px}.mGroups{gap:3px 14px}.mGroups button{font-size:13px}.mVisual{gap:12px}.mData{margin-bottom:12px}.mData svg:first-child{display:none}.mPage .choice{width:100%}.mPage .choice button{flex:1;min-height:32px;white-space:nowrap;padding:4px}}
.model,.eff{--tone:var(--sub);font-weight:550;color:color-mix(in srgb,var(--tone) 66%,var(--ink));display:inline-block}
.model.astra{--tone:#000}.model.deepseek{--tone:#4d6bfe}.model.qwen{--tone:#5945d0}
[data-scheme=dark] .model.astra{--tone:#fff}[data-scheme=dark] .model.deepseek{--tone:#6799fe}
[data-scheme=dark] .model.qwen{color:color-mix(in srgb,var(--tone) 42%,var(--ink))}
.eff.off{--tone:var(--sub)}.eff.minimal{--tone:#28a7bb}.eff.low{--tone:#18a66c}.eff.medium{--tone:#c89a19}.eff.high{--tone:#fc7f29}.eff.xhigh{--tone:#ec538c}.eff.max{--tone:#ee3948}
.eff,.actor .eff{font:500 11px/1.4 var(--mono);padding:0 4px;border-radius:4px;background:color-mix(in srgb,var(--tone) 11%,transparent);color:color-mix(in srgb,var(--tone) 56%,var(--ink))}
.node .actor{gap:4px;max-width:100%;width:100%}.node .actor b{font:500 10px/15px var(--mono);color:var(--sub);background:none;border:none;padding:0}.node .actor .model{flex:1;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.node .actor .eff{font-size:clamp(10px,var(--code-size),12px);max-width:45%;overflow:hidden;text-overflow:ellipsis}
.node .actor .model.astra{font-weight:500}.node .actor .model.deepseek,.node .actor .model.qwen{font-weight:600}.key{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:12px 0}.key .eff{font-size:12px}
#body .actor{white-space:normal;overflow-wrap:anywhere;min-height:28px}.metric dd.missing{font-size:16px}
</style>
</head>
<body>
<header><div class="wrap crumb">
 <div class="brand"><span class="mark" data-icon="flow"></span><span id="project"></span></div>
 <nav class="spacer tabs" aria-label="Project"><button class="nav" data-act="requirements"><span data-icon="book"></span>Requirements</button><button class="nav" data-act="overview"><span data-icon="map"></span>Overview</button></nav>
</div></header>
<main class="wrap">
 <div class="controls">
  <div id="views" class="choice" aria-label="Plan view" role="group"><button data-act="projectSummary" aria-pressed="true">Summary</button><button data-act="graph" aria-pressed="false">Graph</button><button data-act="metrics" aria-pressed="false">Metrics</button></div>
  <div class="row" id="jumps"><button class="tool" data-act="jump" data-val="past" title="Go to the first event"><span data-icon="left"></span>Start</button><button class="tool" data-act="jump" data-val="now" title="Go to the latest event"><span data-icon="target"></span>Latest</button><button class="tool" data-act="jump" data-val="plan" title="Go to upcoming work">Planned<span data-icon="right"></span></button></div>
  <div class="row" id="scaleGroup"><div class="choice" aria-label="Timeline scale" role="group"><button data-act="axis" data-val="step" title="One column per event">Steps</button><button data-act="axis" data-val="time" title="Space events by elapsed time">Time</button></div><div class="zoom"><button class="icon" data-act="zoom" data-val="-1" aria-label="Zoom out" data-icon="minus"></button><button id="scale" class="tool" data-act="zoom" data-val="0" title="Reset zoom"></button><button class="icon" data-act="zoom" data-val="1" aria-label="Zoom in" data-icon="plus"></button></div></div>
  <div class="row" id="participants"><button class="btn" data-act="sessions" id="sessions"></button><button class="btn" data-act="people" id="people"></button><button class="btn primary" data-act="pending" id="pending" hidden></button></div>
 </div>
 <p id="activityGap" role="status" class="mMuted" hidden></p>
 <section id="home" aria-label="Project summary" tabindex="0" hidden></section>
 <section id="insights" aria-label="Harness metrics" tabindex="0" hidden></section>
 <section id="shell" class="shell" aria-label="Project timeline">
 <h1 class="sr">Timeline</h1>
 <div id="focusbar" class="row" hidden></div>
 <div class="timeline"><div id="labels"></div><div id="canvas" tabindex="0" role="region" aria-label="Timeline. Use the arrow keys to select events or drag to pan."><div id="stage"></div></div></div>
 <div id="overview"><div class="overlabel"><span data-icon="flow"></span>Navigator</div><div id="mini"><div class="mapbox" id="mapbox" role="slider" tabindex="0" aria-label="Timeline position" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><svg id="map" preserveAspectRatio="none" aria-hidden="true"></svg><div id="window"></div></div><span id="stats"></span></div></div>
 <div id="summary" aria-live="polite"></div>
 </section>
 <div id="empty" hidden></div>
 <footer id="graphFooter"><span><span id="statusline"></span></span><button data-act="help" class="footlink"><span data-icon="help"></span>Timeline guide</button></footer>
</main>
<dialog class="aside" id="drawer" aria-labelledby="panelTitle"><header><button class="icon" id="panelBack" data-act="back" aria-label="Back" data-icon="left"></button><h2 id="panelTitle"></h2><button class="icon" data-act="close" aria-label="Close" data-icon="close"></button></header><div id="body"></div></dialog>
<dialog id="library" aria-labelledby="libraryTitle"><header><h2 id="libraryTitle"></h2><span id="resultCount" class="muted" aria-live="polite"></span><button class="icon" id="closeLibrary" aria-label="Close" data-icon="close"></button></header><div id="viewer"></div></dialog>`

function renderWorkspace(snapshot) {
  const data = JSON.stringify(snapshot).replaceAll('<', '\\u003c')
  return SHELL + '<script type="application/json" id="snapshot">' + data + '</script><script>(' + mount.toString() + ')()</script></body></html>'
}

async function mount(){
'use strict';
const browserScheme=matchMedia('(prefers-color-scheme: dark)');
function useBrowserTheme(){document.documentElement.dataset.scheme=browserScheme.matches?'dark':'light'}
useBrowserTheme();if(window.parent===window)browserScheme.addEventListener('change',useBrowserTheme);
const $=id=>document.getElementById(id);
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const paths={
 flow:'M4 5h4v4H4zM16 3h4v4h-4zM16 16h4v4h-4zM8 7h3q2 0 2-2h3M8 7h2q2 0 2 3v5q0 3 3 3h1',
 branch:'M3 15h18m-4-4 4 4-4 4M8 15c4 0 3-10 8-10h4m-3-3 3 3-3 3',book:'M5 4h15v16H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM8 4v16m4-11h5m-5 4h4',
 map:'M8 3h8v6H8zM2 15h7v6H2zM15 15h7v6h-7zM12 9v3M5.5 15v-3h13v3',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2',target:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 2v4m0 12v4M2 12h4m12 0h4M10 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
 left:'M20 12H4m6-6-6 6 6 6',right:'M4 12h16M14 6l6 6-6 6',plus:'M5 12h14M12 5v14',minus:'M5 12h14',
 close:'M6 6l12 12M6 18 18 6',reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',sessions:'M3 4h16v12H9l-5 4v-4H3zM7 8h8m-8 4h5',
 people:'M15 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 21a8 7 0 0 1 16 0M18 5a4 4 0 0 1 0 7m1 3c2 1 3 3 3 6',
 req:'M6 3h9l4 4v14H5V3h1m8 0v5h5M9 12h6m-6 4h4',ask:'M4 4h16v13H9l-5 4V4m6 5a2 2 0 1 1 3 2q-1 0-1 1m0 2v.1',
 stop:'M8 3h8l5 5v8l-5 5H8l-5-5V8zM12 8v5m0 3v.1',task:'M4 4h16v16H4zM8 12l3 3 5-6',test:'M8 3h8M10 3v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3M8 14h8',
 check:'M4 13l5 5L20 6',help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 4 3q-1 0-1 2m0 3v.2',return:'M3 7h11a6 6 0 0 1 0 12H9M8 2 3 7l5 5'
};
function icon(k,size=17){return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'}
document.querySelectorAll('[data-icon]').forEach(x=>x.innerHTML=icon(x.dataset.icon));
function button(action,title,v='',cls='btn',attr=''){return '<button class="'+cls+'" data-act="'+action+'" data-val="'+esc(v)+'" '+attr+'>'+title+'</button>'}
// Shared by the journal reader and the sandboxed viewer. Only immutable IDs join
// work to a scope. Neither ordering nor a dependency grants authority to act.
// The plan keeps one append-only sequence per fact. Only a pinned, current
// revision can be used. Invalid links stop their consumers, not other work.
function taskContexts(plan) {
  const latest = new Map(), invalid = new Set(), result = new Map()
  const text = s => typeof s === 'string' && s.trim()
  for (const entry of Array.isArray(plan.context) ? plan.context : []) {
    const id = entry?.id, version = entry?.version
    if (!text(id) || !Number.isSafeInteger(version) || version < 1 ||
        !['fact','assumption','decision','question'].includes(entry.kind) ||
        !text(entry.source) || !text(entry.text) || (latest.get(id)?.version ?? 0) >= version) {
      invalid.add(id); continue
    }
    latest.set(id, { id, version, kind: entry.kind, text: entry.text, source: entry.source })
  }
  for (const row of plan.requirements) {
    if (!row || row.contextRefs === undefined) continue
    const entries = [], review = [], seen = new Set()
    if (!Array.isArray(row.contextRefs)) review.push(row.id)
    else for (const ref of row.contextRefs) {
      const id = ref?.id, current = latest.get(id)
      if (!current || invalid.has(id) || seen.has(id)) { review.push(text(id) ? id : row.id); continue }
      seen.add(id)
      entries.push(current)
      if (current.version !== ref.version || current.kind === 'question') review.push(id)
    }
    result.set(row.id, { entries, review })
  }
  return result
}

function validPlanId(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-][A-Za-z0-9._:-]{0,95}$/.test(value) && !Object.hasOwn(Object.prototype, value)
}

function validCriteria(criteria) {
  return criteria === undefined || (Array.isArray(criteria) && criteria.length > 0 && criteria.length <= 100 &&
    criteria.every(c => validPlanId(c?.id) && typeof c.text === 'string' && c.text.trim()) &&
    new Set(criteria.map(c => c.id)).size === criteria.length)
}

function validReview(e, parent) {
  if (e.reviewRequired !== undefined && (e.op !== 'submit' || e.reviewRequired !== true)) return false
  if (e.review === undefined) return e.op !== 'checked' || !parent?.reviewRequired
  return e.op === 'checked' && ['intent','scenario','observed'].every(key =>
    typeof e.review?.[key] === 'string' && e.review[key].trim() && e.review[key].length <= 512)
}

function requirementLinks(requirements, contexts = new Map()) {
  const rows = new Map(requirements.map(row => [row.id, row])), result = new Map()
  const pending = new Map(), queue = []
  for (const [id, row] of rows) {
    const replacedBy = typeof row.replacedBy === 'string' && row.replacedBy.trim() ? row.replacedBy.trim() : null
    const inactive = (row.withdrawn !== undefined && row.withdrawn !== false) || !!replacedBy
    const context = contexts.get(id)
    const invalidCriteria = !validCriteria(row.criteria)
    result.set(id, { inactive, replacedBy, invalidCriteria, reasons: [], dependencies: [], dependents: [],
      ...(context && { context }),
      get needsReview() { return invalidCriteria || this.reasons.length > 0 || !!context?.review.length },
    })
  }
  for (const [id, row] of rows) {
    const item = result.get(id), refs = row.dependsOn === undefined ? [] : row.dependsOn
    if (!Array.isArray(refs) || (row.replacedBy != null && !item.replacedBy)) item.reasons.push(id)
    let count = 0
    const unique = new Set()
    for (const ref of Array.isArray(refs) ? refs : []) {
      const target = ref?.id, other = result.get(target)
      if (!validPlanId(target) || unique.has(target)) { item.reasons.push(id); continue }
      unique.add(target)
      item.dependencies.push(target)
      if (other) { other.dependents.push(id); count++ }
      if (!other || other.inactive || !['number','string'].includes(typeof ref.version) || !String(ref.version).trim() ||
          String(rows.get(target).version) !== String(ref.version)) item.reasons.push(target)
    }
    pending.set(id, count)
    if (!count) queue.push(id)
  }
  // Propagate the immediate reason, not the whole transitive closure. Nodes
  // left over are in, or depend on, a cycle. Never recurse on project input.
  for (let i = 0; i < queue.length; i++) {
    const id = queue[i], item = result.get(id)
    for (const child of item.dependents) {
      const next = result.get(child)
      if (item.needsReview && !next.reasons.includes(id)) next.reasons.push(id)
      pending.set(child, pending.get(child) - 1)
      if (!pending.get(child)) queue.push(child)
    }
  }
  for (const [id, n] of pending) if (n) {
    const item = result.get(id)
    for (const dep of item.dependencies) if (pending.get(dep) && !item.reasons.includes(dep)) item.reasons.push(dep)
  }
  return result
}

// The owner's list is independent of the decomposition. Bind only the conditions
// for this work, so a change elsewhere does not discard an unrelated observation.
function ownerInputs(scopes) {
  const inputs = new Map()
  for (const group of Array.isArray(scopes) ? scopes : []) {
    if (!Array.isArray(group?.conditions) || !Array.isArray(group.steps)) continue
    const mapped = new Map(group.steps.map(s => [s?.work, []]))
    for (const c of group.conditions) mapped.get(c?.work)?.push([c?.id, c?.text, c?.criterionId])
    for (const [work, rows] of mapped) inputs.set(work, [group.id, group.source, rows])
  }
  return inputs
}

// Recover the independent list from the first planning event (and later additions).
// Never infer a withdrawal simply because a row disappeared from the editable plan.
function originalScopes(events) {
  const saved = new Map()
  for (const e of events) {
    const o = e?.originalScope
    if (!validPlanId(o?.id) || !Array.isArray(o.works) || !Array.isArray(o.conditions)) continue
    if (!saved.has(o.id)) saved.set(o.id, { id:o.id, title:o.title, source:o.source, works:new Set(), conditions:new Map() })
    const group = saved.get(o.id)
    for (const work of o.works) if (validPlanId(work)) group.works.add(work)
    for (const c of o.conditions) if (validPlanId(c?.id) && !group.conditions.has(c.id)) group.conditions.set(c.id, c)
  }
  return saved
}

function checkOwner(group, previous, requirements, original) {
  const seen = new Set(), linked = new Set(), gaps = new Set(), omitted = []
  const filled = s => typeof s === 'string' && !!s.trim()
  function gap(key, step) {
    gaps.add(key)
    if (step) (step.gaps ??= []).push(key)
  }
  if (!filled(group.source)) for (const s of previous.values()) gap('source', s)
  if (!Array.isArray(group.conditions) || !group.conditions.length) gap('conditions')
  for (const c of Array.isArray(group.conditions) ? group.conditions : []) {
    const step = previous.get(c?.work), req = requirements?.get(step?.requirement)
    if (!validPlanId(c?.id) || seen.has(c.id) || !filled(c.text) || !step || step.status === 'invalid' ||
        !filled(req?.source) || !validCriteria(req.criteria) || !req.criteria?.some(a => a.id === c.criterionId)) {
      gap(validPlanId(c?.id) ? c.id : 'condition', step)
    } else linked.add(step.work)
    seen.add(c?.id)
  }
  for (const [work, step] of previous) if (!linked.has(work)) gap(work, step)
  if (original) {
    for (const work of original.works) if (!previous.has(work)) gap(work)
    for (const c of original.conditions.values()) if (!seen.has(c.id)) {
      gap(c.id, previous.get(c.work))
      omitted.push(c)
    }
  }
  return { gaps: [...gaps], ...(omitted.length && { omitted }) }
}

// A version change before execution retains the original work and its owner conditions.
function matchesIntent(start, intent) {
  if (!start) return true
  if (start.op !== 'start' || start.requirement !== intent.requirement) return false
  const version = String(intent.version)
  if (start.plannedVersion === undefined) return start.version === version
  return start.plannedVersion === version && start.version !== version && start.agent?.role === 'architect' &&
    typeof start.detail === 'string' && !!start.detail.trim() && typeof start.next === 'string' && !!start.next.trim()
}

function scopeProgress(scopes, intents, heads, assess, requirements, stamps, originals = new Map()) {
  const groups = Array.isArray(scopes) ? [...scopes] : []
  const present = new Set(groups.map(g => g?.id))
  for (const g of originals.values()) if (!present.has(g.id)) groups.push({ id:g.id, title:g.title, steps:[] })
  const claimed = new Set(), duplicates = new Set(), ids = new Set()
  for (const group of groups) for (const s of Array.isArray(group?.steps) ? group.steps : []) {
    if (claimed.has(s?.work)) duplicates.add(s?.work)
    claimed.add(s?.work)
  }
  return groups.map(group => {
    const id = String(group?.id ?? ''), title = String(group?.title ?? id).slice(0,200)
    const previous = new Map(), steps = [], original = originals.get(id), unconfirmed = []
    const invalid = !validPlanId(id) || ids.has(id) || !Array.isArray(group?.steps) || !group.steps.length
    ids.add(id)
    if (invalid) return { id, title, invalid:true, steps, total:0, checked:0, complete:false,
      gaps:original ? [...original.works] : ['steps'] }
    const tracked = !!original || group.conditions !== undefined || group.steps.some(s => heads.get(s?.work)?.[0]?.ownerStamp)
    for (const spec of group.steps) {
      const work = typeof spec?.work === 'string' ? spec.work : ''
      const list = heads.get(work) ?? [], intent = intents.get(work), last = list[0] ?? intent
      const deps = spec?.dependsOn ?? []
      const broken = !work || duplicates.has(work) || !last || !Array.isArray(deps) ||
        deps.some(d => typeof d !== 'string' || !previous.has(d)) || new Set(deps).size !== deps.length
      const dependsOn = broken ? [] : deps.slice()
      const changed = last?.ownerStamp && last.ownerStamp !== stamps?.get(work)
      const status = broken ? 'invalid' : list.length > 1 ? 'conflict' : assess(last) ||
        (changed ? 'stale' : list.length ? last.op : 'planned')
      // A manually added step can precede its intent. Report the gap, never emit undefined.
      const item = { work, status, dependsOn, waiting:[],
        ...(last && { event:last.id, requirement:last.requirement }),
        version: String(last?.version ?? ''), title: String(last?.title ?? work).slice(0,160),
        next: String(last?.next ?? intent?.next ?? intent?.detail ?? '').slice(0,320) }
      if (tracked && status === 'checked' && (!last.ownerStamp || !last.review ||
          !requirements?.get(last.requirement)?.criteria?.every?.(c => last.observations?.some(o => o.criterionId === c.id && o.detail?.trim?.())))) {
        item.unconfirmed = true
        unconfirmed.push(work)
      }
      if (['blocked','question','issue','handoff','pause'].includes(status) && last.detail) item.reason = String(last.detail).slice(0,240)
      previous.set(work, item)
      steps.push(item)
    }
    const review = tracked ? checkOwner(group, previous, requirements, original) : null
    for (const item of steps) {
      item.waiting = item.dependsOn.filter(d => {
        const prior = previous.get(d)
        return prior.status !== 'checked' || prior.gaps?.length || prior.unconfirmed
      })
      if (item.waiting.length && ['planned','checked'].includes(item.status)) item.status = 'waiting'
      if (item.waiting.length && !item.reason) item.reason = 'Нужна проверка: ' + item.waiting.slice(0,5).join(', ')
    }
    const checked = steps.filter(s => s.status === 'checked').length
    return { id, title, steps, total: steps.length, checked,
      ...(tracked && { ...review, ...(unconfirmed.length && { unconfirmed }),
        complete: !review.gaps.length && !unconfirmed.length && checked === steps.length }) }
  })
}

if (typeof module !== 'undefined') module.exports = { matchesIntent, originalScopes, ownerInputs, requirementLinks, scopeProgress, taskContexts, validReview, validCriteria, validPlanId }
const lanes={req:['Requirements','violet','Requirement'],ask:['Questions','amber','Question'],stop:['Blockers','red','Blocker'],task:['Tasks','blue','Task'],test:['Checks','teal','Check']};
let snapshot=JSON.parse($('snapshot').textContent);
let plan=snapshot.plan??{requirements:[]};
let people=Object.create(null),byId=new Map();
const requireText=(x,name)=>{if(typeof x!=='string'||!x.trim())throw Error('Missing field: '+name+'.');return x.trim()};
const safeId=(x,name)=>{const s=requireText(x,name);if(!/^[a-zA-Z0-9_-][a-zA-Z0-9._:-]{0,95}$/.test(s)||Object.hasOwn(Object.prototype,s))throw Error('Invalid ID: '+name);return s};
const list=(value,name)=>{if(!Array.isArray(value))throw Error('Expected a list: '+name);return value};
function loadRequirements(){
 for(const row of list(plan.requirements,'requirements')){
  const id=safeId(row?.id,'id');if(byId.has(id))throw Error('Duplicate ID: '+id);
  const path=list(row.path??[],'path').map(t=>requireText(t,'topic'));
  if(path.length>12)throw Error('Topic depth exceeds 12: '+id);
  const criteria=validCriteria(row.criteria)?(row.criteria??[]):[];
  const withdrawn=row.withdrawn!==undefined&&row.withdrawn!==false;
  const dependsOn=Array.isArray(row.dependsOn)?row.dependsOn.filter(d=>validPlanId(d?.id)):[];
  const replacedBy=row.replacedBy===undefined||row.replacedBy===null?null:safeId(row.replacedBy,'replacedBy');
  const note=row.implementation;
  const implementation=note&&typeof note.text==='string'&&note.text.trim()&&note.text.length<=480&&
    ['number','string'].includes(typeof note.version)&&String(note.version).trim()?
    {version:String(note.version),text:note.text.trim()}:null;
  byId.set(id,{id,criteria,implementation,withdrawn,contextRefs:row.contextRefs,mandate:row.mandate,path:path.length?path:['Uncategorized'],title:requireText(row.title,'title'),text:String(row.text??''),version:String(row.version??''),source:String(row.source??''),dependsOn,replacedBy});
 }
 const links=requirementLinks(plan.requirements,taskContexts(plan));
 for(const r of byId.values())r.links=links.get(r.id)??{inactive:r.withdrawn,reasons:[],dependencies:[],dependents:[],replacedBy:null};
}
function requirementLinksOf(r){return r.links||{inactive:!!r.withdrawn,reasons:[],dependencies:[],dependents:[],replacedBy:null}}
function requirementInactive(r){return !!r.withdrawn||requirementLinksOf(r).inactive}
function requirementNeedsReview(r){return !requirementInactive(r)&&requirementLinksOf(r).needsReview}
function checkWarning(req,record){
 return req?.links?.inactive?'Inactive requirement':req?.links?.invalidCriteria?'Check criteria':req?.links?.context?.review.length?'Review context':req?.links?.needsReview?'Review dependencies':
   record?.ownerStamp&&record.ownerStamp!==ownerStamps.get(record.work)?'Review owner conditions':
   record?.conditions!==undefined&&record.version===req.version&&record.conditions!==(record.contextBound?req.contextDigest:req.digest)?
   (req.digest?'Conditions changed without a new version':'Could not verify conditions') : '';
}
function requirementCounted(r){return !requirementInactive(r)&&!requirementLinksOf(r).needsReview}
function countedChecks(r){return (state?.checked??[]).filter(n=>n.req?.id===r.id&&n.record?.op==='checked'&&!n.stale&&String(n.record.version)===r.version&&requirementCounted(r))}
function checkReason(r,n,conflicts){return r.withdrawn?'withdrawn':requirementLinksOf(r).replacedBy?'replaced':conflicts.has(n)?'conflict':requirementNeedsReview(r)?'review':'past'}
// Match scope.cjs on the original JSON values, before any display normalization.
const ownerStamps=new Map();
async function verifyConditions(rows){
 ownerStamps.clear();
 const needed=new Set(rows.filter(e=>e?.conditions!==undefined).map(e=>e.requirement));
 if(!needed.size||!window.crypto?.subtle)return;
 const encoder=new TextEncoder();
 async function fingerprint(fields){
  const hash=await crypto.subtle.digest('SHA-256',encoder.encode(JSON.stringify(fields)));
  return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
 }
 await Promise.all([...ownerInputs(plan.scopes)].map(async ([work,fields])=>{
  try{ownerStamps.set(work,await fingerprint(fields))}catch{ /* A missing stamp cannot confirm work. */ }
 }));
 await Promise.all(plan.requirements.map(async row=>{
  const req=byId.get(row.id.trim());
  if(!needed.has(req.id))return;
  const values=[row.title,row.text,row.source,row.criteria,row.mandate];
  try{
   req.digest=await fingerprint(values);
   if(req.links.context)req.contextDigest=await fingerprint([...values,row.contextRefs,req.links.context]);
  }catch{ /* Without a verified digest, a stamped event cannot establish current work. */ }
 }));
}

function contextReason(r,id){
 const entry=r.links.context.entries.find(item=>item.id===id);
 if(!entry)return 'Missing or invalid context: '+id;
 if(entry.kind==='question')return 'Open question: '+entry.text;
 const pin=Array.isArray(r.contextRefs)&&r.contextRefs.find(ref=>ref?.id===id)?.version;
 return Number.isSafeInteger(pin)&&pin!==entry.version?'Version '+pin+' → '+entry.version+': '+entry.text:'Check context link: '+id;
}
function contextView(r){
 const c=r.links.context;if(!c)return '';
 const rows=c.entries.map(item=>'<p class="body">'+esc(item.kind)+' · '+esc(item.id)+' v'+esc(item.version)+': '+esc(item.text)+'</p><p class="source">'+esc(item.source)+'</p>');
 if(!requirementInactive(r))for(const id of c.review)rows.push('<p class="handoff"><strong>Needs review.</strong> '+esc(contextReason(r,id))+'</p>');
 return section('Context',rows.join(''));
}
function reviewView(r){
 return countedChecks(r).filter(n=>n.record.review).map(n=>{
  const v=n.record.review;
  return section('Independent check','<p>Build: '+esc(n.record.build)+'</p><p>Intent: '+esc(v.intent)+'</p><p>Scenario: '+esc(v.scenario)+'</p><p>Observed: '+esc(v.observed)+'</p>');
 }).join('');
}
function workTitle(n){
 const start=n.record?.work?get(n.record.work):null;
 return start?.title||n.record?.work||n.title;
}
function stepButtons(n,extra=''){
 const name='<span class="sr"> · '+esc(workTitle(n))+(extra?' · '+esc(extra):'')+'</span>';
 return row(button('follow','Open step'+name,n.id)+button('goto','Show on timeline'+name,n.id));
}
function checkEvidence(n,o,why){
 const version=n.record.version||'not set',title=esc(workTitle(n)),same=String(n.record.version)===n.req.version;
 const label=why==='conflict'?'Conflict · '+title+' · version '+esc(version)+' is not counted':
  why==='withdrawn'?'Withdrawn · '+title+' · version '+esc(version)+' is not counted':
  why==='replaced'?'Replaced · '+title+' · version '+esc(version)+' is not counted':
  why==='review'?'Needs review · '+title+' · version '+esc(version)+' is not counted':
  'Past check · version '+esc(version)+(same?' · '+esc(n.warning||'Not the current result'):' · current version '+esc(n.req.version||'not set'));
 return '<p class="handoff"><strong>'+label+'</strong>'+(why==='past'&&!same&&n.warning?' · '+esc(n.warning):'')+'<br>'+esc(o.detail)+'</p>'+stepButtons(n);
}
function openWorkSection(r,groups){
 if(!groups.length)return '';
 return section(r.withdrawn?'Withdrawn work':'Open work',paged('criteria',groups,steps=>{
  const first=steps[0],conflict=steps.length>1;
  const label=r.withdrawn?'Withdrawn':conflict?'Conflict · '+steps.length+' variants':first.stale?'Past check · version '+(first.record?.version||'not set')+(first.warning?' · '+first.warning:''):status(first);
  const body=conflict?steps.map(n=>{
   const stateText=r.withdrawn?'Withdrawn':n.stale?(n.warning||'Past check · version '+(n.record?.version||'not set')):status(n);
   return '<p class="handoff"><b class="mono">'+esc(n.id)+'</b> · '+esc(stateText)+'</p>'+stepButtons(n,n.id);
  }).join(''):stepButtons(first);
  return '<div class="measure"><p class="handoff"><strong>'+esc(workTitle(first))+'</strong> · '+esc(label)+'</p>'+body+'</div>';
 }));
}
// The author describes the mechanism. Never infer it from raw tool output or evidence.
function implementationView(r){
 const note=r.implementation,previous=note&&note.version!==r.version;
 const content=!note?'<p class="muted">No explanation recorded for this version.</p>':
  (previous?'<p class="handoff"><strong>Previous version: '+esc(note.version)+'.</strong> Needs review.</p>':'')+
  '<p class="body">'+esc(note.text)+'</p>';
 return section('How it works',content);
}
function requirementLinkButton(id){return byId.has(id)?'<button class="btn" data-req-link="'+esc(id)+'" aria-label="Open requirement '+esc(id)+'">'+esc(id)+'</button>':'<span class="muted">'+esc(id)+' (not found)</span>'}
// Inactive, review and verification states stay plain text in the search tree; the card carries navigation.
function requirementStatus(r){
 const l=requirementLinksOf(r);
 if(r.withdrawn)return 'Withdrawn';
 if(l.replacedBy)return 'Replaced';
 if(l.needsReview)return 'Needs review';
 if(!r.criteria.length)return 'No criteria';
 if(graphError||!state?.nodes)return '';
 const fresh=countedChecks(r),covered=new Set();
 for(const n of fresh)if(Array.isArray(n.record.observations))for(const o of n.record.observations)if(r.criteria.some(c=>c.id===o?.criterionId))covered.add(o.criterionId);
 if(covered.size===r.criteria.length)return 'Current checks';
 if(covered.size)return 'Partial checks';
 return state.nodes.some(n=>n.req?.id===r.id&&n.record?.op==='checked'&&!fresh.includes(n))?'Past checks':'No observations';
}
function linksView(r){
 const l=requirementLinksOf(r),parts=[];
 if(l.replacedBy)parts.push('<p class="handoff"><strong>Replaced.</strong> Superseded by '+requirementLinkButton(l.replacedBy)+'. Not counted as current.</p>');
 if(l.invalidCriteria)parts.push('<p class="handoff"><strong>Check criteria.</strong> Each needs a unique ID and text.</p>');
 const dependencies=l.reasons;
 if(dependencies.length&&!requirementInactive(r))parts.push('<p class="handoff"><strong>Needs review.</strong> Linked requirements need review: '+dependencies.map(id=>id===r.id?'<span class="muted">this requirement</span>':requirementLinkButton(id)).join(' ')+'. Checks for this version are not counted until review.</p>');
 const edges=Array.isArray(r.dependsOn)?r.dependsOn:l.dependencies.map(id=>({id}));
 if(edges.length)parts.push('<p class="handoff"><strong>Depends on:</strong> '+edges.map(d=>{
  if(!byId.has(d.id))return '<span class="muted">'+esc(d.id)+(d.version!==undefined?' · version '+esc(String(d.version)):'')+' · not found</span>';
  const pin=d.version===undefined?'':' · version '+esc(String(d.version)),now=String(byId.get(d.id).version??'not set');
  return requirementLinkButton(d.id)+(pin?'<span class="muted">'+pin+(String(d.version)!==now?' → now '+esc(now):'')+'</span>':'');
 }).join(' ')+'</p>');
 if(l.dependents.length)parts.push('<p class="handoff"><strong>Needed by:</strong> '+l.dependents.map(requirementLinkButton).join(' ')+'</p>');
 return parts.length?section('Links',parts.join('')):'';
}
function criteriaView(r){
 const pending=(state.pending??[]).filter(group=>group[0]?.req?.id===r.id);
 if(!r.criteria.length){
  if(graphError)return section('Criteria','<p class="muted">No criteria recorded for this requirement.</p><p class="muted">History unavailable. Current checks cannot be shown.</p>');
  const current=countedChecks(r),counted=new Set(current),conflicts=new Set(pending.filter(g=>g.length>1).flat());
  const past=(state.nodes??[]).filter(n=>n.req?.id===r.id&&n.record?.op==='checked'&&!counted.has(n));
  const body='<p class="muted">No criteria recorded for this requirement.</p>'+(current.length?'<p class="muted">Checks recorded for this version:</p>'+current.map(n=>'<div class="measure"><p class="handoff">'+esc(n.note)+'</p>'+stepButtons(n)+'</div>').join(''):'<p class="muted">No independent check recorded for this version.</p>')+past.map(n=>'<div class="measure">'+checkEvidence(n,{detail:n.note},checkReason(r,n,conflicts))+'</div>').join('');
  return section('Criteria',body)+openWorkSection(r,pending);
 }
 const criteriaHtml=r.criteria.map(c=>'<p class="handoff"><b class="mono">'+esc(c.id)+'</b> · '+esc(c.text)+'</p>').join('');
 if(graphError)return section('Criteria',criteriaHtml+'<p class="muted">History unavailable. Current checks cannot be shown.</p>');
 const current=r.version||'not set',inactive=requirementInactive(r),review=requirementNeedsReview(r);
 const fresh=countedChecks(r),groups=pending;
 const evidence=new Map(r.criteria.map(c=>[c.id,[]]));
 for(const n of fresh)if(Array.isArray(n.record.observations))for(const o of n.record.observations){
  const list=evidence.get(o?.criterionId);
  if(list&&typeof o.detail==='string'&&o.detail.trim())list.push({n,o});
 }
 const general=fresh.filter(n=>!Array.isArray(n.record.observations)||!n.record.observations.length);
 const history=new Map(r.criteria.map(c=>[c.id,[]]));
 // A revision is now the head. Earlier observations still belong to their
 // original versions, even after the new version has itself been checked.
 const conflicts=new Set(groups.filter(g=>g.length>1).flat());
 const counted=new Set(fresh);
 for(const n of state.nodes){
  if(n.req!==r||n.record?.op!=='checked'||counted.has(n)||!Array.isArray(n.record.observations))continue;
  const why=checkReason(r,n,conflicts);
  for(const o of n.record.observations){
   const list=history.get(o?.criterionId);
   if(list&&typeof o.detail==='string'&&o.detail.trim())list.push({n,o,why});
  }
 }
 const generalPast=(state.nodes??[]).filter(n=>n.req===r&&n.record?.op==='checked'&&!counted.has(n)&&(!Array.isArray(n.record.observations)||!n.record.observations.length));
 const covered=r.criteria.filter(c=>evidence.get(c.id).length).length,open=!inactive&&groups.length>0;
 const summary='<p class="handoff"><strong>Criteria covered: '+covered+' of '+r.criteria.length+' · version '+esc(current)+'.</strong>'+(r.withdrawn?' The requirement is withdrawn.':requirementLinksOf(r).replacedBy?' The requirement is replaced; checks for this version are not counted.':review?' Linked requirements need review; checks for this version are not counted.':open?' Open work remains; coverage is not final.':covered?' A check is not owner acceptance.':'')+'</p>';
 const blocks=r.criteria.map(c=>{
  const found=evidence.get(c.id),past=history.get(c.id);
  let html='<p class="handoff"><b class="mono">'+esc(c.id)+'</b> · '+esc(c.text)+'</p>';
  if(found.length)html+=found.map(({n,o})=>'<p class="handoff"><strong>Checked on version '+esc(n.record.version||'not set')+'</strong> · '+esc(workTitle(n))+'<br>'+esc(o.detail)+'</p>'+stepButtons(n)).join('');
  else html+='<p class="handoff"><strong>'+(inactive?'Not counted.':review?'Awaiting review.':'Gap.')+'</strong> '+(r.withdrawn?'The requirement is withdrawn.':requirementLinksOf(r).replacedBy?'The requirement is replaced.':review?'No current check is counted until the linked change is reviewed.':'No check on version '+esc(current)+'.')+'</p>';
  html+=past.map(({n,o,why})=>checkEvidence(n,o,why)).join('');
  return '<div class="measure">'+html+'</div>';
 }).join('');
 let result=section('Criteria',summary+blocks);
 if(general.length||generalPast.length)result+=section('Checks without criteria','<p class="muted">These checks do not name a criterion, so they do not cover the criteria above.</p>'+general.map(n=>'<div class="measure"><p class="handoff"><strong>'+esc(workTitle(n))+'</strong> · checked version '+esc(n.record.version||'not set')+'</p>'+stepButtons(n)+'</div>').join('')+generalPast.map(n=>'<div class="measure">'+checkEvidence(n,{detail:n.note},checkReason(r,n,conflicts))+'</div>').join(''));
 if(groups.length)result+=openWorkSection(r,groups);
 return result;
}
let dateFormat;
function clock(t){return dateFormat.format(t*60000).replace(',','')}
function loadGraph(){
 const table=new Map(),edges=new Map(),sessions=[];
 for(const item of list(plan.sessions??[],'sessions')){
  const id=safeId(item?.id,'session.id');if(table.has(id))throw Error('Duplicate session: '+id);
  table.set(id,true);sessions.push([id,requireText(item.title,'session.title'),String(item.started??''),String(item.status??'')]);
 }
 if(snapshot.eventError)throw Error(snapshot.eventError);
 const journal=snapshot.journal??{version:1,events:[]};
 if(journal.version!==1)throw Error('Unsupported event log format.');
 const extra=list(journal.events,'events'),history=new Map(),linked=new Set();
 const events=list(plan.events??[],'events').concat(extra),saved=new Set(extra);
 if(events.length>25000)throw Error('This version can display up to 25000 events.');
 let color=0;
 // Only reviewers and ends of a join need ancestor membership. Forks share unchanged paths.
 const keys=new Map(),index=id=>{if(!keys.has(id))keys.set(id,keys.size)};
 for(const row of extra){
  if(row?.op==='resolve'&&Array.isArray(row.parents))for(const id of row.parents)index('e:'+id);
  if(row?.op==='issue'||row?.op==='checked')index('s:'+row.session);
 }
 // One bit per level, independent of the length of the history.
 const topBit=2**Math.floor(Math.log2(keys.size||1));
 function union(a,b){return !a||a===b?b:!b?a:[union(a[0],b[0]),union(a[1],b[1])]}
 function member(set,id,insert=false){
  if(!keys.has(id))return insert?set:false;
  const key=keys.get(id);let leaf=true;
  if(insert){
   for(let bit=topBit;bit;bit>>=1)leaf=key&bit?[null,leaf]:[leaf,null];
   return union(set,leaf);
  }
  for(let bit=1;bit<=topBit&&set;bit*=2)set=set[Number(!!(key&bit))];
  return !!set;
 }
 const review=r=>r.op==='checked'||r.op==='issue';
 for(const row of extra){
  const sid=safeId(row?.session,'session'),work=safeId(row.work,'work'),id=safeId(row.id,'event.id');
  if(!table.has(sid)){table.set(sid,true);sessions.push([sid,'Session · '+sid.slice(-8),'','From journal'])}
  const parents=list(row.parents,'parents'),join=row.op==='resolve';
  const validParents=join?parents.length>=2&&new Set(parents).size===parents.length:
   row.op==='plan'?id==='plan:'+work&&!parents.length&&row.planned===true&&row.agent?.role==='architect'&&row.agent.id===sid&&!!row.conditions:
   row.op==='start'?work===id&&!parents.length:parents.length===1;
  if((row.op!=='plan'&&row.planned!==undefined)||history.has(id)||id!==row.id||work!==row.work||!row.requirement||!row.version||!validParents){
   throw Error('Check event IDs and links in the log.');
  }
  // Only ancestors count: another machine may have continued the same step.
  let ancestors;
  for(const key of parents){
   const parent=history.get(key);
   if(!parent||parent.row.op==='plan'||parent.row.work!==work||parent.row.requirement!==row.requirement)throw Error('Missing previous step for '+id);
   linked.add(key);
   ancestors=union(ancestors,parent.ancestors);
  }
  if(join){
   if(row.type!=='task'||row.status!=='Согласовано продолжение'||row.agent?.role!=='architect'||row.agent.id!==sid||
      parents.some(key=>member(ancestors,'e:'+key)))throw Error('Check how the conflict was resolved: '+id);
   requireText(row.detail,'detail');requireText(row.next,'next');requireText(row.version,'version');
  }
  for(const key of parents)ancestors=member(ancestors,'e:'+key,true);
  const prior=history.get(parents[0])?.row;
  if(row.returnTo!==undefined&&(row.op!=='issue'||row.returnTo!==prior?.session))throw Error('Check where the issue was returned: '+id);
  if(row.op==='question'||row.op==='revision'){
   const question=row.op==='question';
   const valid=question?row.type==='ask'&&row.status==='Вопрос владельцу'&&prior?.op==='blocked'&&prior.version===row.version:
    row.type==='req'&&row.status==='Требование изменено'&&row.fromVersion===prior?.version&&row.version!==prior.version;
   if(!valid||row.agent?.id!==sid||row.planned===true)throw Error('Invalid event sequence: '+id);
   requireText(row.detail,'detail');requireText(row.next,'next');
  }
  if(!validReview(row,prior))throw Error('Missing intent or risk observation: '+id);
  if(row.observations!==undefined&&row.op!=='checked')throw Error('Observations without a check: '+id);
  if(review(row)){
   const prev=history.get(parents[0]).row;
   const involved=member(ancestors,'s:'+sid);
   if(prev.op!=='submit'||prev.version!==row.version||!row.build||row.build!==prev.build||
      row.agent?.id!==sid||row.agent.role!=='tester'||involved||!row.detail?.trim()||!row.evidence?.trim()){
    throw Error('No independent check for this version. Review the event log.');
   }
  }else ancestors=member(ancestors,'s:'+row.session,true);
  history.set(id,{row,ancestors});
 }
 const intents=new Set(),manualIds=new Set(events.filter(e=>!saved.has(e)).map(e=>e.id));
 for(const item of events){
  const id=safeId(item?.id,'event.id'),k=item.type;
  if(edges.has(id)||!Object.hasOwn(lanes,k))throw Error('Duplicate event or unknown event type: '+id);
  const sid=safeId(item.session,'session');if(!table.has(sid))throw Error('Missing session: '+sid);
  const req=item.requirement==null?null:byId.get(item.requirement);
  if(item.requirement!=null&&!req)throw Error('Event '+id+' refers to a missing requirement.');
  const stamp=Date.parse(item.at);if(!Number.isFinite(stamp)||!/(Z|[+-]\d\d:\d\d)$/.test(item.at))throw Error('A time zone is required for '+id);
  const t=stamp/60000,parents=list(item.parents??[],'parents').map(v=>safeId(v,'parent'));
  const duration=item.durationMinutes??0;if(!Number.isFinite(duration)||duration<0||duration>525600)throw Error('Invalid duration: '+id);
  let actor=item.owner===true?'owner':'none',model='',eff='',provider='',role='';
  if(item.agent){
   const a=item.agent;actor=safeId(a.id,'agent.id');if(['owner','none'].includes(actor))throw Error('Reserved ID: '+actor);
   model=String(a.model||'unknown');eff=String(a.effort||'—');provider=String(a.provider||'unknown');role=String(a.role||'Agent');
   if(!people[actor])people[actor]={name:role,color:['violet','blue','teal','amber','green'][color++%5]};
  }
  const record=saved.has(item)?item:null;
  const warning=checkWarning(req,record);
  const intent=item.planned===true&&item.work!==undefined;
  const start=intent?history.get(item.work)?.row:null;
  if(intent){
   const work=safeId(item.work,'planned work');
   if(work.length>91||work.startsWith('halt:')||manualIds.has(work)||intents.has(work)||!req||!String(item.version??'').trim()||!matchesIntent(start,item))throw Error('Check planned work: '+work);
   intents.add(work);
  }
  const stale=record?(record.version!==req.version||!!warning):!!(item.planned&&req&&item.version!==undefined&&String(item.version)!==req.version);
  const future=item.planned===true&&!start&&!stale&&!req?.links?.inactive;
  if(record?.op==='checked'&&!stale){
   const left=new Set(req.criteria.map(c=>c.id));
   if(record.observations!==undefined&&(!Array.isArray(record.observations)||!record.observations.length||
      record.observations.some(o=>typeof o?.detail!=='string'||!o.detail.trim()||!left.delete(o.criterionId))))throw Error('Check the observations for '+id);
   if(left.size)throw Error('Missing observations: '+[...left].join(', ')+'. Check the version of requirement '+req.id+'.');
  }
  edges.set(id,{id,t,k,sid,actor,model,eff,provider,role,req,parents,duration,record,stale,warning,future,intent,started:!!start,title:requireText(item.title??req?.title,'event.title'),note:String(item.detail??''),status:String(item.status??'Event')});
 }
 const nodes=[...edges.values()].sort((a,b)=>a.t-b.t);
 const seen=new Set();for(const n of nodes){if(n.parents.some(x=>!seen.has(x)))throw Error('Missing previous event for '+n.id);seen.add(n.id)}
 const sameDay=!nodes.length||new Date(nodes[0].t*60000).toDateString()===new Date(nodes.at(-1).t*60000).toDateString();
 dateFormat=new Intl.DateTimeFormat('en-GB',{...(sameDay?{}:{day:'2-digit',month:'2-digit'}),hour:'2-digit',minute:'2-digit'});
 const groups=new Map();
 for(const [id,{row}] of history){
  if(row.op==='plan'||linked.has(id))continue;
  if(!groups.has(row.work))groups.set(row.work,[]);
  groups.get(row.work).push(edges.get(id));
 }
 const pending=[],checked=[],questions=new Set();
 for(const steps of groups.values()){
  const n=steps[0];
  if(n.req.links?.inactive&&!n.req.withdrawn)continue;
  if(steps.length===1&&!n.req.withdrawn&&!n.stale&&n.record.op==='question')questions.add(n);
  if(steps.length>1||n.record.op!=='checked'||n.stale)pending.push(steps);
  else if(!n.req.withdrawn)checked.push(n);
 }
 pending.reverse();checked.sort((a,b)=>a.t-b.t);
 return {...timelineIndex(nodes,pending,checked),nodes,sessions,pending,checked,questions,axis:'step',z:1,selected:pending[0]?.[0].id??nodes.filter(n=>!n.future).at(-1)?.id??nodes[0]?.id,filter:null};
}
let state,layout,activePanel=null,historyStack=[],drag=null;
const stage=$('stage'),canvas=$('canvas'),drawer=$('drawer');
// Timeline indexes retain every event, independently of the visible cards.
function timelineIndex(nodes,pending,checked){
 const index=new Map(),next=new Map(),firstActor=new Map();
 for(const n of nodes){
  index.set(n.id,n);
  if(!n.future&&!firstActor.has(n.actor))firstActor.set(n.actor,n.t);
  for(const id of new Set(n.parents)){
   if(!next.has(id))next.set(id,[]);
   next.get(id).push(n);
  }
 }
 return {index,next,firstActor,current:new Set(pending.filter(g=>g.length===1).map(g=>g[0])),verified:new Set(checked),
  steps:nodes.filter(n=>!n.future).concat(nodes.filter(n=>n.future))};
}

// Each branch stores the earliest free x in its slots. Keep first-fit even for one large batch.
function slotPicker(count){
 const size=2**Math.ceil(Math.log2(count||1)),free=new Float64Array(size*2);
 return (x,end)=>{
  let i=1;
  while(i<size){i*=2;if(free[i]>x)i++}
  const slot=i-size;
  free[i]=end;
  while(i>1){i>>=1;free[i]=Math.min(free[2*i],free[2*i+1])}
  return slot;
 };
}
function geometry(){
 const size=[{w:172,h:88,g:28,pad:8},{w:196,h:96,g:36,pad:10},{w:228,h:104,g:46,pad:12}][state.z];
 const {w,h,g,pad}=size,arr=ordered(),first=arr[0].t,last=arr.at(-1).t,step=state.axis==='step';
 const period=w+g,rate=Math.min([23,27,32][state.z],80000/Math.max(1,last-first));
 // A batch can share one timestamp. In Steps each event has its own column;
 // Time preserves simultaneous events and stacks them only where they overlap.
 const pos=Object.create(null),rows=[],ticks=[];
 const x=n=>pos[n.id].cx;
 arr.forEach((n,i)=>{
  const cx=Math.round(g+w/2+(step?i*period:(n.t-first)*rate));
  pos[n.id]={cx,x:cx-w/2,i};
  if(!ticks.length||cx-x(ticks.at(-1))>=128)ticks.push(n);
 });
 const total=x(arr.at(-1))+w/2+g;let y=48;
 for(const k of Object.keys(lanes)){
  const slots=[],events=arr.filter(v=>v.k===k),pick=step?null:slotPicker(events.length);
  for(const n of events){
   const p=pos[n.id],slot=step?0:pick(p.x,p.x+w+12);
   p.y=y+pad+slot*(h+pad);p.cy=p.y+h/2;
   (slots[slot]??=[]).push(n);
  }
  const height=slots.length?(h+pad)*slots.length+pad:44;
  rows.push({k,y,height,events,slots});y+=height;
 }
 const before=arr.filter(n=>!n.future).at(-1),after=arr.find(n=>n.future);
 const now=!after?total:!before?0:x(after)>x(before)?(x(before)+x(after))/2:total;
 return {w,h,g,pad,period,ticks,x,first,last,pos,rows,now,width:total,height:y,rate};
}

// Events in a slot, lane and ruler are all sorted by x.
function lowerBound(nodes,x){
 let lo=0,hi=nodes.length;
 while(lo<hi){const mid=(lo+hi)>>1;if(layout.x(nodes[mid])<x)lo=mid+1;else hi=mid}
 return lo;
}
function windowNodes(start,end,top,bottom){
 const {w,h,pad,rows,pos,x}=layout,result=[];
 for(const row of rows){
  const first=Math.max(0,Math.floor((top-row.y-pad)/(h+pad)));
  const last=Math.min(row.slots.length,Math.ceil((bottom-row.y-pad)/(h+pad)));
  for(let i=first;i<last;i++){
   const nodes=row.slots[i];
   for(let j=lowerBound(nodes,start-w/2);j<nodes.length&&x(nodes[j])<end+w/2;j++)result.push(nodes[j]);
  }
 }
 return result.sort((a,b)=>pos[a.id].i-pos[b.id].i);
}
function ruler(start,end){
 const L=layout,lo=lowerBound(L.ticks,start),hi=lowerBound(L.ticks,end);
 if(L.lo===lo&&L.hi===hi)return;
 L.lo=lo;L.hi=hi;
 stage.querySelector('.ruler').innerHTML=L.ticks.slice(lo,hi).map(n=>{
  const {cx,i}=L.pos[n.id];
  return '<div class="tick" style="left:'+cx+'px"></div><div class="clock" style="left:'+cx+'px">'+
   (state.axis==='step'?'<span class="step">'+(i+1)+'</span>':'')+esc(clock(n.t))+'</div>';
 }).join('');
}
// Компоновка вычисляется из времени и класса. Округляем только прямые углы.
function rounded(points){let d='M'+points[0].join(' ');for(let i=1;i<points.length-1;i++){
 const [a,b]=points[i-1],[x,y]=points[i],[c,e]=points[i+1];const r=Math.min(9,Math.hypot(x-a,y-b)/2,Math.hypot(c-x,e-y)/2);
 d+='L'+(x-Math.sign(x-a)*r)+' '+(y-Math.sign(y-b)*r)+'Q'+x+' '+y+' '+(x+Math.sign(c-x)*r)+' '+(y+Math.sign(e-y)*r);
 }return d+'L'+points.at(-1).join(' ')}
function path(parent,n){
 const {pos,w,h,g}=layout,a=pos[parent.id],b=pos[n.id],x1=a.x+w,x2=b.x-5,y1=a.cy,y2=b.cy;
 const blocks=layout.blocks.filter(p=>p!==a&&p!==b);
 const clear=(x,y,X,Y)=>!blocks.some(p=>Math.max(x,X)>p.x-3&&Math.min(x,X)<p.x+w+3&&Math.max(y,Y)>p.y-3&&Math.min(y,Y)<p.y+h+3);
 if(y1===y2&&clear(x1,y1,x2,y2))return 'M'+x1+' '+y1+'H'+x2;
 const dir=Math.sign(y2-y1)||1;
 if(x2-x1>=12){
  const mid=(x1+x2)/2;
  for(const x of [mid,x1+g*.4,x2-g*.4])if(x>=x1&&x<=x2&&clear(x1,y1,x,y1)&&clear(x,y1,x,y2)&&clear(x,y2,x2,y2))return rounded([[x1,y1],[x,y1],[x,y2],[x2,y2]]);
 }
 // Если прямая перекрыта, выходим в зазор между полосами. Ищем
 // свободную вертикаль рядом со связью, а не сквозь соседнее событие.
 const gap=layout.pad/2;
 if(y1===y2){
  const rail=a.y-gap;
  return rounded([[a.cx,a.y],[a.cx,rail],[b.cx,rail],[b.cx,b.y-2]]);
 }
 const startY=y1+dir*h/2,endY=y2-dir*h/2;
 const ya=startY+dir*gap,yb=endY-dir*gap,mid=(b.cx+a.cx)/2;
 // Merge blocked intervals rather than trying every candidate against every card.
 const spans=blocks.filter(p=>Math.max(ya,yb)>p.y-3&&Math.min(ya,yb)<p.y+h+3).sort((a,b)=>a.x-b.x);
 let left=mid,right=mid;
 for(const p of spans)if(right>p.x-3&&right<p.x+w+3)right=p.x+w+7;
 for(let i=spans.length-1;i>=0;i--){const p=spans[i];if(left>p.x-3&&left<p.x+w+3)left=p.x-7}
 const x=mid-left<right-mid?left:right;
 const points=[[a.cx,startY],[a.cx,ya],[x,ya],[x,yb],[b.cx,yb],[b.cx,endY-dir*2]];
 return rounded(points.filter((p,i)=>!i||p[0]!==points[i-1][0]||p[1]!==points[i-1][1]));
}
function edges(){
 const markers=['wire','accent'].map(c=>'<marker id="end-'+c+'" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5 0 10z" fill="var(--'+c+')"/></marker>').join('');
 return '<svg id="links" width="'+layout.width+'" height="'+layout.height+'" aria-hidden="true"><defs>'+markers+'</defs><g></g></svg>';
}
function wires(nodes){
 const ids=new Set(nodes.map(n=>n.id)),lines=[];
 layout.blocks=nodes.map(n=>layout.pos[n.id]);
 const connect=(a,b)=>lines.push('<path data-from="'+a.id+'" data-to="'+b.id+'" class="wire '+(b.future?'future':'')+'" marker-end="url(#end-wire)" d="'+path(a,b)+'"/>');
 for(const n of nodes){
  // Keep the continuation on either side. All other offscreen links remain in Details.
  let incoming=false;
  for(const id of n.parents){
   if(ids.has(id))connect(get(id),n);
   else if(!incoming){connect(get(id),n);incoming=true}
  }
  const out=children(n).find(v=>!ids.has(v.id));
  if(out)connect(n,out);
 }
 $('links').querySelector('g').innerHTML=lines.join('');
}

function renderWindow(start,end){
 const L=layout,top=canvas.scrollTop,bottom=top+canvas.clientHeight;
 const nodes=windowNodes(start-L.period,end+L.period,top-L.h,bottom+L.h);
 ruler(start-L.period,end+L.period);
 const key=nodes.map(n=>n.id).join('|');
 if(key!==L.key){
  L.key=key;
  // Keep existing buttons (including keyboard focus) as the window moves.
  L.visible=new Set(nodes.map(n=>n.id));
  for(const card of stage.querySelectorAll('.node'))if(!L.visible.has(card.dataset.node)&&!card.contains(document.activeElement))card.remove();
  let anchor=null;
  for(let i=nodes.length-1;i>=0;i--){
   const n=nodes[i];
   if(!$('node-'+n.id))(anchor||stage).insertAdjacentHTML(anchor?'beforebegin':'beforeend',node(n));
   anchor=$('node-'+n.id);
  }
  wires(nodes);paintSelection();
 }
 return nodes.filter(n=>{const p=L.pos[n.id];return p.cx>=start&&p.cx<=end&&p.y+L.h>top+48&&p.y<bottom});
}

// Collapse dense columns into a bounded number of marks per lane, not one SVG node per event.
function minimap(){
 const L=layout,map=$('map');
 if(L.mapFilter===state.filter)return;
 L.mapFilter=state.filter;
 map.setAttribute('viewBox','0 0 '+L.width+' '+(L.height-48));
 const unit=L.width/512,marks=[];
 for(const row of L.rows){
  const dense=row.events.length>512,bins=new Map(),paths=new Map();
  for(const n of row.events){
   const p=L.pos[n.id],opacity=L.matches&&!L.matches.has(n.id)?0.14:n.future?0.45:0.9;
   const bin=dense?Math.floor(p.cx/unit):p.i;
   if((bins.get(bin)?.opacity||0)<opacity)bins.set(bin,{p,opacity});
  }
  const w=dense?Math.max(unit,L.w-16):L.w-16,h=dense?row.height-12:L.h-26;
  for(const [bin,{p,opacity}] of bins){
   const x=dense?bin*unit+(unit-w)/2:p.x+8,y=dense?row.y-42:p.y-35;
   const d='M'+x+' '+y+'h'+w+'v'+h+'h-'+w+'Z';
   paths.set(opacity,(paths.get(opacity)||'')+d);
  }
  for(const [opacity,d] of paths)marks.push('<path d="'+d+'" fill="'+css(row.k)+'" opacity="'+opacity+'"/>');
 }
 map.innerHTML='<rect x="'+L.now+'" y="0" width="'+(L.width-L.now)+'" height="100%" fill="var(--soft)"/>'+L.rows.slice(1).map(row=>'<path d="M0 '+(row.y-48)+'h'+L.width+'" stroke="var(--stroke)" stroke-width="7"/>').join('')+marks.join('')+'<path d="M'+L.now+' 0V'+L.height+'" stroke="var(--accent)" stroke-width="4"/>';
}
// A distant keyboard jump moves focus after scrolling. Retire the old button only then.
stage.addEventListener('focusout',e=>{
 const card=e.target.closest('.node');
 if(card&&!card.contains(e.relatedTarget)&&!layout?.visible?.has(card.dataset.node))card.remove();
});
const get=id=>state.index?.get(id),children=n=>state.next.get(n.id)||[];
// Steps groups outstanding intentions last. Time always uses the recorded instant.
const ordered=()=>state.axis==='step'?state.steps:state.nodes;
// The original plan uses these labels for its built-in status badges.
// Localize only the label; keep custom values and authored fields intact.
const badgeNames=new Map([
 ['На стенде','On test setup'],['В исходниках','In source'],['Наблюдение','Observed'],['Уточнение','Clarification'],
 ['Уточнение владельца','Owner feedback'],['Согласовано','Agreed'],['Реализация','In progress'],['Дефект','Issue'],
 ['На проверке','In review'],['Проверка в отдельном браузере','Browser check'],['На копии профиля','Profile copy'],
 ['На поручении из проекта','Project task'],['На копии плана','Plan copy'],['Изолированная проверка','Isolated check']
]);
const operationName = new Map(Object.entries({
 start:'Started',progress:'In progress',blocked:'Blocked',handoff:'Handoff',resume:'Resumed',pause:'Paused',
 submit:'Submitted',issue:'Issue',checked:'Checked',resolve:'Resolved',question:'Owner input',revision:'Revised'
}));
const status=n=>n.req?.withdrawn?'Withdrawn':n.stale?n.warning||'Outdated':n.started?'Plan recorded':n.future?'Planned':
 n.record?.op==='question'&&!state.questions.has(n)?'Past question':operationName.get(n.record?.op)??badgeNames.get(n.status)??n.status;
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const css=k=>'var(--'+lanes[k][1]+')';
const fullName=n=>n.actor==='owner'?'Owner':n.actor==='none'?'Unassigned':n.role+' '+n.actor+' · '+n.provider+' / '+n.model+' · '+n.eff;
const badge=n=>'<span class="badge" style="color:'+css(n.k)+'">'+icon(n.k,15)+esc(lanes[n.k][2])+'</span>';
// A shared prefix such as "session-" does not distinguish agents. Reserve
// distinct compact labels once per view, and use full IDs for all joins.
const labels=new Map(),usedLabels=new Set(),suffixes=new Map();
function compactId(id){
 if(!labels.has(id)){
  const key=id.replace(/^session-/,'').replaceAll('-','')||id;
  const base=id.length<=6?id:key.slice(-6);
  const prefix=base.slice(0,3)+'·';let label=base;
  if(usedLabels.has(label)){
   let i=suffixes.get(prefix)||1;
   do{label=prefix+(i++).toString(36)}while(usedLabels.has(label));
   suffixes.set(prefix,i);
  }
  usedLabels.add(label);labels.set(id,label);
 }
 return labels.get(id);
}
// Only choose from fixed classes. Names from the workspace remain escaped text.
const levels=['off','minimal','low','medium','high','xhigh','max'];
function routeLabels(model,effort,compact=false){
 const full=model||'Unknown model',level=effort||'unknown';
 const brand=/deepseek/i.test(full)?'deepseek':/qwen/i.test(full)?'qwen':/astra/i.test(full)?'astra':'other';
 const text=compact?full.replace(/^gpt-([0-9.]+)-astra$/i,'Astra $1').replace(/^deepseek-flash$/i,'DeepSeek Flash').replace(/^qwen(.*)-(max|flash)$/i,'Qwen $1 $2'):full;
 const tone=levels.includes(level)?level:'other';
 return '<span class="model '+brand+'" title="'+esc(full)+'">'+esc(text)+'</span> <span class="eff '+tone+'" title="Effort: '+esc(level)+'">'+esc(level)+'</span>';
}
function colorGuide(){
 return section('Models and effort','<p>Colour identifies the model family. The level next to it shows reasoning effort.</p><div class="key">'+
  ['Astra','DeepSeek','Qwen'].map(m=>'<span class="model '+m.toLowerCase()+'">'+m+'</span>').join('')+'</div><div class="key">'+
  levels.map(e=>'<span class="eff '+e+'">'+e+'</span>').join('')+'</div>');
}
function actor(n,detail=false){
 if(!people[n.actor])return '<span class="actor">'+(n.actor==='owner'?icon('people',13)+'Owner':'Unassigned')+'</span>';
 const p=people[n.actor],earlier=state.firstActor.get(n.actor)<n.t;
 const hint=(n.future?'Planned, not yet started. ':'')+fullName(n)+'. Highlight all steps';
 return button('actor','<b>'+esc(compactId(n.actor))+'</b>'+(earlier&&!n.future?icon('return',12):'')+routeLabels(n.model,n.eff,!detail),n.actor,'actor','style="--ac:var(--'+p.color+')" title="'+esc(hint)+'" aria-description="'+esc(hint)+'"');
}
function axis(){
 const L=layout;
 const planned=L.now<L.width?'<div class="futureArea" style="left:'+L.now+'px"></div><div class="horizon" style="left:'+L.now+'px"></div>':'';
 return planned+'<div class="ruler"></div>';
}
function node(n){const L=layout,p=L.pos[n.id],time=(n.intent?'Recorded: ':n.future?'Estimate: ':'')+clock(n.t);
 const current=state.current.has(n)&&!n.stale&&!n.req.withdrawn&&['start','resume','revision','progress'].includes(n.record.op),checked=state.verified.has(n);
 const label=(current?'Current · ':'')+status(n),mark=checked?icon('check'):current?icon('target'):'<i></i>';
 return '<article id="node-'+n.id+'" class="node '+(state.z===0?'compact ':'')+(n.future?'isFuture':checked?'isChecked':current?'isCurrent':'')+'" style="--t:'+css(n.k)+';left:'+p.x+'px;top:'+p.y+'px;width:'+L.w+'px;height:'+L.h+'px" data-node="'+n.id+'">'+
 '<div class="meta"><span class="flag'+(n.record?.op==='issue'||n.status==='Error'?' error':'')+'">'+mark+'<span title="'+esc(label)+'">'+esc(status(n))+'</span></span>'+button('session',esc(compactId(n.sid)),n.sid,'sid','title="Session '+n.sid+'"')+'</div>'+
 button('open',esc(n.title),n.id,'hit','aria-label="'+esc(time+' · '+lanes[n.k][2]+' · '+n.title+' · '+label)+'" title="'+esc(time+' · '+n.title)+'"')+actor(n)+'</article>';
}
function ancestry(id){
 const seen=new Set([id]);
 for(const down of [false,true]){
  const stack=[get(id)];
  while(stack.length){
   const n=stack.pop();
   for(const v of down?children(n):n.parents.map(get))if(!seen.has(v.id)){seen.add(v.id);stack.push(v)}
  }
 }
 return seen;
}
function matching(){
 const f=state.filter;if(!f)return ordered();
 if(f.axis!==state.axis){
  const set=f.kind==='branch'?ancestry(f.value):null;
  f.items=ordered().filter(n=>set?set.has(n.id):f.kind==='actor'?n.actor===f.value:n.sid===f.value);
  f.ids=new Set(f.items.map(n=>n.id));f.axis=state.axis;
 }
 return f.items;
}
function paintSelection(){
 const f=state.filter,sel=get(state.selected),set=layout.matches,related=layout.related;
 for(const card of stage.querySelectorAll('.node')){
  const n=get(card.dataset.node);card.classList.toggle('selected',n.id===sel.id);card.classList.toggle('related',related.has(n.id));card.classList.toggle('faded',!!f&&!set.has(n.id));
  card.querySelector('.hit').setAttribute('aria-current',String(n.id===sel.id));
 }
 stage.querySelectorAll('.wire').forEach(el=>{const {from,to}=el.dataset,isNear=from===sel.id||to===sel.id;
  const hot=f?f.kind==='branch'&&set.has(from)&&set.has(to):isNear;
  el.classList.toggle('hot',hot);el.classList.toggle('dim',!!f&&!hot);el.setAttribute('marker-end','url(#end-'+(hot?'accent':'wire')+')');
 });
}
function highlight(){
 const f=state.filter,sel=get(state.selected),items=matching();
 layout.matches=f?.ids;
 layout.related=new Set([...sel.parents,...children(sel).map(n=>n.id)]);
 paintSelection();
 $('focusbar').hidden=!f;
 if(f){let title=f.kind==='branch'?'Related events · '+get(f.value).title:f.kind==='actor'?f.value+' · '+people[f.value].name:f.value+' · '+state.sessions.find(s=>s[0]===f.value)[1];
  $('focusbar').innerHTML='<strong class="focusName">'+esc(title)+'</strong><span>Events: '+items.length+'</span>'+button('cycle',icon('left'),'prev','icon spacer','aria-label="Previous event"')+(items.findIndex(n=>n.id===sel.id)+1)+' / '+items.length+button('cycle',icon('right'),'next','icon','aria-label="Next event"')+button('clear','Clear filter','','btn');}
 
 const elapsed=sel.duration?(sel.future?'≈ ':'')+sel.duration+' min':'';
 $('summary').innerHTML='<div class="summaryIcon" style="--t:'+css(sel.k)+'">'+icon(sel.k,20)+'</div><div class="summaryText"><div class="row context">'+badge(sel)+'<span>'+(sel.intent?'Recorded: ':'')+esc(clock(sel.t))+(elapsed?' · '+elapsed:'')+'</span><span class="mono" title="'+esc(sel.sid)+'">'+esc(compactId(sel.sid))+'</span></div><h2>'+esc(sel.title)+'</h2><p>'+esc(sel.note)+'</p></div><div class="row">'+button('open','Details '+icon('right'),sel.id,'btn primary')+'</div>';
 if(!motion.matches&&$('summary').dataset.selection!==sel.id)$('summary').querySelector('.summaryText').animate([{opacity:0,transform:'translateY(3px)'},{opacity:1,transform:'none'}],{duration:160,easing:'ease-out'});
 $('summary').dataset.selection=sel.id;
 const band=$('column'),position=layout.pos[sel.id];
 band.style.width=(layout.w+layout.g)+'px';band.style.left=(position.cx-(layout.w+layout.g)/2)+'px';
 minimap();syncScroll();
}
// Give empty stretches a destination without moving the rows as the user pans.
function showNeighbors(row,start,end){
 const box=$('neighbors-'+row.k),nodes=row.events;
 const i=lowerBound(nodes,start-layout.w/2);
 const visible=i<nodes.length&&layout.pos[nodes[i].id].x<end;
 const earlier=!visible&&nodes[i-1];
 const later=!visible&&nodes[i];
 const key=(earlier?.id||'')+'|'+(later?.id||'');
 if(box.dataset.key===key)return;
 box.dataset.key=key;
 const link=(n,prev)=>{
  const name=prev?'Previous':'Next',caption=name+' '+lanes[row.k][2].toLowerCase();
  const mark=icon(prev?'left':'right',14);
  return button('goto',(prev?mark:'')+'<span>'+caption+'</span>'+(prev?'':mark),n.id,'near '+(prev?'prev':'next'),
    'title="'+esc(n.title)+'" aria-label="'+esc(caption+': '+n.title)+'"');
 };
 box.innerHTML=(earlier?link(earlier,true):'')+(later?link(later,false):'');
}
function syncScroll(){
 if(!layout||!canvas.isConnected||!canvas.clientWidth)return;
 const w=layout.width,c=canvas.clientWidth,start=canvas.scrollLeft;
 for(const row of layout.rows)showNeighbors(row,start,start+c);
 $('labels').scrollTop=canvas.scrollTop;
 $('window').style.left=(100*start/w)+'%';$('window').style.width=Math.min(100,100*c/w)+'%';$('mapbox').setAttribute('aria-valuenow',Math.round(100*start/Math.max(1,w-c)));
 const vis=renderWindow(start,start+c);
 const range=vis.length?clock(vis[0].t)+' – '+clock(vis.at(-1).t):'Between events';
 const count=vis.length+' of '+state.nodes.length+' in view';
 $('stats').innerHTML='<strong>'+esc(range)+'</strong><br>'+count;
 $('mapbox').setAttribute('aria-valuetext',range+', '+count);
}
function draw(){const L=layout=geometry();
 const total=state.nodes.length,planned=state.nodes.filter(n=>n.future).length;
 $('statusline').textContent=total+(total===1?' event':' events')+(planned?' · '+planned+' planned':'');
 $('scale').textContent=['85%','100%','115%'][state.z];document.querySelectorAll('[data-act=zoom]').forEach(b=>b.disabled=+b.dataset.val!==0&&(state.z+Number(b.dataset.val)<0||state.z+Number(b.dataset.val)>2));
 document.querySelectorAll('[data-act=axis]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.val===state.axis)));
 $('labels').innerHTML='<div class="cap">'+icon('clock',15)+'<span class="day">'+(state.axis==='step'?'Steps':'Time')+'</span></div>'+L.rows.map(r=>'<div class="trackTitle'+(!r.events.length?' quiet':'')+'" style="--t:'+css(r.k)+';height:'+r.height+'px"><span>'+icon(r.k,16)+'<b>'+lanes[r.k][0]+'</b><small>'+r.events.length+'</small></span></div>').join('');
 stage.style.width=L.width+'px';stage.style.height=L.height+'px';
 document.querySelector('.timeline').style.setProperty('--view',canvas.clientWidth+'px');
 stage.innerHTML=L.rows.map((r,i)=>'<div class="track '+(i%2?'alt ':'')+(i===4?'last':'')+'" style="top:'+r.y+'px;height:'+r.height+'px"><div class="neighbors" id="neighbors-'+r.k+'"></div></div>').join('')+'<div id="column"></div>'+axis()+edges();
 highlight();
}
function moveTo(id,left,smooth){
 const p=layout.pos[id];
 const top=p.cy-(canvas.clientHeight+48)/2;
 // The keyboard and Go to handlers focus the new button synchronously.
 const near=Math.abs(left-canvas.scrollLeft)<layout.period&&Math.abs(top-canvas.scrollTop)<layout.h;
 canvas.scrollTo({left,top,behavior:smooth&&near&&!motion.matches?'smooth':'instant'});
 syncScroll();
}
function center(id,offset=.5,smooth=false){moveTo(id,layout.pos[id].cx-canvas.clientWidth*offset,smooth)}
function select(id,move=true){if(!get(id))return;state.selected=id;if(state.filter&&!state.filter.ids.has(id))state.filter=null;if(!layout)return;highlight();if(move)center(id,.5,true)}
function filter(kind,value){state.filter={kind,value};const nodes=matching();const sel=kind==='branch'?value:nodes.find(n=>n.id===state.selected)?.id||nodes[0]?.id;if(sel)select(sel);else state.filter=null}
function jump(v){
 state.filter=null;
 const all=ordered(),node=v==='now'?all.filter(n=>!n.future).at(-1):v==='past'?all[0]:all.find(n=>n.future);
 if(!node)return;select(node.id,false);
 const start=layout.pos[node.id].x;
 const target=v==='now'?layout.now-canvas.clientWidth*.68:v==='past'?0:layout.now-18;
 moveTo(node.id,Math.max(start+layout.w+8-canvas.clientWidth,Math.min(start-8,target)),true);
}

// The two views share graph identities, never a copy of requirement text.
const library=$('library'), viewer=$('viewer');
let activeRequirement=null, query='',expanded=new Set(),graphError='',requirementError='';
function isNarrow(){return matchMedia('(max-width:700px)').matches}
function mandateView(m){
 if(m===undefined)return '';
 const names=v=>v===undefined||Array.isArray(v)&&v.every(s=>typeof s==='string'&&s.trim());
 if(!m||typeof m!=='object'||Array.isArray(m)||Object.keys(m).some(k=>!['tools','limits','expiresAt'].includes(k))||
    !names(m.limits)||!names(m.tools)||m.expiresAt!==undefined&&(typeof m.expiresAt!=='string'||!/(Z|[+-]\d\d:\d\d)$/.test(m.expiresAt)||!Number.isFinite(Date.parse(m.expiresAt)))){
  return section('Limits','<p>Check the mandate limits and expiry in the plan.</p>');
 }
 const limits=(m.limits??[]).map(s=>'<p class="handoff">'+esc(s)+'</p>').join('');
 const tools=m.tools?'<p class="handoff"><strong>Tools:</strong> '+(m.tools.length?m.tools.map(esc).join(', '):'none')+'</p>':'';
 const end=m.expiresAt?'<p class="handoff"><strong>'+(Date.parse(m.expiresAt)<=Date.now()?'Mandate expired':'Mandate valid until')+':</strong> '+esc(m.expiresAt)+'</p>':'';
 return section('Limits',limits+tools+end+'<p class="source">A plan entry does not grant permission to act.</p>');
}
function showLeaf(id,focus){
 const r=byId.get(id);if(!r)return;
 activeRequirement=id;
 document.querySelectorAll('#tree .leafButton').forEach(button=>button.setAttribute('aria-current',String(button.dataset.val===id)));
 const links=ordered().filter(n=>n.req===r);
 $('leaf').innerHTML=button('tree',icon('left')+'All topics','','btn','id="returnTree"')+
  '<div class="muted">'+r.path.map(esc).join(' / ')+'</div><h3>'+esc(r.title)+'</h3>'+
  '<div class="row muted"><b class="mono">'+esc(r.id)+'</b>'+(r.version?'Version '+esc(r.version):'')+'</div>'+
  '<p class="body">'+esc(r.text)+'</p>'+(r.source||r.mandate?'<p class="source">Source: '+esc(r.source||'not set')+'</p>':'')+mandateView(r.mandate)+
  (r.withdrawn?'<p class="handoff"><strong>Mandate withdrawn.</strong> Do not continue.</p>':'')+
  contextView(r)+linksView(r)+implementationView(r)+criteriaView(r)+reviewView(r)+
  section('Related events',paged('related',links,n=>eventRow(n))||'<p class="muted">'+(graphError?'History unavailable.':'No events for this requirement yet.')+'</p>');
 $('leaf').querySelectorAll('[data-req-link]').forEach(b=>b.addEventListener('click',()=>showLeaf(b.dataset.reqLink,true)));
 $('leaf').scrollTop=0;
 if(focus){$('split').classList.add('reading');$('leaf').focus({preventScroll:true})}
}
function renderTree(){
 const words=query.trim().toLocaleLowerCase('ru').split(/\s+/).filter(Boolean);
 const root={groups:new Map(),items:[],count:0};let first=null,found=false;
 for(const r of byId.values()){
  const hay=[r.id,r.title,r.text,r.source,r.implementation?.text,...r.path,...r.criteria.flatMap(c=>[c.id,c.text])].join(' ').toLocaleLowerCase('ru');
  if(!words.every(w=>hay.includes(w)))continue;
  first??=r.id;if(r.id===activeRequirement)found=true;
  let group=root;group.count++;
  for(const name of r.path){
   if(!group.groups.has(name))group.groups.set(name,{groups:new Map(),items:[],count:0});
   group=group.groups.get(name);group.count++;
  }
  group.items.push(r);
 }
 function subtree(group,path){
  let html='';
  for(const [name,child] of group.groups){
   const names=path.concat(name),key=JSON.stringify(names);
   html+='<details data-group="'+esc(key)+'"'+(words.length||expanded.has(key)?' open':'')+'><summary>'+icon('right',14)+'<span>'+esc(name)+'</span><small>'+child.count+'</small></summary><div class="inner">'+subtree(child,names)+'</div></details>';
  }
  for(const r of group.items){const s=requirementStatus(r);html+=button('leaf','<small>'+esc(r.id)+'</small><span>'+esc(r.title)+(s?' <small class="muted">· '+esc(s)+'</small>':'')+'</span>',r.id,'leafButton')}
  return html;
 }
 $('resultCount').textContent=words.length?root.count+' of '+byId.size:String(byId.size);
 $('tree').innerHTML=subtree(root,[])||'<div class="placeholder">'+(words.length?'No matches. Try another search.':'No requirements yet.')+'</div>';
 $('tree').querySelectorAll('details').forEach(el=>{el.addEventListener('toggle',()=>{if(query.trim())return;if(el.open)expanded.add(el.dataset.group);else expanded.delete(el.dataset.group)})});
 $('split').classList.remove('reading');
 if(first)showLeaf(found?activeRequirement:first,false);else $('leaf').replaceChildren();
}
function requirementView(id){
 $('libraryTitle').textContent='Requirements';
 if(requirementError){viewer.innerHTML='<p class="placeholder">'+esc(requirementError)+'</p>';return}
 if(id){query='';activeRequirement=id}
 const target=byId.get(activeRequirement)??byId.values().next().value;
 if(target&&(!expanded.size||id))target.path.forEach((_,i)=>expanded.add(JSON.stringify(target.path.slice(0,i+1))));
 viewer.innerHTML='<div id="tools"><input type="search" id="query" placeholder="Search all topics, text or ID" aria-label="Search requirements">'+button('expand','Expand all')+button('collapse','Collapse all')+'</div><div id="split"><div id="tree" aria-label="Topics"></div><article id="leaf" tabindex="-1"></article></div>';
 $('query').value=query;$('query').oninput=e=>{query=e.target.value;renderTree()};renderTree();
 if(id){showLeaf(id,true);$('tree').querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest'})}
 if(!isNarrow()&&!id)$('query').focus();
}
// Preserve attributes on html, head and body. Never adopt the parsed document into the UI.
// The untrusted page receives a second restrictive CSP and the frame has an
// opaque origin and no sandbox permissions. CSP also limits resources in CSS/SVG.
function overviewView(){
 $('libraryTitle').textContent='Overview';
 if(snapshot.overviewError||!snapshot.overview?.trim()){
  viewer.innerHTML='<p class="placeholder">'+esc(snapshot.overviewError||'No overview yet. The architect can add a page at state/workspace/overview.html.')+'</p>';return;
 }
 const source=new DOMParser().parseFromString(snapshot.overview,'text/html');
 source.querySelectorAll('script,iframe,frame,frameset,object,embed,base,meta,link,portal,template,noscript,foreignObject,animate,animateMotion,animateTransform,set').forEach(el=>el.remove());
 for(const el of source.querySelectorAll('*')){
  for(const a of [...el.attributes]){
   const key=a.localName.toLowerCase(), v=a.value.trim();
   if(key.startsWith('on')||['action','formaction','ping','target','srcset','srcdoc','poster','background','autofocus','download'].includes(key)||
      (key==='href'&&!v.startsWith('#'))||(key==='src'&&!/^data:image\/(png|jpeg|gif|webp|avif);base64,/i.test(v)))el.removeAttributeNode(a);
  }
 }
 const frame=document.createElement('iframe');frame.id='page';frame.title='Project overview';frame.setAttribute('sandbox','');frame.referrerPolicy='no-referrer';
 const policy="default-src 'none'; script-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'; frame-src 'none'; connect-src 'none'";
 const csp=source.createElement('meta');csp.httpEquiv='Content-Security-Policy';csp.content=policy;
 source.head.prepend(csp);
 frame.srcdoc='<!doctype html>'+source.documentElement.outerHTML;
 viewer.replaceChildren(frame);
}
function display(view,id){
 closePanel();viewer.replaceChildren();$('resultCount').textContent='';
 if(!library.open)library.showModal();
 if(view==='requirements')requirementView(id);else overviewView();
}
$('closeLibrary').onclick=()=>library.close();
library.onclose=()=>{if(!library.open)viewer.replaceChildren()};
library.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();library.close()}});
function transfer(n,inList=false){
 const r=n.record,rev=r.version,group=state.pending.find(steps=>steps.includes(n)),conflict=group?.length>1;
 const check=n.warning?(n.req.digest?'Check the conditions against the source and set a new requirement version.':'Open the plan in the protected window or from a local file and check again.'):'Check the new requirement version before continuing.';
 const stopped=n.req.withdrawn;
 const showNext=!stopped&&!n.warning&&(conflict||r.op==='resolve'||!n.stale);
 const returned=r.returnTo?'<p>Work returned to session <strong>'+esc(r.returnTo)+'</strong>.</p>':'';
 const version=r.op==='revision'?r.fromVersion+' → '+rev:rev;
 const text=showNext?r.next:check;
 const progress=conflict&&r.op==='question'&&!stopped?'<p class="conflict">Resolve the conflict first.</p>':stopped?'<p class="conflict">Mandate withdrawn. Do not continue.</p>':group&&text?'<p class="handoff"><strong>Next:</strong> '+esc(text)+'</p>':conflict?'<p>No next step set.</p>':'';
 const observed=r.build?'<p>Build: '+esc(r.build)+'</p>':'';
 const material=r.evidence?'<p class="handoff">Evidence: '+esc(r.evidence)+'</p>':'';
 const results=r.op==='checked'&&Array.isArray(r.observations)?r.observations.map(o=>{
  const c=n.stale?null:n.req.criteria.find(c=>c.id===o.criterionId);
  return '<p class="handoff"><strong>'+esc(o.criterionId)+'</strong>'+(c?' · '+esc(c.text):'')+'<br>'+esc(o.detail)+'</p>';
 }).join(''):'';
 const caution=r.op==='checked'?'<small>Tester observation. Not owner acceptance.</small>':'';
 return '<div class="transfer"><b>'+esc(n.req.id)+' · version '+esc(version)+(r.version!==n.req.version?' → '+esc(n.req.version||'not set'):'')+'</b>'+
   '<small>'+esc(n.req.title)+'</small>'+observed+results+material+returned+progress+(group&&n.stale&&showNext?'<small>'+check+'</small>':'')+caution+
   (conflict&&inList?'':'<small class="mono">'+(group&&!conflict&&!stopped?'after: ':'id: ')+esc(n.id)+'</small>')+'</div>';
}
function pendingStep(n,conflict){
 const who=n.actor!==n.sid&&n.actor!=='none'?n.actor+' · '+n.sid:n.sid;
 return '<article>'+(conflict?'<b class="mono">'+esc(n.id)+'</b>':'')+
  '<small>'+esc(conflict&&!n.warning&&n.record.op!=='question'?operationName.get(n.record.op)||n.status:status(n))+' · '+esc(clock(n.t))+' · '+esc(who)+'</small>'+
  (conflict?'<small>After: '+esc(n.parents.join(', '))+'</small>':'')+
  (n.note?'<p class="handoff">'+esc(n.note)+'</p>':'')+transfer(n,true)+
  stepButtons(n,conflict?n.id:'')+'</article>';
}
function hasWithdrawn(){return state.pending.some(steps=>steps[0].req.withdrawn)}
function pendingView(){
 return paged('open',state.pending,steps=>{
  const first=steps[0];
  if(steps.length===1)return section(first.title,pendingStep(first,false));
  return section(get(first.record.work).title,'<p class="conflict">Conflict · variants: '+steps.length+' · '+esc(first.record.work)+'</p>'+
   '<div class="variants">'+steps.map(n=>pendingStep(n,true)).join('')+'</div>');
 });
}
function detail(n){
 const session=state.sessions.find(s=>s[0]===n.sid);
 const timing=n.duration?'<p><strong>'+(n.future?'Estimate':'Duration')+':</strong> '+n.duration+' min · '+clock(n.t)+'–'+clock(n.t+n.duration)+'</p>':'';
 let html=section('','<div class="meta">'+badge(n)+'<time>'+(n.intent?'Recorded: ':n.future?'≈ ':'')+clock(n.t)+'</time></div><div class="kickerless"><b>'+esc(n.title)+'</b></div><p><strong>'+esc(status(n))+'</strong> · '+esc(session[1])+'</p><p>'+esc(n.note)+'</p>'+timing);
 if(n.record)html+=transfer(n);
 html+=section(n.future?'Assignment · not run':'Who took part',actor(n,true)+(people[n.actor]?'<p>'+esc(fullName(n))+'</p>'+row(button('profile','All agent steps',n.actor)):'')+row(button('session','Session '+esc(session[1]),n.sid)));
 if(live.has(n.sid))html+=row(button('activity','Session turns',n.sid));
 if(live.has(n.actor)&&n.actor!==n.sid)html+=row(button('activity','Agent turns',n.actor));
 if(n.req)html+=section('Requirement',entry(n.req.title,n.req.path.join(' / '),'requirement',n.req.id,icon('book')));
 if(n.parents.length)html+=section('Came from',n.parents.map(id=>eventRow(get(id),'follow')).join(''));
 if(children(n).length)html+=section('What followed',children(n).map(x=>eventRow(x,'follow')).join(''));
 return n.parents.length||children(n).length?html+row(button('branch',icon('branch')+'Highlight related events',n.id)):html;
}
function profile(v){const p=people[v],actual=ordered().filter(n=>n.actor===v&&!n.future),future=ordered().filter(n=>n.actor===v&&n.future);
 return section('',idtag(v)+'<p>'+esc(p.name)+'</p>'+row(button('actor','Highlight on timeline',v,'btn primary')))+
 (actual.length?section('Participation',paged('actual',actual,n=>eventRow(n))):'')+(future.length?section('Planned only',paged('future',future,n=>eventRow(n))):'');
}
// Update text in place in the viewer’s own markup. Never parse project HTML
// here: the isolated Overview retains its separate sandbox and CSP.
function setLabel(node,text){
 if(node.textContent===text)return;
 if(node.childNodes.length===1&&node.firstChild.nodeType===3)node.firstChild.nodeValue=text;
 else node.textContent=text;
}
function refreshContent(root,html){
 const template=document.createElement('template');template.innerHTML=html;
 function sync(parent,fresh){
  const incoming=Array.from(fresh.childNodes);
  for(const [index,next] of incoming.entries()){
   const node=parent.childNodes[index];
   if(!node){parent.append(next);continue}
   if(node.isEqualNode(next))continue;
   if(node.nodeType!==next.nodeType||node.nodeName!==next.nodeName){node.replaceWith(next);continue}
   if(node.nodeType!==1){node.nodeValue=next.nodeValue;continue}
   // A reordered or different action must not inherit another button's focus.
   if(node.id!==next.id||node.dataset.act!==next.dataset.act||node.dataset.val!==next.dataset.val){node.replaceWith(next);continue}
   const keepOpen=node.tagName==='DETAILS';
   for(const name of node.getAttributeNames())if(!(keepOpen&&name==='open')&&!next.hasAttribute(name))node.removeAttribute(name);
   for(const {name,value} of next.attributes)if(!(keepOpen&&name==='open')&&node.getAttribute(name)!==value)node.setAttribute(name,value);
   sync(node,next);
  }
  while(parent.childNodes.length>incoming.length)parent.lastChild.remove();
 }
 sync(root,template.content);
}

// A missing snapshot is not a measurement. Keep the last complete view for
// this session, flag a prolonged gap, and accept real decreases immediately
// on the next batch. A session switch or Refresh creates a fresh viewer.
let activityTimer,pendingActivity,lastActivity='',lastPaint=0,gapTimer;
function receiveActivity(data){
 if(data?.selected&&data.selected!==snapshot.activeSession)return;
 const note=$('activityGap');
 if(!Array.isArray(data?.records)||!data.records.length){
  if(!gapTimer&&note.hidden)gapTimer=setTimeout(()=>{
   gapTimer=null;
   setLabel(note,live.size?'Session activity unavailable. Showing the last snapshot.':'Session activity unavailable.');
   note.hidden=false;
  },3000);
  return;
 }
 clearTimeout(gapTimer);gapTimer=null;
 if(!note.hidden)note.hidden=true;
 if(!state){initialActivity=data;return}
 pendingActivity=data;
 if(activityTimer)return;
 const flush=()=>{
  activityTimer=null;
  const latest=pendingActivity;pendingActivity=null;
  const key=JSON.stringify(latest.records);
  if(key===lastActivity)return;
  lastActivity=key;lastPaint=performance.now();
  installActivity(latest);
 };
 // A trailing update is guaranteed even during a continuous stream.
 const delay=Math.max(0,lastPaint+850-performance.now());
 if(!lastActivity||delay===0)flush();else activityTimer=setTimeout(flush,delay);
}
// Runtime facts are read-only. Keep turn activity separate from plan events:
// a finished model turn is not a finished task or a successful check.
let live=new Map(),sessionRows=new Map(),agentIds=new Set();
function installActivity(data,reloading=false){
 live=new Map((data?.records??[]).map(r=>[r.id,r]));
 if(!reloading&&!$('insights').hidden)scheduleMetrics();
 sessionRows=new Map(state.sessions.map(([id,title,,status])=>[id,{id,title,status:badgeNames.get(status)??status}]));
 agentIds=new Set(Object.keys(people));
 // Allocate collisions in ID order, not session arrival or graph order.
 [...live.keys()].sort().forEach(compactId);
 for(const a of live.values()){
  const original=sessionRows.get(a.id);
  const title=(original?.status==='From journal'?a.title:null)||original?.title||a.title||(a.child?'Subagent':'Chat')+' · '+compactId(a.id);
  sessionRows.set(a.id,{id:a.id,title,status:a.running?'Running':'DSH'});
  if(a.child)agentIds.add(a.id);
 }
 for(const [id,title,count] of [['sessions','Sessions',sessionRows.size],['people','Agents',agentIds.size]]){
  const element=$(id);
  if(element.disabled!==(count===0))element.disabled=!count;
  if(!element.firstChild)element.innerHTML=icon(id)+'<span></span>';
  setLabel(element.lastElementChild,title+' · '+count);
 }
 if(reloading)refreshContent($('home'),projectSummary());
 else if(!$('home').hasChildNodes())$('home').innerHTML=projectSummary();
 else{
  // Only runtime totals change between snapshots. Keep the work list, disclosures and focus.
  const {runtimeFigures,runtimeTime,runtimeCost}=summaryParts();
  for(const [id,html] of Object.entries({runtimeFigures,runtimeTime,runtimeCost})){
   refreshContent($(id),html);
  }
 }
 if(!reloading&&drawer.open&&['sessions','people','activity'].includes(activePanel?.type)){
  const {type,v}=activePanel;
  if(type==='activity'&&!sessionRows.has(v))closePanel();else panel(type,v,true,true);
 }
}
function displayTime(ms){return new Date(ms).toLocaleString('en-GB',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'})}
const endLabels=new Map([['completed','Completed'],['aborted','Stopped'],['blocked','Blocked'],['error','Error'],['interrupted','Interrupted'],['max-tokens','Token limit'],['forked','Forked']]);
function routeCaption(r){return esc(r.provider||'Unknown provider')+' / '+routeLabels(r.model,r.effort)}
function attemptDetails(t){
 if(!t.attempts)return '';
 const previous=t.previousAttempts??[];
 const omitted=t.attempts-previous.length-1;
 const captions=previous.map((r,i)=>'#'+(i+omitted+1)+': '+(r?routeCaption(r):'route unknown'));
 captions.push('Last: '+(t.lastAttempt?routeCaption(t.lastAttempt):'route unknown'));
 if(omitted>0)captions.unshift('Earlier attempts outside window: '+omitted);
 return '<p>Attempts without reply: '+esc(t.attempts)+'<br>'+captions.join('<br>')+'</p>';
}
function renderTurn(t){
 const done=t.endedAt!=null;
 const elapsed=done&&t.endedAt>=t.startedAt?' · '+((t.endedAt-t.startedAt)/1000).toLocaleString('en-GB')+' s':'';
 const status=done?(endLabels.get(t.reason)||'Turn ended'):'No end recorded';
 const known=t.totalTokens==null?'Token usage unknown':'Tokens: '+t.totalTokens.toLocaleString('en-GB');
 const routes=t.routes.map(r=>'<p><strong>'+routeCaption(r)+'</strong><br>Replies recorded: '+esc(r.calls)+'</p>').join('');
 return section('Turn '+t.turn+' · '+status,'<small>'+displayTime(t.startedAt)+elapsed+'</small>'+
  (t.truncated?'<p>Showing the last four route changes.</p>':'')+
  (routes||'<p>No model reply recorded.</p>')+
  attemptDetails(t)+
  '<small>'+known+(t.attempts&&t.totalTokens!=null?' · recorded replies only':'')+'</small>');
}
function matchingEvents(id){return state.nodes.filter(n=>n.sid===id||n.actor===id)}
// Compare individual worker turns. A shared ID shows reuse, not equal tasks or savings.
function workerTurn(a){
 const v=a?.activity,t=v?.turns?.at(-1);
 if(!a?.child||!t)return '';
 const mode=v.count>1?'Reused session':'First turn';
 const elapsed=t.endedAt>=t.startedAt?elapsedText(t.endedAt-t.startedAt):'No end recorded';
 const tokens=t.totalTokens==null?'Tokens unknown':t.totalTokens.toLocaleString('en-GB')+' tokens';
 return ' · '+mode+' · Last turn: '+elapsed+' · '+tokens+(t.attempts?' (replies only)':'');
}
function sessionItem(id){
 const record=sessionRows.get(id),a=live.get(id),count=matchingEvents(id).length;
 const suffix=a?.activity?(' · turns: '+a.activity.count):a?' · no turn data':'';
 const extra=a?.child?'Subagent · ':'';
 const last=a?.activity?.turns?.at(-1)?.routes?.at(-1);
 const hint=last?' · '+(last.provider||'Unknown provider'):'';
 return entry(record.title,extra+record.status+suffix+' · events: '+count+hint+workerTurn(a),'activity',id,icon(a?.child?'people':'sessions'),false,last);
}
function sessionPanel(id){
 const record=sessionRows.get(id),a=live.get(id),v=a?.activity;
 if(!record)return '<p>Session is no longer available in this workspace.</p>';
 const linked=matchingEvents(id),kids=[...live.values()].filter(r=>r.parentId===id);
 let html=section(record.title,'<p class="mono">'+esc(id)+'</p>'+
  '<p>'+esc(a?.child?'Subagent':'Session')+(v?.role?' · '+esc(v.role):'')+' · '+esc(record.status)+'</p>'+
  (v?'<p>Created '+displayTime(v.createdAt)+' · turns: '+v.count+esc(workerTurn(a))+'</p>':'')+
  (a?.parentId&&sessionRows.has(a.parentId)?button('activity',icon('left')+'Parent session',a.parentId):''));
 if(linked.length)html+=section('Plan events',linked.map(n=>eventRow(n)).join('')+
  row(button('highlightSession','Highlight on timeline',id)));
 else html+='<p>No plan events linked to this session.</p>';
 if(kids.length)html+=section('Subagents',kids.map(k=>sessionItem(k.id)).join(''));
 if(!v)return html+'<p>DSH metadata unavailable. Model and usage unknown.</p>';
 if(!v.count)return html+'<p>No turns yet.</p>';
 html+='<p>This is session activity, not proof a requirement is met.</p>';
 if(v.count>v.turns.length)html+='<p>Showing the last '+v.turns.length+' of '+v.count+' turns. Full history is in DSH.</p>';
 return html+v.turns.slice().reverse().map(renderTurn).join('');
}
// Only intervals with both endpoints contribute. Idle gaps do not count;
// parallel parent and child turns share the same wall-clock time.
function elapsedText(ms){
 const s=Math.floor(ms/1000),m=Math.floor(s/60),h=Math.floor(m/60);
 if(ms>0&&!s)return 'less than a second';
 return [h?h+' h':'',m%60?m%60+' min':'',s%60||!s?s%60+' s':''].filter(Boolean).join(' ');
}
function forecastSummary(metrics){
 const show=text=>section('Schedule forecast',text);
 const estimates=plan.forecasts;
 if(estimates===undefined||Array.isArray(estimates)&&!estimates.length)return show('<p>No completion date has been estimated yet.</p>');
 const stamp=value=>{
  if(typeof value!=='string'||!/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)$/.test(value))return NaN;
  const day=value.slice(0,10);
  return Number.isFinite(Date.parse(day))&&new Date(day).toISOString().startsWith(day)?Date.parse(value):NaN;
 };
 const rows=Array.isArray(estimates)?estimates.map(f=>({at:stamp(f?.at),start:stamp(f?.earliest),end:stamp(f?.latest),reason:f?.reason})).sort((a,b)=>a.at-b.at):[];
 if(!rows.length||rows.some((r,i)=>!Number.isFinite(r.at)||!(r.start<=r.end)||r.at===rows[i-1]?.at||typeof r.reason!=='string'||!r.reason.trim())){
  return show('<p>Check the dates, time zone and reason in forecasts. Forecast times must not repeat.</p>');
 }
 const format=new Intl.DateTimeFormat('en-GB',{dateStyle:'short',timeStyle:'short',timeZone:'UTC'});
 const range=(label,r)=>'<p>'+label+' · '+format.format(r.at)+'<br><strong><span style="white-space:nowrap">'+format.format(r.start)+'</span> — <span style="white-space:nowrap">'+format.format(r.end)+'</span></strong></p>';
 const current=rows.at(-1),previous=rows.at(-2);
 const stampLabel=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'UTC'});
 metrics.finish=stampLabel.formatRange(current.start,current.end);
 const shift=ms=>ms===0?'unchanged':(ms>0?'later by ':'earlier by ')+(ms%86400000===0?(Math.abs(ms)/86400000).toLocaleString('en-GB',{style:'unit',unit:'day',unitDisplay:'long'}):elapsedText(Math.abs(ms)));
 let text='<small>Estimates from the plan, not a hard deadline. Times in UTC.</small>'+range('Current',current);
 if(previous){
  const start=current.start-previous.start,end=current.end-previous.end;
  text+=range('Previous',previous)+'<p>'+(start===end?'Both dates: '+shift(start):'Range start: '+shift(start)+'. End: '+shift(end))+'.</p>';
  if(rows.length>2)text+=range('Initial',rows[0]);
 }
 return show(text+'<p class="handoff"><strong>Reason:</strong> '+esc(current.reason)+'</p>');
}
function costSummary(metrics){
 const show=text=>section('Cost',text);
 const budget=plan.budget,valid=n=>Number.isFinite(n)&&n>=0;
 if(budget===undefined){metrics.budget='No rates set';return show('<p>No rates or spending limit set.</p>')}
 const {currency,limit,rates}=budget??{};
 const key=r=>JSON.stringify([r.provider,r.model]),prices=new Map();
 if(typeof currency!=='string'||!/^[A-Z]{3}$/.test(currency)||limit!==undefined&&!valid(limit)||!Array.isArray(rates)){
  return show('<p>Cost unknown. Check the currency, limit and rates in the plan.</p>');
 }
 for(const r of rates){
  if(![r?.provider,r?.model].every(v=>typeof v==='string'&&v.trim())||!valid(r.input)||!valid(r.output)||
     r.cacheRead!==undefined&&!valid(r.cacheRead)||r.cacheWrite!==undefined&&!valid(r.cacheWrite)||prices.has(key(r))){
   return show('<p>Cost unknown. Check prices and duplicate rates for the same model and provider.</p>');
  }
  prices.set(key(r),r);
 }
 // Compare decimal prices before rounding: 0.1 + 0.2 must not exceed 0.3.
 const gaps=new Set();
 let amount=0n,scale=0,priced=false,missing=0,unrated=0,unavailable=0;
 function units(value,perMillion=false){
  const [mantissa,exponent]=value.toExponential().split('e'),digits=mantissa.replace('.','');
  const places=digits.length-1-Number(exponent)+(perMillion?6:0);
  if(places>scale){amount*=10n**BigInt(places-scale);scale=places}
  return BigInt(digits)*10n**BigInt(scale-places);
 }
 for(const {activity:v} of live.values()){
  if(!Array.isArray(v?.costs)||!v.replies||!v.summaries){unavailable++;continue}
  let left=v.replies.calls+v.summaries.calls;
  for(const r of v.costs){
   left-=r.calls;
   const rate=prices.get(key(r));
   if(!rate){unrated+=r.calls;continue}
   if(!r.input&&!r.output&&!r.cacheRead&&!r.cacheWrite)priced=true;
   for(const field of ['input','output','cacheRead','cacheWrite']){
    if(!r[field])continue;
    if(rate[field]===undefined){gaps.add(field==='cacheRead'?'cache read':'cache write');continue}
    const price=units(rate[field],true);
    amount+=BigInt(r[field])*price;priced=true;
   }
  }
  missing+=left;
 }
 const cap=limit===undefined?null:units(limit);
 const format=new Intl.NumberFormat('en-GB',{maximumSignificantDigits:15});
 const money=n=>format.format(n+'e-'+scale)+' '+currency;
 const partial=unavailable||missing||unrated||gaps.size;
 if(priced)metrics.cost=(partial?'At least ':'')+money(amount);
 metrics.budget=cap===null?'No spending limit':!priced||partial?'Limit: '+money(cap):amount>cap?'Over limit: '+money(amount-cap):'Remaining: '+money(cap-amount);
 metrics.over=cap!==null&&priced&&amount>=cap;
 const details=[!rates.length?'No rates in the plan.':'',!live.size?'No DSH data.':'',unavailable?'Sessions without cost data: '+unavailable+'.':'',
  missing?'Calls without exact token or model breakdown: '+missing+'.':'',unrated?'Calls without a rate: '+unrated+'.':'',
  gaps.size?'No price for '+[...gaps].join(' and ')+'.':''].filter(Boolean).join(' ');
 let result='<div class="measure"><strong>'+(priced?(partial?'Estimate: at least ':'Estimate: ')+money(amount):'Cost unknown')+'</strong></div>';
 if(details)result+='<p>'+details+'</p>';
 if(cap===null)result+='<p>No spending limit set.</p>';
 else{
  result+='<p>Spending limit: <strong>'+money(cap)+'</strong><br>'+
   (!priced||partial?'Remaining budget unknown.':amount>cap?'Over limit: '+money(amount-cap):'Remaining: '+money(cap-amount))+'</p>';
  if(priced&&amount>=cap)result+='<p class="conflict">The estimate '+(amount>cap?'exceeds':'reaches')+' the limit. The owner decides whether to continue.</p>';
  result+='<small>The limit is a warning. It does not stop work.</small>';
 }
 return show(result+'<p><small>Estimate from plan rates per million tokens, not an invoice. Replies and summaries with a model call are included.</small></p>');
}
function runtimeSummary(metrics){
 const rows=[...live.values()],available=rows.filter(s=>s.activity),spans=[];
 if(!available.length)return section('Time and tokens','<p>Time and token usage are unavailable without DSH session data.</p>');
 let count=0,seen=0,total=0,attempts=0,known=0;
 const tally=()=>({tokens:0,calls:0,missing:0}),replies=tally(),summaries=tally();
 for(const {activity:v} of available){
  count+=v.count;seen+=v.turns.length;
  for(const t of v.turns){
   if(!Number.isSafeInteger(t.startedAt)||!Number.isSafeInteger(t.endedAt)||t.endedAt<t.startedAt)continue;
   spans.push([t.startedAt,t.endedAt]);total+=t.endedAt-t.startedAt;
  }
  if(!v.replies||!v.summaries)continue;
  known++;attempts+=v.attempts;
  for(const [a,b] of [[replies,v.replies],[summaries,v.summaries]]){
   a.tokens+=b.tokens;a.calls+=b.calls;a.missing+=b.missing;
  }
 }
 let elapsed=0,right=-Infinity;
 for(const [start,end] of spans.sort((a,b)=>a[0]-b[0])){
  elapsed+=Math.max(0,end-Math.max(right,start));right=Math.max(right,end);
 }
 if(spans.length)metrics.time=elapsedText(elapsed);
 metrics.coverage=spans.length+' of '+count+' recorded turns';
 const sum=replies.tokens+summaries.tokens;
 const calls=replies.calls+summaries.calls,missing=replies.missing+summaries.missing;
 if(known&&calls>missing&&Number.isSafeInteger(replies.tokens)&&Number.isSafeInteger(summaries.tokens)&&Number.isSafeInteger(sum)){
  const incomplete=missing||known<rows.length;
  metrics.tokens=(incomplete?'At least ':'')+sum.toLocaleString('en-GB');
  metrics.tokenNote='Replies + summaries';
 }
 const time=spans.length?'<div class="measure"><strong>'+elapsedText(elapsed)+'</strong> without overlap<br><small>Sum of durations: '+elapsedText(total)+'</small></div>':'<p>No turns with a known duration.</p>';
 const tokens=b=>{
  if(!b.calls||b.missing===b.calls||!Number.isSafeInteger(b.tokens))return 'no data';
  return (b.missing?'at least ':'')+b.tokens.toLocaleString('en-GB');
 };
 return section('Turn time',time+'<p>Sessions with data: '+available.length+' of '+rows.length+'. Turns included: '+spans.length+' of '+count+'.</p>'+
   (seen<count?'<p>Showing the last eight turns per session. Earlier turns outside the window: '+(count-seen)+'.</p>':'')+
   (seen>spans.length?'<p>Without exact bounds: '+(seen-spans.length)+'. Their time is excluded.</p>':'')+
   '<small>Gaps between turns are excluded. Waiting within a turn counts toward its duration.</small>')+
  section('Token usage',known?'<p>Replies: <strong>'+tokens(replies)+'</strong><br>Summaries: <strong>'+tokens(summaries)+'</strong></p>'+
   '<p>DSH session history included: '+known+' of '+rows.length+'. Replies recorded: '+replies.calls+', summaries: '+summaries.calls+'.</p>'+
   (replies.missing+summaries.missing?'<p>Without exact usage: '+(replies.missing+summaries.missing)+'.</p>':'')+
   '<small>Cache included. Attempts without a reply ('+attempts+') are not added.</small>':'<p>No aggregate counters in this data version.</p>');
}
function panel(type,v='',back=false,refresh=false){
 if(drawer.open&&!back&&activePanel)historyStack.push(activePanel);else if(!drawer.open)historyStack=[];
 activePanel={type,v};let h='',title='';const n=get(v)||get(state.selected);
 switch(type){
 case 'open':title='Event details';h=detail(n);break;
 case 'metric':title=metricCards.get(v)?.title||'Metric details';h=metricTrace(v);break;
 case 'pending':title=hasWithdrawn()?'Project work':'Open work';h=pendingView();break;
 case 'people':title='Agents';h=[...agentIds].map(id=>live.has(id)?sessionItem(id):entry(people[id].name,'Events: '+ordered().filter(n=>n.actor===id).length,'profile',id,idtag(id))).join('');break;
 case 'profile':title='Agent activity';h=profile(v);break;
 case 'sessions':title='Workspace sessions';h=[...sessionRows.keys()].map(sessionItem).join('');break;
 case 'activity':title='Session activity';h=sessionPanel(v);break;
 default:title='Timeline guide';h=section('Steps and time','<p>Each row groups one type of event. Arrows connect related events. Use Steps for one column per event or Time to see the gaps between them.</p>')+
 section('Move around','<p>Drag the timeline, use the navigator below it, or press the left and right arrow keys. Home and End take you to the first and last events. Press Escape to return to the summary.</p>')+
 section('Follow a thread','<p>Select a session or agent ID to highlight its events. In Details, select Highlight related events to see what led to an event and what followed. A target marks current work. A check mark identifies an independent check. Dashed cards show upcoming work. In Steps, upcoming work comes last; Time uses the original timestamps.</p>')+colorGuide();
 }
 if(refresh){
  setLabel($('panelTitle'),title);refreshContent($('body'),h);return;
 }
 $('panelTitle').textContent=title;$('body').innerHTML=h;$('panelBack').hidden=!historyStack.length;
 if(!drawer.open)drawer.showModal();drawer.scrollTop=0;drawer.querySelector('[data-act=close]').focus({preventScroll:true});
}
// Summary and timeline share the selection, navigation and links to the original event.

function entry(title,caption,act,val,mark,cur=false,route=null){
 return button(act,(mark||'')+'<span class="grow"><b>'+esc(title)+'</b><small>'+esc(caption)+(route?' · '+routeLabels(route.model,route.effort||route.eff):'')+'</small></span>'+icon('right',15),val,'item','aria-current="'+cur+'"'+(act==='goto'?' aria-description="Show on graph"':''));
}
function eventRow(n,act='goto'){
 return entry(n.title,(n.intent?'Recorded: ':n.future?'≈ ':'')+clock(n.t)+' · '+n.sid+' · '+status(n)+' · '+(n.actor==='owner'?'Owner':n.actor==='none'?'Unassigned':n.actor),act,n.id,'<span style="--t:'+css(n.k)+'">'+icon(n.k,19)+'</span>',n.id===state.selected,people[n.actor]?n:null);
}
function idtag(a){return '<span class="idtag" style="--ac:var(--'+people[a].color+')">'+a+'</span>'}
const section=(title,body)=>'<section>'+(title?'<h3>'+esc(title)+'</h3>':'')+body+'</section>';
const row=content=>'<div class="row actions">'+content+'</div>';

function closePanel(){if(drawer.open)drawer.close();activePanel=null;historyStack=[]}
function showPlan(graph,metrics=false){
 closePanel();if(library.open)library.close();
 const home=$('home'),hasEvents=!!state.nodes.length;
 const returning=home.hidden&&!graph&&!metrics&&layout;
 home.hidden=graph||metrics;
 $('insights').hidden=!metrics;
 $('shell').hidden=$('jumps').hidden=$('scaleGroup').hidden=$('graphFooter').hidden=!graph||!hasEvents;
 $('empty').hidden=!graph||hasEvents;
 const view=metrics?'metrics':graph?'graph':'projectSummary';
 for(const b of $('views').children)b.setAttribute('aria-pressed',String(b.dataset.act===view));
 if(metrics){renderMetrics();return}
 if(graph&&hasEvents){
  if(!layout)draw();
  center(state.selected);
 }else if(returning){
  for(const b of home.querySelectorAll('[data-act=goto]')){
   const selected=b.dataset.val===state.selected;
   b.setAttribute('aria-current',String(selected));
   if(selected){
    const group=b.closest('details');if(group)group.open=true;
    b.scrollIntoView({block:'nearest'});
   }
  }
 }
}
function reflow(){
 const near=ordered().reduce((a,b)=>Math.abs(layout.pos[a.id].cx-canvas.scrollLeft-canvas.clientWidth/2)<Math.abs(layout.pos[b.id].cx-canvas.scrollLeft-canvas.clientWidth/2)?a:b);
 const id=layout.pos[state.selected]&&Math.abs(layout.pos[state.selected].cx-canvas.scrollLeft-canvas.clientWidth/2)<canvas.clientWidth/2?state.selected:near.id;
 draw();center(id);
 if(!motion.matches)stage.animate([{opacity:.55},{opacity:1}],{duration:160,easing:'ease-out'});
}

// The headline figures and the expanded breakdown use the same validated totals.
function summaryParts(){
 const m={},runtimeCost=costSummary(m),runtimeTime=runtimeSummary(m);
 const metric=(label,value,note,cls='')=>'<div class="metric '+cls+'"><dt>'+esc(label)+'</dt><dd'+(value?'':' class="missing"')+'>'+esc(value||'—')+(note?'<small>'+esc(note)+'</small>':'')+'</dd></div>';
 const runtimeFigures=metric('Active time',m.time,m.coverage||'No recorded durations')+
  metric('Tokens',m.tokens,m.tokenNote||'No usage data')+
  metric('Estimated cost',m.cost,m.budget||'Check plan rates',m.over?'attention':'');
 return {runtimeFigures,runtimeCost,runtimeTime};
}
function stageView(){
 const originals=originalScopes([...(snapshot.journal?.events??[]),...(plan.events??[])]);
 if(!originals.size&&!plan.scopes?.length)return '';
 const heads=new Map(),intents=new Map(),indexed=new Map(),manual=new Map((plan.events||[]).map(e=>[e.id,e]));
 for(const n of state.nodes){
  indexed.set(n.id,n);
  if(n.intent){const row=n.record??manual.get(n.id);if(row)intents.set(row.work,row)}
 }
 for(const group of [...state.pending,...state.checked.map(n=>[n])])heads.set(group[0].record.work,group.map(n=>n.record));
 const scopes=scopeProgress(plan.scopes,intents,heads,e=>{
  const n=indexed.get(e.id);
  if(!n?.req)return 'invalid';
  if(n.req.withdrawn||n.req.links?.inactive)return 'withdrawn';
  if(n.req.links?.needsReview)return 'dependency';
  if(n.stale)return 'stale';
 },byId,ownerStamps,originals);
 const labels={planned:'Planned',waiting:'Waiting',checked:'Checked',submit:'Awaiting check',
  blocked:'Blocked',question:'Owner input',issue:'Issue',withdrawn:'Withdrawn',invalid:'Check plan',
  dependency:'Review links',conflict:'Conflict',stale:'Review version',pause:'Paused',handoff:'Handed off'};
 return scopes.map(g=>{
  if(g.invalid)return '<p>Check the step list for '+esc(g.title)+': '+g.gaps.slice(0,20).map(esc).join(', ')+'.</p>';
  const positions=new Map(g.steps.map((s,i)=>[s.work,i+1]));
  const list=g.steps.map(s=>{
   const label=s.gaps?.length?'Check links':s.unconfirmed?'Checked earlier':labels[s.status]||'In progress';
   const deps=s.dependsOn.length?' · After '+s.dependsOn.map(k=>positions.get(k)).join(', '):'';
   const attrs=s.event?'':'disabled';
   const description=s.status==='checked'?'':[s.reason,s.next].filter(Boolean).map(text=>'<small>'+esc(text)+'</small>').join('');
   return '<li>'+button('goto','<span class="stageState">'+esc(label)+'</span><span class="stageText"><b>'+esc(s.title)+'</b>'+description+'</span><span class="stageRef">'+esc(s.requirement||s.work)+esc(deps)+'</span>',s.event||'','stage '+s.status,attrs)+'</li>';
  }).join('');
  const gaps=g.gaps?.length?'Missing links: '+g.gaps.slice(0,20).map(esc).join(', '):
   g.unconfirmed?.length?'Checked '+g.checked+' of '+g.total+' steps · original scope not confirmed':'';
  const omitted=(g.omitted??[]).slice(0,10).map(c=>'<p>'+esc(c.id)+': '+esc(String(c.text??'').slice(0,200))+'</p>').join('');
  return '<details class="stagePlan" open><summary><strong>'+esc(g.title)+'</strong><span>'+(gaps||'Checked '+g.checked+' of '+g.total+' steps')+'</span></summary>'+(gaps?'':'<progress max="'+g.total+'" value="'+g.checked+'" aria-label="Checked steps"></progress>')+omitted+'<ol>'+list+'</ol></details>';
 }).join('');
}
const lists=new Map();
function paged(key,rows,render,first=40){
 if(rows.length<=first+30)return rows.map(render).join('');
 lists.set(key,{rows,render});
 return listPage(key,0,first);
}
function listPage(key,offset,count=40){
 const {rows,render}=lists.get(key),end=offset+count;
 const more=end<rows.length?button('moreRows','Show more · '+(rows.length-end),key,'btn','data-offset="'+end+'"'):'';
 return rows.slice(offset,end).map(render).join('')+more;
}
function contextAlerts(){
 const rows=[...byId.values()].filter(r=>!requirementInactive(r)&&r.links.context?.review.length);
 if(!rows.length)return '';
 const item=r=>{
  const ids=r.links.context.review;
  const caption=contextReason(r,ids[0])+(ids.length>1?' · +'+(ids.length-1)+' more':'');
  return entry(r.title,caption,'requirement',r.id,icon('book'));
 };
 return '<section><h2>Review context <span>'+rows.length+'</span></h2>'+rows.slice(0,3).map(item).join('')+
  (rows.length>3?'<details><summary>Show more · '+(rows.length-3)+'</summary>'+paged('context-alerts',rows.slice(3),item)+'</details>':'')+'</section>';
}
function projectSummary(){
 const m={},parts={...summaryParts(),schedule:forecastSummary(m)};
 const timestamp=Number.isFinite(snapshot.readAt)?'<small>Plan read '+esc(displayTime(snapshot.readAt))+'</small>':'';
 const heading='<div class="homeTitle"><div><h1>Project summary</h1>'+timestamp+'</div><p>Estimated finish: <strong>'+esc(m.finish?m.finish+' UTC':'No forecast')+'</strong></p></div>';
 const breakdown='<h2>Session activity</h2><dl class="metrics" id="runtimeFigures">'+parts.runtimeFigures+'</dl><div class="breakdown">'+
  [['runtimeCost','Cost and budget'],['schedule','Forecast history'],['runtimeTime','Time and token usage']].map(([key,title])=>
  '<details><summary>'+title+'</summary><div id="'+key+'">'+parts[key]+'</div></details>').join('')+'</div>';
 if(graphError)return heading+'<h2>History unavailable</h2><p>'+esc(graphError)+'</p>'+breakdown;
 const active=[],attention=[],waiting=[],questions=[...state.questions];let withdrawn=0;
 for(const group of state.pending){
  const n=group[0];
  if(n.req.withdrawn){withdrawn++;continue}
  if(state.questions.has(n))continue;
  if(group.length>1||n.stale||['blocked','issue','pause'].includes(n.record.op))attention.push(...group);
  else if(n.record.op==='submit')waiting.push(n);
  else active.push(n);
 }
 const planned=state.nodes.filter(n=>n.future&&!n.req?.withdrawn);
 const checks=state.checked.slice().reverse();
 const list=(title,rows,mark,describe,empty='')=>{
  if(!rows.length&&!empty)return '';
  const item=n=>entry(n.title,describe(n),'goto',n.id,icon(mark),n.id===state.selected);
  const rest=rows.length>3?'<details><summary>Show more · '+(rows.length-3)+'</summary>'+paged('home-'+mark,rows.slice(3),item)+'</details>':'';
  return '<section data-group="'+mark+'"><h2 id="group-'+mark+'" tabindex="-1">'+title+' <span>'+rows.length+'</span></h2>'+(rows.length?rows.slice(0,3).map(item).join('')+rest:'<p>'+empty+'</p>')+'</section>';
 };
 const next=n=>n.record?.next?' · Next: '+n.record.next:'';
 const conflicts=new Set(state.pending.filter(g=>g.length>1).flat());
 const problem=n=>conflicts.has(n)?'Conflict · '+n.id:
  status(n)+(n.stale?' · Check the requirement':(n.note?' · '+n.note:'')+next(n));
 const work=list('Owner questions',questions,'ask',n=>n.note+next(n))+
  list('Needs attention',attention,'stop',problem)+
  list('Current work',active,'target',n=>(n.role?n.role+' · ':'')+status(n)+(next(n)||' · '+n.note),'No work in progress.')+
  (withdrawn?'<p>Withdrawn: '+withdrawn+'.</p>':'');
 const future=list('Planned steps',planned,'clock',n=>(n.intent?'Recorded: ':'Planned: ')+clock(n.t)+(n.duration?' · Estimate: '+elapsedText(n.duration*60000):'')+(n.note?' · '+n.note:'')+next(n),'No upcoming steps.');
 const review=list('Awaiting check',waiting,'test',n=>'Independent tester · Build: '+n.record.build+next(n))+
  list('Checked',checks,'check',n=>'Build: '+n.record.build+' · '+n.note,'No independent checks yet.')+
  (checks.length?'<small>Independent checks do not imply owner acceptance.</small>':'');
 const latest=state.nodes.filter(n=>!n.future&&!n.record&&!n.intent).reverse();
 const totals=[['target','Current',active],['clock','Planned',planned],['test','Awaiting check',waiting],['check','Checked',checks]];
 const counts='<nav aria-label="Work status" class="workCounts">'+totals.map(([key,label,rows])=>
  button('workGroup',icon(key,16)+'<span>'+label+'</span><b>'+rows.length+'</b>',key,'statusJump',rows.length?'aria-controls="group-'+key+'"':'disabled')).join('')+'</nav>';
 return heading+counts+contextAlerts()+stageView()+'<div class="workColumns"><div>'+work+review+'</div><div>'+future+
  list('Other events',latest,'flow',n=>status(n)+' · '+clock(n.t))+'</div></div>'+breakdown;
}
// One row per recorded start. Reopens count changes across the history;
// issues, times, firstPass and coverage describe the current revision. Intents are
// history and forecasts, not part of the work's lifecycle chain.
function outcomeRows(state, plan, now) {
  const nodes = Array.isArray(state?.nodes) ? state.nodes : [];
  const clock = value => {
    if (typeof value === 'number') return Number.isFinite(value) ? value : null;
    if (value instanceof Date) return Number.isFinite(value.getTime()) ? value.getTime() : null;
    if (typeof value === 'string') {
      const time = Date.parse(value);
      return Number.isFinite(time) ? time : null;
    }
    return null;
  };
  const nowMs = clock(now);
  const checked = new Set();
  for (const node of Array.isArray(state?.checked) ? state.checked : []) {
    const id = node?.record?.id;
    if (typeof id === 'string') checked.add(id);
  }

  // A step intent can live in the journal or in the legacy manual events.
  const forecasts = new Map();
  const noteForecast = event => {
    if (!event || event.planned !== true || typeof event.work !== 'string' || !event.work) return;
    const minutes = event.durationMinutes;
    if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes < 0) return;
    const at = clock(event.at);
    const previous = forecasts.get(event.work);
    if (previous && !(at !== null && (previous.at === null || at >= previous.at))) return;
    forecasts.set(event.work, { at, durationMs: minutes * 60000 });
  };
  for (const node of nodes) noteForecast(node?.record);
  if (Array.isArray(plan?.events)) for (const event of plan.events) noteForecast(event);

  const byWork = new Map();
  for (const node of nodes) {
    const record = node?.record;
    if (!record || typeof record.work !== 'string' || !record.work) continue;
    let group = byWork.get(record.work);
    if (!group) {
      group = { nodes: [], start: null };
      byWork.set(record.work, group);
    }
    group.nodes.push(node);
    if (record.op === 'start' && !group.start) group.start = node;
  }

  const rows = [];
  for (const [work, group] of byWork) {
    if (!group.start) continue;
    const items = group.nodes.map(node => ({ node, record: node.record }));
    items.sort((left, right) => {
      const a = clock(left.record.at), b = clock(right.record.at);
      if (a === null) return b === null ? 0 : 1;
      if (b === null) return -1;
      return a - b;
    });
    const events = items.map(item => item.record);
    // A plan record is a root of its own and is never a work head.
    const life = items.filter(item => item.record.op !== 'plan');
    const byId = new Map(life.map(item => [item.record.id, item]));
    const parentIds = new Set();
    for (const item of life) {
      if (!Array.isArray(item.record.parents)) continue;
      for (const id of item.record.parents) parentIds.add(id);
    }
    const heads = life.filter(item => !parentIds.has(item.record.id));
    const conflict = heads.length > 1;
    const headItem = conflict ? null : heads[0] ?? null;
    const head = headItem?.record ?? null;
    const startRecord = group.start.record;
    const requirement = group.start.req ?? headItem?.node.req ?? null;
    const criteria = Array.isArray(requirement?.criteria) ? requirement.criteria : [];
    const criterionIds = new Set(criteria.map(criterion => criterion?.id).filter(id => typeof id === 'string'));

    const onVersion=life.filter(item=>item.record.version===head?.version);
    const submissions=onVersion.filter(item=>item.record.op==='submit').length;
    const issues=onVersion.filter(item=>item.record.op==='issue').length;
    const questions=onVersion.filter(item=>item.record.op==='question').length;
    let reopens=0;
    // A reopen is a new version directly after a confirmed result. Old journals
    // recorded that version change as a resume.
    for (const { record } of life) {
      if (record.op !== 'revision' && record.op !== 'resume') continue;
      if (!Array.isArray(record.parents) || record.parents.length !== 1) continue;
      const parent = byId.get(record.parents[0]);
      if (!parent || parent.record.op !== 'checked') continue;
      if (record.op === 'revision' || String(parent.record.version) !== String(record.version)) reopens++;
    }

    const verified = !!head && checked.has(head.id);
    const stale = conflict
      ? heads.some(item => !!item.node.stale)
      : !!headItem?.node.stale;
    const inactive = !!requirement && (
      (requirement.withdrawn !== undefined && requirement.withdrawn !== false) ||
      requirement.replacedBy != null ||
      !!requirement.links?.inactive
    );

    let start = null, end = null, deliveryMs = null, firstMs = null, reviewMs = null, blockedMs = null;
    let firstPass = null, covered = 0;
    if (head && !conflict) {
      const lineage = [];
      const seen = new Set();
      const stack = [headItem];
      while (stack.length) {
        const item = stack.pop();
        if (seen.has(item.record.id)) continue;
        seen.add(item.record.id);
        lineage.push(item);
        if (!Array.isArray(item.record.parents)) continue;
        for (const id of item.record.parents) {
          const parent = byId.get(id);
          if (parent) stack.push(parent);
        }
      }
      const version = String(head.version);
      const current = lineage.filter(item => String(item.record.version) === version);
      const currentTimes = current.map(item => clock(item.record.at));
      if (current.length && !currentTimes.some(time => time === null)) start = Math.min(...currentTimes);

      const submitTimes = current.filter(item => item.record.op === 'submit').map(item => clock(item.record.at));
      const submitTimesValid = submitTimes.length > 0 && !submitTimes.some(time => time === null);
      if (submitTimesValid) {
        const first = Math.min(...submitTimes);
        if (start !== null && first >= start) firstMs = first - start;
      }

      if (verified) {
        end = clock(head.at);
        if (start !== null && end !== null && end >= start) deliveryMs = end - start;
        if (submitTimesValid && end !== null) {
          const last = Math.max(...submitTimes);
          if (end >= last) reviewMs = end - last;
        }
        firstPass = submissions===1 && issues===0;
        if (Array.isArray(head.observations)) {
          const confirmed = new Set();
          for (const observation of head.observations) {
            const id = observation?.criterionId;
            if (criterionIds.has(id)) confirmed.add(id);
          }
          covered = confirmed.size;
        }
      }

      // Measure the union of blocked intervals once, even across a branch join.
      let from=null, total=0;
      for(const {record} of onVersion){
        if(record.op==='blocked'||record.op==='pause')from??=clock(record.at);
        if(from!==null&&['resume','resolve'].includes(record.op)){
          total+=clock(record.at)-from;from=null;
        }
      }
      if(start!==null&&(from===null||nowMs!==null&&nowMs>=from))blockedMs=total+(from===null?0:nowMs-from);

    }

    let forecastErrorMs = null;
    const forecast = forecasts.get(work);
    if (verified && forecast && start !== null && deliveryMs !== null) {
      forecastErrorMs = Math.abs(deliveryMs - forecast.durationMs);
    }

    rows.push({
      work,
      requirement: requirement?.id ?? startRecord.requirement ?? null,
      version: head ? String(head.version) : null,
      title: String(startRecord.title ?? group.start.title ?? work),
      events,
      head,
      start,
      end,
      verified,
      firstPass,
      submissions,
      issues,
      questions,
      reopens,
      deliveryMs,
      firstMs,
      reviewMs,
      blockedMs,
      stale,
      conflict,
      inactive,
      build: head?.build ?? null,
      criteria: criteria.length,
      covered,
      forecastErrorMs
    });
  }
  return rows;
}
// Build a ledger of observed effort. A session is not a work item. Join a turn
// only once, and only if all of its explicit references agree. Never pro-rate.
const metricNumber=n=>Number.isFinite(n)&&n>=0;
const metricCount=n=>Number.isSafeInteger(n)&&n>=0;
const metricSum=(rows,fn)=>rows.reduce((n,r)=>n+fn(r),0);
const metricMedian=values=>{
 const v=values.filter(metricNumber).sort((a,b)=>a-b),mid=Math.floor(v.length/2);
 return v.length?v.length%2?v[mid]:(v[mid-1]+v[mid])/2:null;
};
function metricSpan(spans){
 let end=-Infinity,ms=0;
 for(const [a,b] of spans.filter(v=>metricNumber(v[0])&&v[1]>=v[0]).sort((a,b)=>a[0]-b[0])){
  if(b>end)ms+=b-Math.max(a,end);
  end=Math.max(end,b);
 }
 return ms;
}
function metricGroups(rows,key){
 const result=new Map();
 for(const r of rows){const k=key(r);if(!result.has(k))result.set(k,[]);result.get(k).push(r)}
 return result;
}
function metricRelease(r){
 if(!r||typeof r!=='object'||Array.isArray(r)||Object.keys(r).some(k=>!['plan','harness','profile','plugins'].includes(k)))return '';
 const version=v=>typeof v==='string'&&v.length<=64&&/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.test(v);
 const hash=v=>typeof v==='string'&&/^[a-f0-9]{16}$/.test(v);
 if(!version(r.plan)||r.harness!==undefined&&!version(r.harness)||r.profile!==undefined&&!hash(r.profile)||r.plugins!==undefined&&!hash(r.plugins))return '';
 return [r.plan,r.harness||'?',r.profile||'?',r.plugins||'?'].join(' / ');
}
function metricRates(budget){
 const prices=new Map(),valid=Array.isArray(budget?.rates)&&typeof budget.currency==='string'&&/^[A-Z]{3}$/.test(budget.currency)&&
  (budget.limit===undefined||metricNumber(budget.limit));
 if(!valid)return null;
 for(const r of budget.rates){
  if(![r?.model,r?.provider].every(v=>typeof v==='string'&&v.trim())||!metricNumber(r.input)||!metricNumber(r.output)||
    ['cacheRead','cacheWrite'].some(k=>r[k]!==undefined&&!metricNumber(r[k])))return null;
  const key=JSON.stringify([r.provider,r.model]);if(prices.has(key))return null;prices.set(key,r);
 }
 return prices.size?{prices,currency:budget.currency}:null;
}
function metricRoute(r,rates){
 const fields=['input','output','cacheRead','cacheWrite'];
 const rate=rates?.prices.get(JSON.stringify([r.provider,r.model]));
 const split=fields.every(k=>metricCount(r[k])),total=split?metricSum(fields,k=>r[k]):null;
 const complete=split&&!r.missing&&metricCount(total);
 const cost=rate&&complete&&fields.every(k=>!r[k]||metricNumber(rate[k]))?
  metricSum(fields,k=>r[k]?r[k]*rate[k]/1000000:0):null;
 return {...r,tokens:complete?total:null,cost:metricNumber(cost)?cost:null};
}
function metricPhase(row,turn,matched){
 const checks=matched.some(e=>['checked','issue'].includes(e.op));
 if(checks||turn.role==='tester')return 'Verification';
 const previous=row.lastIssue;
 if(previous!==null&&previous<=(turn.endedAt??turn.startedAt))return 'Rework';
 if(turn.role==='architect'||turn.role==='orchestrator')return 'Architect';
 return 'Execution';
}
function metricLedger(state,plan,live,now){
 const rows=outcomeRows(state,plan,now),byWork=new Map(),anchors=new Map(),rates=metricRates(plan.budget);
 const releases=new Map(),requirements=new Map((plan.requirements??[]).map(r=>[r.id,r]));
 const recordIndex=new Map();
 for(const item of rows){
  const r=requirements.get(item.requirement),owner=r?.path?.[0];
  item.topic=typeof owner==='string'?owner:'';
  item.risk=typeof r?.risk==='string'?r.risk.slice(0,60):'';
  item.observations=[];item.turns=[];item.lastIssue=null;
  item.currentEvents=item.events.filter(e=>e.op!=='plan'&&String(e.version)===String(item.version));
  const versions=new Set();
  for(const e of item.events){
   recordIndex.set(e.id,e);
   if(e.op==='plan')continue;
   if(!anchors.has(e.session))anchors.set(e.session,[]);
   anchors.get(e.session).push(e);
  }
  for(const e of item.currentEvents){
   const signature=metricRelease(e.release);
   versions.add(signature);
   if(e.op==='issue'&&item.lastIssue===null)item.lastIssue=Date.parse(e.at);
  }
  item.release=versions.size>1?'mixed':versions.values().next().value||'';
  if(item.release&&item.release!=='mixed')releases.set(item.release,Math.max(item.start??0,releases.get(item.release)??0));
  byWork.set(item.work,item);
 }
 // Optional observations must name a real ledger event. They do not change a
 // check, grant permission, override system counters or imply owner acceptance.
 const observed=new Set();
 for(const a of Array.isArray(plan.measurements)?plan.measurements:[]){
  const e=recordIndex.get(a?.event),item=byWork.get(e?.work);
  if(!item||String(item.version)!==e.version||!['intervention','ownerTime','escapedDefect','earlyStop','forgotten','instructionPass','instructionFail','idle','overhead','autonomous','assisted'].includes(a?.kind))continue;
  if(typeof a.source!=='string'||!a.source.trim()||observed.has(e.id+':'+a.kind))continue;
  if(['idle','ownerTime','overhead'].includes(a.kind)&&!metricCount(a.ms))continue;
  if(a.kind==='escapedDefect'&&e.op!=='checked')continue;
  observed.add(e.id+':'+a.kind);item.observations.push({...a,source:a.source.slice(0,320)});
 }
 const turns=[],shared=[],unassigned=[],ambiguous=new Set();let totalTurns=0,unknownSessions=0;
 for(const [id,session] of live){
  const v=session.activity,detail=v?.metrics?.turns;
  if(!v){unknownSessions++;continue}
  totalTurns+=v.count??0;
  const history=anchors.get(id)??[],ordered=history.slice().sort((a,b)=>Date.parse(a.at)-Date.parse(b.at));
  const numbered=metricGroups(history.filter(e=>metricCount(e.turn)&&e.turn>0),e=>e.turn);
  const list=Array.isArray(detail)?detail:v.turns??[];
  let pos=0;
  for(const [i,t] of list.entries()){
   if(!metricNumber(t.startedAt))continue;
   const until=t.endedAt??Math.min(now,list[i+1]?.startedAt??Infinity);
   const known=numbered.get(t.turn)??[],matched=[...known];
   while(pos<ordered.length&&Date.parse(ordered[pos].at)<t.startedAt)pos++;
   while(pos<ordered.length&&Date.parse(ordered[pos].at)<=until){
    const e=ordered[pos++];if(!e.turn)matched.push(e);
   }
   const ids=new Set([...(t.workIds||[]),...matched.map(e=>e.work)]);
   const reports=Array.isArray(detail)?(t.routes??[]).map(r=>metricRoute(r,rates)):[];
   const aggregate=k=>reports.length&&reports.every(r=>metricNumber(r[k]))?metricSum(reports,r=>r[k]):null;
   const role=t.role||matched[0]?.agent?.role||v.role||'Unknown';
   const turn={...t,id,role,child:!!session.child,routes:reports,measured:Array.isArray(detail),matched,
    tokens:metricCount(t.totalTokens)?t.totalTokens:t.missing||t.routesTruncated?null:aggregate('tokens'),
    cost:t.missing||t.routesTruncated?null:aggregate('cost'),
    duration:metricNumber(t.endedAt)&&t.endedAt>=t.startedAt?t.endedAt-t.startedAt:null};
   turns.push(turn);
   if(ids.size>1||t.ambiguous||t.workOverflow||t.truncated){
    for(const work of ids)ambiguous.add(work);
    turn.shared=true;shared.push(turn);continue;
   }
   const item=byWork.get(ids.values().next().value);
   if(!item||t.startedAt>now||!metricNumber(item.start)||until<item.start||
      (metricNumber(item.end)&&t.startedAt>item.end)||matched.some(e=>e.version!==String(item.version))){unassigned.push(turn);continue}
   turn.work=item.work;turn.phase=metricPhase(item,turn,matched);item.turns.push(turn);
  }
 }
 for(const item of rows){
  item.turns.sort((a,b)=>a.startedAt-b.startedAt);
  const represented=new Set(item.turns.flatMap(t=>t.matched.map(e=>e.id)));
  item.coveredTurns=!ambiguous.has(item.work)&&item.turns.length>0&&item.currentEvents.every(e=>represented.has(e.id));
  const complete=k=>item.coveredTurns&&item.turns.every(t=>metricNumber(t[k])&&t.duration!==null)?metricSum(item.turns,t=>t[k]):null;
  item.tokens=complete('tokens');item.cost=complete('cost');
  item.interventions=item.observations.filter(a=>a.kind==='intervention');
  const signals=item.turns.filter(t=>!t.child&&['architect','orchestrator'].includes(t.role));
  item.ownerCalls=metricSum(signals,t=>t.nudges??0);
  const explicit=kind=>item.observations.some(a=>a.kind===kind);
  const completeSignals=item.coveredTurns&&signals.length&&signals.every(t=>metricCount(t.userInputs)&&metricCount(t.nudges)&&t.duration!==null);
  // One owner instruction, all recorded steps covered and no second prompt.
  // This is an observed proxy, never proof that no human intervened elsewhere.
  const inputs=metricSum(signals,t=>t.userInputs??0);
  item.autonomy=item.interventions.length||explicit('assisted')?false:explicit('autonomous')?true:
   !completeSignals?null:item.ownerCalls?false:inputs===1&&!item.questions&&signals.every(t=>!t.asks&&!t.ownerAborts)?true:null;
 }
 return {rows,byWork,turns,totalTurns,unassigned,shared,unknownSessions,rates,releases,requirements};
}
// Definitions are shared by the headline, chart, comparison and the evidence drawer.
const metricNum=n=>metricNumber(n)?n.toLocaleString('en-GB',{maximumFractionDigits:2}):'—';
const metricTime=n=>!metricNumber(n)?'—':n<1000?(n?'<1s':'0s'):n>=86400000?
 Math.floor(n/86400000)+'d '+Math.floor(n/3600000%24)+'h':elapsedText(n).replaceAll(' min','m').replaceAll(' h','h').replaceAll(' s','s');
const metricMoney=(n,rates)=>metricNumber(n)&&rates?n.toLocaleString('en-GB',{maximumFractionDigits:6})+' '+rates.currency:'—';
const metricPercent=(n,d)=>d?metricNum(n*100/d)+'%':'—';
function metricSummary(rows){
 const active=rows.filter(r=>!r.inactive),verified=active.filter(r=>r.verified),first=verified.filter(r=>r.firstPass);
 const known=verified.filter(r=>r.autonomy!==null),alone=known.filter(r=>r.autonomy);
 const typed=verified.filter(r=>metricNumber(r.cost)),metered=verified.filter(r=>metricNumber(r.tokens));
 const delivery=metricMedian(verified.map(r=>r.deliveryMs)),review=metricMedian(verified.map(r=>r.reviewMs));
 const money=metricSum(typed,r=>r.cost),tokens=metricSum(metered,r=>r.tokens);
 return {active,verified,first,known,alone,typed,metered,delivery,review,money,tokens,
  price:typed.length?money/typed.length:null,perWork:metered.length?tokens/metered.length:null};
}
function metricPeak(rows){return rows.reduce((v,r)=>metricNumber(r)?Math.max(v??0,r):v,null)}
function metricReport(book,rows,turns,now){
 const cards=new Map(),add=(group,key,title,value,note,formula,data=rows,usage=[],extra={})=>{
  const card={key,title,value,note,formula,rows:data,turns:usage,group,...extra};cards.set(key,card);return card;
 };
 const summary=metricSummary(rows);
 const {active,verified,first,known,alone,typed,metered,delivery,review,price,perWork}=summary;
 const real=turns.filter(t=>t.measured),money=n=>metricMoney(n,book.rates);
 const counted=(key,caption,fn)=>{
  const source=active.filter(fn);
  return add('Quality',key,caption,active.length?metricNum(source.length):'—','of '+active.length+' current works',caption+' in this selection.',source);
 };
 const med=(group,key,title,base,field,hint)=>{
  const valid=base.filter(r=>metricNumber(r[field]));
  add(group,key,title,metricTime(metricMedian(valid.map(r=>r[field]))),valid.length+' of '+base.length+' timed',hint,valid,[],{field});
 };
 const observation=(group,key,title,kind,field,hint)=>{
  const matches=rows.flatMap(r=>r.observations.filter(a=>a.kind===kind)),ids=new Set(matches.map(a=>a.event));
  const works=rows.filter(r=>r.observations.some(a=>ids.has(a.event)));
  const n=matches.length?field?metricSum(matches,a=>a[field]):matches.length:null;
  return add(group,key,title,field==='ms'?metricTime(n):field==='amount'?money(n):metricNum(n),matches.length?matches.length+' recorded':'Not observed',hint,works,[],{facts:matches});
 };
 const measured=(group,key,title,field,hint)=>{
  const available=real.filter(t=>metricCount(t[field]));
  const n=available.length?metricSum(available,t=>t[field]):null;
  add(group,key,title,metricNum(n),available.length+' measured turns',hint,[],available.filter(t=>t[field]>0),{field});
  return n;
 };
 const timed=verified.filter(r=>metricNumber(r.start)&&metricNumber(r.end));
 const beginning=timed.reduce((n,r)=>Math.min(n,r.start),Infinity),end=metricPeak(timed.map(r=>r.end));
 add('Quality','verified','Verified work',active.length?verified.length+' / '+active.length:'—','Independent checks','Current verified work divided by started work, excluding withdrawn and replaced requirements. A check is not acceptance.',active);
 add('Quality','first','First-pass success',metricPercent(first.length,verified.length),first.length+' of '+verified.length+' verified','One submission on the current revision and no returned issue. Failed tool calls are tracked separately.',verified);
 med('Timing','delivery','Median delivery',verified,'deliveryMs','From start of the current revision to a valid independent check. Includes waits.');
 med('Timing','review','Median review',verified,'reviewMs','From the last submission to its independent check, including the review queue.');
 med('Timing','firstResult','First result',active,'firstMs','Median from the start of this revision to the first submission. A submission is not proof.');
 add('Timing','elapsed','Elapsed',metricTime(timed.length?end-beginning:null),timed.length+' timed results','First start to last check across verified work. Parallel work is not added twice.',timed);
 const done=turns.filter(t=>metricNumber(t.duration));
 add('Timing','active','Active time',metricTime(done.length?metricSpan(done.map(t=>[t.startedAt,t.endedAt])):null),done.length+' closed turns','Union of observed intervals. No double counting parallel turns or counting time between them.',[],done);
 const blocked=active.filter(r=>metricNumber(r.blockedMs)&&r.blockedMs>0);
 add('Timing','block','Blocked time',metricTime(active.length?metricSum(blocked,r=>r.blockedMs):null),blocked.length+' affected works','Sum of blocked time per work, including open blockers. Overlap between different jobs is not elapsed time.',blocked,[],{field:'blockedMs'});
 const waiting=active.filter(r=>r.head?.op==='submit');
 add('Timing','queue','Awaiting review',active.length?metricNum(waiting.length):'—','Current queue','Submitted but not yet checked. Select a work item to see when and on which build.',waiting);
 observation('Timing','idle','Idle time','idle','ms','Only documented idle time with permitted work available. Gaps between sessions do not prove idleness.');
 med('Timing','forecast','Forecast error',verified,'forecastErrorMs','Median absolute error of the original duration estimate for an individual work item. No estimate means no sample.');
 add('Autonomy','autonomy','Autonomous delivery',metricPercent(alone.length,known.length),known.length+' of '+verified.length+' assessed','Verified work with a documented assessment, or one recorded input and no further prompt across covered architect turns. An unanswered question or a gap is not proof. Unassessed work is excluded.',verified,verified.flatMap(r=>r.turns.filter(t=>!t.child)));
 observation('Autonomy','interventions','Owner interventions','intervention',null,'Confirmed forced interventions only. A clarification is not an intervention; absence of evidence is not zero.');
 measured('Autonomy','nudges','Continuation prompts','nudges','Explicit short prompts to continue in the visible turns. These are signals, not necessarily corrections.');
 measured('Autonomy','autoContinuations','Automatic continuations','autoContinuations','Plan notices marked as continuations while an answer was stopping. Counted apart from plan reminders; an observed notice is not proof the stop was a defect.');
 measured('Autonomy','ownerAborts','Owner cancellations','ownerAborts','A user cancellation can be intentional. It is not automatically a failure.');
 observation('Autonomy','ownerTime','Owner time','ownerTime','ms','Documented time spent by the owner. Time waiting for a response is not time spent by a person.');
 const questions=active.filter(r=>r.questions);
 add('Autonomy','questions','Owner questions',active.length?metricNum(metricSum(questions,r=>r.questions)):'—',questions.length+' works','Recorded questions connected to blockers. These may be necessary decisions, not forced intervention.',questions);
 measured('Autonomy','workspaceReminders','Plan reminders','workspaceReminders','Restored conditions and older work notices, excluding separately marked automatic continuations. A notice is not a new owner request.');
 measured('Autonomy','asks','Clarification calls','asks','Calls to ask the owner, separate from recorded blockers. A question may be justified.');
 observation('Autonomy','early','Premature stops','earlyStop',null,'Confirmed stops with authorised work still available. A pause alone does not establish a defect.');
 observation('Autonomy','forgotten','Forgotten tasks','forgotten',null,'Requires a documented omission. Waiting, withdrawal and a missing owner decision do not qualify.');
 const open=active.filter(r=>['start','progress','resume','revision'].includes(r.head?.op)&&!r.stale&&!r.conflict);
 const ended=open.filter(r=>r.turns.some(t=>t.reason==='completed'&&t.matched.includes(r.head)));
 add('Autonomy','unfinished','Still open after turn',real.length?metricNum(ended.length):'—','Check the latest step','A normal turn ended with this work still active. The next step may be waiting or delegated. This is a signal, not a confirmed premature stop.',ended,ended.flatMap(r=>r.turns));
 const stale=open.filter(r=>now-Date.parse(r.head.at)>86400000);
 add('Autonomy','aging','No update in 24h',active.length?metricNum(stale.length):'—','Active work only','Active work with no journal update for 24 hours. Age alone is not evidence that it was forgotten.',stale);
 const paused=active.filter(r=>r.head?.op==='pause');
 add('Autonomy','pauses','Unresolved pauses',active.length?metricNum(paused.length):'—','Inspect before acting','Currently interrupted work with no continuation. Not proof it was forgotten.',paused);
 const interrupted=active.filter(r=>r.currentEvents.some(e=>e.op==='pause'));
 const resumed=interrupted.filter(r=>{
  const paused=r.currentEvents.findLastIndex(e=>e.op==='pause');
  return r.head&&!r.conflict&&r.currentEvents.slice(paused+1).some(e=>e.op==='resume');
 });
 add('Autonomy','recovery','Recovery rate',metricPercent(resumed.length,interrupted.length),resumed.length+' of '+interrupted.length+' interrupted','Interrupted works explicitly resumed after a pause on this version. Does not certify semantic recovery after a summary.',interrupted);
 const needs=active.filter(r=>r.issues>0);
 add('Quality','issues','Review issues',active.length?metricNum(metricSum(needs,r=>r.issues)):'—',needs.length+' works returned','All returns by an independent tester on the current revision.',needs);
 counted('reopened','Reopened work',r=>r.reopens>0).formula='New revisions after a previous check. A changed requirement does not imply a defect.';
 counted('stale','Needs review',r=>r.stale||r.conflict);
 observation('Quality','escaped','Escaped defects','escapedDefect',null,'A later defect explicitly linked to an earlier check. A revision or an issue before a check is not a missed defect.');
 const manual=new Map((plan.events??[]).map(e=>[e.id,e.work]));
 const intents=new Set(state.nodes.filter(n=>n.intent).map(n=>n.record?.work??manual.get(n.id)));
 const planned=active.filter(r=>intents.has(r.work));
 add('Harness','priorPlan','Plan coverage',metricPercent(planned.length,active.length),planned.length+' of '+active.length+' started','Started work with a matching recorded intention. Not every small action requires a plan. This measures a process, not quality.',active);
 const reqs=new Map();for(const r of active){if(!reqs.has(r.requirement))reqs.set(r.requirement,{seen:new Set(),checked:false});
  if(r.verified){const v=reqs.get(r.requirement);v.checked=true;for(const o of r.head?.observations??[])v.seen.add(o.criterionId)}
 }
 const requirements=[...book.requirements.values()].filter(r=>book.reqIds.has(r.id)&&!book.links.get(r.id)?.inactive);
 let total=0,passed=0,missing=0,proven=0;
 for(const r of requirements){const seen=reqs.get(r.id);if(seen?.checked)proven++;
  if(!r.criteria?.length)missing++;else{total+=r.criteria.length;passed+=r.criteria.filter(c=>seen?.seen.has(c.id)).length}
 }
 add('Quality','proof','Verified requirements',metricPercent(proven,requirements.length),proven+' of '+requirements.length+' requirements','Distinct active requirements with a current independent check. A requirement without work still counts in the full project.',active,[],{requirements});
 add('Quality','coverage','Evidence coverage',metricPercent(passed,total),passed+' of '+total+' criteria','Distinct criteria with a matching observation for this version. Requirements without criteria are separate.',active,[],{requirements});
 add('Quality','noCriteria','Missing criteria',requirements.length?metricNum(missing):'—','Requirements','Requirements with no recorded criteria. No observations are inferred.',[],[],{requirements:requirements.filter(r=>!r.criteria?.length)});
// The scope limits work and effort together. Workspace-wide unlinked turns are
// visible as gaps, never silently charged to a result, a specialist or a build.
const knownCost=turns.filter(t=>metricNumber(t.cost)),knownTokens=turns.filter(t=>metricNumber(t.tokens));
const attributed=turns.filter(t=>t.work),routes=real.flatMap(t=>t.routes);
const observedTotal=(sample,all,field,format)=>!sample.length?'—':(sample.length<all.length?'≥ ':'')+format(metricSum(sample,t=>t[field]));
const portion=(data,all=turns)=>data.length+' of '+all.length+' turns';
add('Cost','cost','Observed spend',observedTotal(knownCost,turns,'cost',money),book.rates?portion(knownCost):'No valid rates',
 'Sum of measured model calls in this selection. Rates per million tokens from the plan, including separate cache rates. Only recent visible turns, not a bill.',[],knownCost);
add('Cost','tokens','Observed tokens',observedTotal(knownTokens,turns,'tokens',metricNum),portion(knownTokens),'Input, output and cache tokens with exact counters. Not a monetary price. Missing turns never count as zero.',[],knownTokens);
add('Cost','resultCost','Cost per result',money(price),book.rates?typed.length+' of '+verified.length+' results':'No valid rates',
 'Mean recorded cost for verified works with measured turns covering each journal step, including reviews and fixes. Shared or unmatched calls cannot be allocated. Not total project cost.',typed,typed.flatMap(r=>r.turns));
add('Cost','resultTokens','Tokens per result',metricNum(perWork),metered.length+' of '+verified.length+' results','Mean measured tokens for verified works with all recorded steps covered. Not an estimate for missing turns.',metered,metered.flatMap(r=>r.turns));
const phase=(key,name,label,hint)=>{
 const sample=attributed.filter(t=>t.phase===name),priced=sample.filter(t=>metricNumber(t.cost));
 const counted=sample.filter(t=>metricNumber(t.tokens));
 add('Cost',key,label,observedTotal(priced,sample,'cost',money),counted.length?observedTotal(counted,sample,'tokens',metricNum)+' tokens':sample.length+' linked turns',hint+' These buckets classify whole linked turns, not individual messages.',[],sample);
};
phase('execution','Execution','Implementation cost','Non-reviewer specialists outside correction work.');
phase('reviewCost','Verification','Verification cost','Tester turns or turns linked to a check or an issue.');
phase('rework','Rework','Rework cost','Implementation after a returned issue, excluding the independent check itself.');
phase('architect','Architect','Architect cost','Architect and orchestrator turns outside corrections. This includes direct work and is not pure coordination.');
const meteredWork=attributed.filter(t=>metricNumber(t.tokens)),fixes=meteredWork.filter(t=>t.phase==='Rework');
add('Cost','reworkRate','Rework share',metricPercent(metricSum(fixes,t=>t.tokens),metricSum(meteredWork,t=>t.tokens)),portion(fixes,meteredWork),
 'Share of measured linked tokens spent on corrections. Counts the turn containing a fix, not a second copy of the reviewer effort.',[],meteredWork);
const splits=routes.filter(r=>metricNumber(r.tokens)),input=metricSum(splits,r=>r.input+r.cacheRead+r.cacheWrite),cached=metricSum(splits,r=>r.cacheRead);
add('Cost','cache','Cache read share',metricPercent(cached,input),input?metricNum(cached)+' cached input tokens':'No split counters','Cache reads divided by all measured input (fresh, read and written). Cache hits are not a claim of savings. See cost for actual rates.',[],real.filter(t=>t.routes.length));
const observedAttempts=real.filter(t=>t.attempts);
function routeSubset(field,base){
 const details=base.flatMap(t=>t.routes.filter(r=>r[field]).map(r=>metricRoute({provider:r.provider,model:r.model,...r[field]},book.rates)));
 const measured=details.filter(r=>metricNumber(r.cost)),amount=metricSum(measured,r=>r.cost);
 const calls=metricSum(measured,r=>r.calls),all=metricSum(base,t=>field==='failed'?t.attempts:t.compactions);
 return {value:calls?(calls<all?'≥ ':'')+money(amount):'—',note:calls+' of '+all+' priced',tokens:metricSum(details,r=>r.tokens??0)};
}
const failed=routeSubset('failed',observedAttempts);
add('Cost','failureCost','Failed attempt cost',failed.value,failed.note,'Failed streams with reported usage and matching rates. A subset of spend, not an additional charge. Unreported attempts are not free.',[],observedAttempts);
const summaries=real.filter(t=>t.compactions),maintenance=routeSubset('summary',summaries);
add('Harness','summaryCost','Summary overhead',maintenance.value,maintenance.tokens?metricNum(maintenance.tokens)+' measured tokens':maintenance.note,'Measured summary calls, a subset of spend. Does not include orchestration, system instructions or lost context.',[],summaries);
observation('Cost','overhead','Coordination time','overhead','ms','Only explicitly measured management intervals. All architect time is not overhead. See Harness for automatic signals.');
const tools=measured('Harness','tools','Tool calls','tools','Native and nested tool executions. The outer program is not counted twice.');
const failures=measured('Harness','errors','Tool failures','errors','Tool errors and explicit rejections, not an assessment of answer quality.');
add('Harness','failureRate','Tool failure rate',metricPercent(failures,tools),metricNum(failures)+' of '+metricNum(tools)+' calls','Failed tool calls divided by executed tool calls. No calls means no rate.',[],real.filter(t=>t.tools));
measured('Harness','invalid','Invalid calls','invalid','Requests rejected for invalid arguments. This is a subset of tool failures.');
measured('Harness','planRefusals','Blocked outside Plan','planRefusals','Attempts to change the project or delegate execution without a valid work link. Read-only calls are not counted.');
measured('Harness','textEdits','Small text edits','textEdits','Successful short document edits, whether or not a work was active. No file names or text are stored.');
measured('Harness','minorExceptions','Minor edit exceptions','minorExceptions','Single-edit exceptions requested with a reason. Not proof that the edit succeeded.');
measured('Harness','nested','Nested calls','nestedTools','Calls inside a program. Already included in tool calls.');
measured('Harness','attempts','Attempts without reply','attempts','Failed model attempts, not necessarily billable retries. Only measured usage enters cost.');
const calls=measured('Harness','calls','Model calls','calls','Recorded replies, failed attempts and model-based summaries.');
const retries=measured('Harness','retries','Retries','retries','A further non-summary model call after an incomplete attempt in the same turn.');
add('Harness','retry','Retry rate',metricPercent(retries,calls),metricNum(retries)+' of '+metricNum(calls)+' calls','Share of model calls that followed a failed attempt. A failed final attempt alone is not a retry.',[],real);
measured('Harness','reminders','Repeat warnings','reminders','Repeat-tool warnings issued by DSH. Not every repeated read is a waste.');
const compactions=measured('Harness','compactions','Compactions','compactions','Recorded history summaries. A summary is not proof of restored constraints.');
add('Harness','frequency','Compactions per turn',metricNum(real.length?compactions/real.length:null),real.length+' measured turns','Recorded compactions per visible measured turn.',[],real.filter(t=>t.compactions));
const after=real.filter(t=>t.compactions&&t.duration!==null),finished=after.filter(t=>!t.compactionErrors&&['completed','end-turn','end_turn'].includes(t.reason));
add('Harness','afterCompact','Finished after compaction',metricPercent(finished.length,after.length),finished.length+' of '+after.length+' closed turns','Normal endings of turns that included compaction, without a recorded compaction error. Not proof the right task was completed.',[],after);
const peak=real.filter(t=>metricNumber(t.peakTokens)),windows=peak.filter(t=>t.contextWindow>0);
add('Harness','peak','Peak context',metricPercent(metricPeak(windows.map(t=>t.peakTokens/t.contextWindow)),windows.length?1:0),peak.length?metricNum(metricPeak(peak.map(t=>t.peakTokens)))+' peak input tokens':'No prompt counters',
 'Largest measured request as a share of its known context window. Without a denominator, only the input high-water mark is available.',[],peak);
const architects=peak.filter(t=>['architect','orchestrator'].includes(t.role));
add('Harness','archContext','Architect context',metricNum(metricPeak(architects.map(t=>t.peakTokens))),architects.length+' measured turns','Largest architect request in input tokens. This is not a sum of repeated context.',[],architects);
const arch=meteredWork.filter(t=>t.phase==='Architect');
add('Harness','coord','Architect share',metricPercent(metricSum(arch,t=>t.tokens),metricSum(meteredWork,t=>t.tokens)),portion(arch,meteredWork),'Architect tokens outside review and correction turns divided by all measured linked tokens. An upper bound for coordination, not measured waste.',[],meteredWork);
const rated=rows.flatMap(r=>r.observations.filter(a=>['instructionPass','instructionFail'].includes(a.kind))),pass=rated.filter(a=>a.kind==='instructionPass');
add('Harness','instructions','Instruction compliance',metricPercent(pass.length,rated.length),rated.length+' explicit assessments','Recorded assessments only. A successful tool call is not proof an instruction was followed.',[],[],{facts:rated});
measured('Harness','feedback','Instruction complaints','instructionFeedback','Turns with recorded negative feedback about following instructions. Missing feedback does not count as positive.');
const replacements=metricSum(real,t=>t.replacements??0),continued=metricSum(real,t=>t.continued??0);
add('Harness','continuation','Context recovery',metricPercent(continued,replacements),continued+' of '+replacements+' replacements','History replacements followed by a model reply in the same turn. This does not certify recall of every instruction.',[],real.filter(t=>t.replacements));
const switched=real.filter(t=>new Set(t.routes.map(r=>JSON.stringify([r.provider,r.model,r.effort]))).size>1);
add('Agents','switches','Route changes',real.length?metricNum(switched.length):'—','Turns with multiple routes','Turns using several providers, models or effort levels. A different route does not necessarily mean a more expensive model.',[],switched);
const delegation=attributed.filter(t=>t.child);
add('Agents','delegation','Delegated turns',metricPercent(delegation.length,attributed.length),portion(delegation,attributed),'Linked child turns divided by all linked turns. Delegation is a choice, not a score.',[],attributed);
for(const reuse of [false,true]){
 const sample=turns.filter(t=>reuse?t.turn>1:t.turn===1);
 const cost=sample.filter(t=>metricNumber(t.cost));
 add('Agents',reuse?'reused':'fresh',reuse?'Reused session':'First turn',metricTime(metricMedian(sample.map(t=>t.duration))),
  sample.length+' turns · '+metricNum(metricMedian(sample.map(t=>t.tokens)))+' median tokens','Median turn time and tokens. Preparation is counted separately as the first turn. Median spend: '+money(metricMedian(cost.map(t=>t.cost)))+'. Compare similar work; this is not measured savings.',[],sample);
}
const shared=turns.filter(t=>t.shared),unassigned=turns.filter(t=>!t.work&&!t.shared);
if(shared.length||unassigned.length){
 add('Data','shared','Shared turns',metricNum(shared.length),'Not split across works','A turn with several work references or incomplete identifiers stays outside per-result totals.',[],shared);
 add('Data','unassigned','Unlinked turns',metricNum(unassigned.length),'No matching step','Missing work references or time outside the revision. Included once in total observed spend.',[],unassigned);
}
const untagged=rows.filter(r=>!r.release||r.release==='mixed'||r.release.includes('?'));
add('Data','builds','Incomplete versions',metricNum(untagged.length),'of '+rows.length+' works','Missing release, mixed builds or a partial fingerprint. Never assigned to the currently installed version.',untagged);
add('Data','meter','Work attribution',metricPercent(attributed.length,turns.length),portion(attributed),'Turn references must agree on one work. Ambiguous turns are not split or charged to a result.',[],attributed);
add('Data','prices','Priced turns',metricPercent(knownCost.length,turns.length),portion(knownCost),book.rates?'Every route must have matching provider and model rates for its non-zero fields.':'Define unique model rates per million tokens and a currency in the plan budget. Missing rates are not free usage.',[],turns);
add('Data','uncosted','Incomplete results',metricNum(verified.length-typed.length),'of '+verified.length+' verified','Verified work with no uniquely linked, completely priced set of recorded steps.',verified.filter(r=>!metricNumber(r.cost)));
 return {cards,summary};
}
// Dense comparisons, with a row or column opening the same trace as a figure.
function metricFilters(book,choose,now){
 const scopes=Array.isArray(plan.scopes)?plan.scopes.filter(g=>g&&typeof g.id==='string'&&Array.isArray(g.steps)):[];
 const scope=scopes.find(g=>g.id===choose.scope),allowed=scope?new Set(scope.steps.map(s=>s?.work)):null;
 const start=choose.days==='all'?0:now-Number(choose.days)*86400000;
 const groups=new Set(),risks=new Set();
 for(const row of book.rows){if(row.topic)groups.add(row.topic);if(row.risk)risks.add(row.risk)}
 if(!scope)choose.scope='';
 if(!groups.has(choose.topic))choose.topic='';if(!risks.has(choose.risk))choose.risk='';
 const broad=!scope&&!choose.topic&&!choose.risk;
 const rows=book.rows.filter(r=>(!allowed||allowed.has(r.work))&&(!choose.topic||r.topic===choose.topic)&&
  (!choose.risk||r.risk===choose.risk)&&(!start||(metricNumber(r.start)&&r.start>=start&&r.start<=now)));
 const work=new Set(rows.map(r=>r.work));
 const turns=book.turns.filter(t=>t.work?work.has(t.work):broad&&t.startedAt>=start&&t.startedAt<=now);
 book.reqIds=new Set(rows.map(r=>r.requirement));
 if(!start){
  if(broad)book.reqIds=new Set(book.requirements.keys());
  else for(const n of state.nodes)if(n.future&&n.req&&(!allowed||allowed.has(n.record?.work??n.id))&&
    (!choose.topic||n.req.path[0]===choose.topic)&&(!choose.risk||book.requirements.get(n.req.id)?.risk===choose.risk))book.reqIds.add(n.req.id);
 }
 book.links=requirementLinks([...book.requirements.values()],taskContexts(plan));
 return {rows,turns,start,scope,scopes,groups,risks,broad};
}
function metricSelect(id,label,choices,current){
 return '<label class="mSelect"><span>'+esc(label)+'</span><select id="m-'+id+'" data-filter="'+id+'">'+choices.map(([value,text])=>
  '<option value="'+esc(value)+'"'+(current===value?' selected':'')+'>'+esc(text)+'</option>').join('')+'</select></label>';
}
function metricTimeline(report,rows,book,choose){
 const names={delivery:'Delivery',first:'First pass',cost:'Cost'},mode=choose.trend;
 const timed=rows.filter(r=>metricNumber(r.start)&&!r.inactive).sort((a,b)=>a.start-b.start);
 const distinct=new Set(timed.map(r=>new Date(r.start).toISOString().slice(0,10)));
 const byWork=timed.length<=10&&distinct.size<2;
 const precision=distinct.size>12?7:10;
 const parts=byWork?timed.map(r=>[r.work,[r]]):[...metricGroups(timed,r=>new Date(r.start).toISOString().slice(0,precision))];
 const bars=parts.slice(-12).map(([label,group],i)=>{
  const s=metricSummary(group),n=s.verified.length,key='period-'+mode+'-'+label;
  const value=mode==='delivery'?s.delivery:mode==='cost'?s.price:n?s.first.length/n:null;
  const formatted=mode==='delivery'?metricTime(value):mode==='cost'?metricMoney(value,book.rates):metricPercent(s.first.length,n);
  report.cards.set(key,{key,title:label,value:formatted,note:n+' verified · '+group.length+' started',rows:group,
   formula:report.cards.get(mode==='cost'?'resultCost':mode).formula,turns:mode==='cost'?group.flatMap(r=>r.turns):[]});
  return {label,key,value,formatted};
 });
 const max=mode==='first'?1:Math.max(1,...bars.map(b=>b.value||0));
 return '<section class="mPanel mPlot"><div class="mSectionHead"><h2>Performance</h2><div class="choice" aria-label="Chart measure" role="group">'+
  Object.entries(names).map(([k,name])=>button('metricTrend',name,k,'','aria-pressed="'+(mode===k)+'"')).join('')+'</div></div>'+
  '<p class="mMuted">'+(mode==='delivery'?'Median time to check':mode==='first'?'Passed on first submission':'Mean cost per measured result')+
  (byWork?' · By work item':(precision===10?' · By start date':' · By start month')+' (UTC)')+(parts.length>12?' · Last 12 groups':'')+'</p>'+
  (bars.length?'<div class="mBars">'+bars.map(b=>button('metric','<span>'+esc(b.label)+'</span><i aria-hidden="true"><i style="width:'+((b.value||0)/max*100).toFixed(2)+'%"></i></i><b>'+esc(b.formatted)+'</b>',b.key,'mBar','title="'+esc(b.label)+'"')).join('')+'</div>':'<p class="mMuted">No starts in this selection.</p>')+'</section>';
}
function metricAgents(report,rows,turns,book){
 const groups=new Map();
 function group(role,provider,model,effort){
  const parts=[role||'Unknown role',provider||'Unknown provider',model||'Unknown model',effort||'—'];
  const key=JSON.stringify(parts);
  if(!groups.has(key))groups.set(key,{parts,rows:new Set(),turns:new Set(),routes:[],results:new Set(),issues:0,returns:0});
  return groups.get(key);
 }
 for(const r of rows){
  if(r.inactive)continue;
  const last=r.currentEvents.findLast(e=>e.op==='submit');
  const returned=new Set(r.currentEvents.filter(e=>e.op==='issue').map(e=>e.parents[0]));
  for(const e of r.currentEvents){
   if(!e.agent)continue;
   const {role,provider,model,effort}=e.agent,g=group(role,provider,model,effort);
   g.rows.add(r);if(e===last&&r.verified)g.results.add(r);if(e.op==='issue')g.issues++;
   if(returned.has(e.id))g.returns++;
  }
 }
 for(const turn of turns)for(const route of turn.routes){
  const g=group(turn.role,route.provider,route.model,route.effort);
  g.turns.add(turn);g.routes.push(route);if(turn.work)g.rows.add(book.byWork.get(turn.work));
 }
 const lines=[...groups.values()].sort((a,b)=>b.rows.size-a.rows.size||b.turns.size-a.turns.size);
 const line=(g,i)=>{
  const [role,provider,model,effort]=g.parts,results=[...g.results],key='route-'+JSON.stringify(g.parts);
  const priced=results.filter(r=>metricNumber(r.cost));
  const subtotal=(k,format)=>{
   const known=g.routes.filter(r=>metricNumber(r[k]));
   return known.length?(known.length<g.routes.length?'≥ ':'')+format(metricSum(known,r=>r[k])):'—';
  };
  const value=metricPercent(results.filter(r=>r.firstPass).length,results.length),money=subtotal('cost',v=>metricMoney(v,book.rates));
  const name=role+' · '+model+' · '+effort;
  report.cards.set(key,{key,title:name,value:g.rows.size+' works',note:provider+' · '+g.issues+' review issues filed',
   formula:'Work includes participants. First pass, time and cost per result group verified work by the final submitter. Cost per result includes other measured roles on that work. Token and cost columns use measured model calls for this route, not every participant’s full bill.',rows:[...g.rows],turns:[...g.turns]});
  return '<tr><td>'+button('metric',esc(role)+'<small>'+esc(model)+' · '+esc(effort)+'<br>'+esc(provider)+'</small>',key,'mLink')+'</td><td>'+g.rows.size+'</td><td>'+g.turns.size+'</td><td>'+esc(metricTime(metricMedian(results.map(r=>r.deliveryMs))))+'</td><td>'+esc(subtotal('tokens',metricNum))+'</td><td>'+esc(money)+'</td><td>'+esc(metricMoney(metricSummary(priced).price,book.rates))+'<small>'+priced.length+' priced</small></td><td>'+esc(value)+'<small>'+results.length+' verified</small></td><td>'+g.returns+'</td></tr>';
 };
 if(!lines.length)return '<p>No agent activity in this selection.</p>';
 return '<p class="mMuted">Roles can share work. Delivery and first pass use the final submitter. Spend uses actual calls. Filter by topic and risk before comparing.</p><div class="mScroll" tabindex="0" role="region" aria-label="Agent comparison"><table><thead><tr><th>Role &amp; model</th><th>Work</th><th>Turns</th><th>Delivery</th><th>Tokens</th><th>Spend</th><th>Cost / result</th><th>First pass</th><th>Returns</th></tr></thead><tbody>'+
  lines.slice(0,100).map(line).join('')+'</tbody></table></div>'+(lines.length>100?'<p>Top 100 routes by work count. Narrow your selection.</p>':'');
}
function metricComparison(report,rows,book,choose){
 const candidates=metricGroups(rows.filter(r=>r.release&&r.release!=='mixed'&&!r.inactive),r=>r.release);
 const keys=[...candidates.keys()].sort((a,b)=>book.releases.get(a)-book.releases.get(b));
 const explain='<p class="mMuted">Release at execution: plan plugin / DSH / profile / plugin set. A ? means unknown. Mixed or untagged works are excluded. Compare like tasks, not just versions.</p>';
 if(!keys.length)return explain+'<p>No release recorded for these works. Earlier events are never relabelled.</p>';
 if(!candidates.has(choose.after))choose.after=keys.at(-1);
 if(!candidates.has(choose.before)||choose.after===choose.before)choose.before=keys.filter(k=>k!==choose.after).at(-1)||'';
 const options=keys.map(k=>[k,k+' · n='+candidates.get(k).length]);
 const select=metricSelect('before','Baseline',options.filter(([k])=>k!==choose.after),choose.before)+metricSelect('after','Compare',options,choose.after);
 if(!choose.before){
  const sample=candidates.get(choose.after);
  report.cards.set('oneBuild',{key:'oneBuild',title:'Recorded build',value:sample.length+' work items',note:choose.after,formula:'One known build in this selection. A second build is needed for comparison.',rows:sample,turns:sample.flatMap(r=>r.turns)});
  return explain+button('metric',esc(options[0][1])+' · View work','oneBuild','mLink')+'<p>A second build is needed for comparison.</p>';
 }
 function column(k){
  const sample=candidates.get(k),s=metricSummary(sample),usage=sample.flatMap(r=>r.turns),obs=sample.flatMap(r=>r.observations);
  const count=kind=>obs.filter(o=>o.kind===kind).length||null;
  const arch=usage.filter(t=>t.role==='architect');
  const values=[s.active.length,s.verified.length,s.delivery,s.price,s.perWork,s.verified.length?s.first.length/s.verified.length:null,
   count('intervention'),count('escapedDefect'),metricPeak(arch.map(t=>t.peakTokens)),obs.some(o=>o.kind==='overhead')?metricSum(obs.filter(o=>o.kind==='overhead'),a=>a.ms):null,
   s.known.length?s.alone.length/s.known.length:null,arch.length&&arch.every(t=>metricNumber(t.tokens))?metricSum(arch,t=>t.tokens):null];
  return {sample,usage,values};
 }
 const left=column(choose.before),right=column(choose.after);
 const labels=['Started','Verified','Median delivery','Cost per result','Tokens per result','First pass','Interventions','Escaped defects','Architect peak','Coordination time','Autonomous','Architect tokens'];
 const rowsHtml=labels.map((label,i)=>{
  const a=left.values[i],b=right.values[i];
  const show=n=>!metricNumber(n)?'—':i===2||i===9?metricTime(n):i===3?metricMoney(n,book.rates):(i===5||i===10)?metricPercent(n,1):metricNum(n);
  const cell=(group,id,k)=>{
   const key='version-'+k+'-'+i,value=show(group.values[i]);
   report.cards.set(key,{key,title:label,value,note:k,formula:'Works in this build. Blank fields lack comparable observations. Changing the filters changes both samples.',rows:group.sample,turns:group.usage});
   return button('metric',esc(value),key,'mLink');
  };
  const comparable=!choose.before.includes('?')&&!choose.after.includes('?');
  return '<tr><th>'+label+'</th><td>'+cell(left,'a',choose.before)+'</td><td>'+cell(right,'b',choose.after)+'</td><td>'+(!comparable||!metricNumber(a)||!metricNumber(b)?'—':(b>a?'+':b<a?'−':'')+esc(i===5||i===10?metricNum(Math.abs(b-a)*100)+' pp':show(Math.abs(b-a))))+'</td></tr>';
 }).join('');
 return explain+'<div class="mVersions">'+select+'</div><div class="mScroll" tabindex="0" role="region" aria-label="Version comparison"><table><thead><tr><th>Measure</th><th>Baseline</th><th>Compare</th><th>Change</th></tr></thead><tbody>'+rowsHtml+'</tbody></table></div>';
}

// The active view is local to this mounted project. Its filters never cross a
// session switch or an export. Labels and data from the workspace are text.
const metricChoice={scope:'',days:'all',topic:'',risk:'',group:'Quality',trend:'delivery',before:'',after:''};
let metricCards=new Map(),metricTimer,metricPrices;
function metricTrace(key){
 const c=metricCards.get(key);
 if(!c)return '<p>This selection changed. Open the measure again.</p>';
 const turnEntry = t => {
  const label=(sessionRows.get(t.id)?.title||compactId(t.id))+' · Turn '+t.turn;
  const routes=t.routes.map(r=>r.model+(r.effort?' / '+r.effort:'')).join(', ');
  const tokens=metricNumber(t.tokens)?metricNum(t.tokens)+' tokens':'Tokens unknown';
  const status=metricCount(t[c.field])?' · '+c.title+': '+t[c.field]:'';
  const cost=metricNumber(t.cost)?metricMoney(t.cost,metricPrices):'';
  return entry(label,[t.role,routes,metricTime(t.duration),tokens,cost,t.phase].filter(Boolean).join(' · ')+status,'activity',t.id,icon('sessions'));
 };
 const workEntry=r=>{
  const id=r.head?.id??r.events.find(e=>e.op==='start')?.id;
  const value=c.field?.endsWith('Ms')?metricTime(r[c.field]):r.verified?'Checked':r.conflict?'Conflict':r.stale?'Needs review':r.head?.op;
  const details=[r.work,r.requirement,value];
  if(c.key==='resultTokens')details.push(metricNum(r.tokens)+' tokens');
  if(c.key==='resultCost')details.push(metricMoney(r.cost,metricPrices));
  if(c.key==='autonomy')details.push(r.autonomy===null?'Not assessed':r.autonomy?'No additional prompt':'Assisted');
  if(c.key==='first')details.push(r.firstPass?'First pass':'Returned or resubmitted');
  return '<div class="mTrace">'+entry(r.title,details.filter(Boolean).join(' · '),'goto',id,icon('flow'))+
   '<details><summary>Events · '+r.events.length+'</summary>'+paged('events:'+r.work,r.events,e=>eventRow(get(e.id)),16)+'</details></div>';
 };
 const reqs=c.requirements??[];
 const links=reqs.length?section('Requirements · '+reqs.length,paged('metricReq',reqs,r=>entry(r.title,r.id+' · '+requirementStatus(byId.get(r.id)),'requirement',r.id,icon('req')))):'';
 const works=c.rows.length?section('Work · '+c.rows.length,paged('metricWork',c.rows,workEntry,12)):'';
 const activity=c.turns.length?section('Turns · '+c.turns.length,paged('metricTurn',c.turns,turnEntry,20)):'';
 const facts=c.facts?.length?section('Observations',paged('metricObs',c.facts,a=>entry(a.kind,a.source,'goto',a.event,icon('test')))):'';
 return '<div class="mRead"><strong>'+esc(c.value)+'</strong><span>'+esc(c.note)+'</span></div><p class="mExplain">'+esc(c.formula)+'</p>'+
  (facts+links+works+activity||'<p class="mMuted">No matching records in this selection.</p>');
}
function metricCard(c,compact=false){
 return button('metric','<span>'+esc(c.title)+'</span><strong'+(c.value==='—'?' class="mMuted"':'')+'>'+esc(c.value)+'</strong><small>'+esc(c.note)+'</small>'+icon('right',14),c.key,compact?'mLine':'mKpi');
}
function metricOutcome(report,rows){
 const total=rows.length;
 const labels=['Verified','Awaiting review','In progress','Needs attention','Inactive'];
 const sets=labels.map(()=>[]);
 for(const row of rows){
  const i=row.inactive?4:row.verified?0:row.conflict||row.stale||['blocked','issue','question','pause'].includes(row.head?.op)?3:row.head?.op==='submit'?1:2;
  sets[i].push(row);
 }
 const strip=sets.map((list,i)=>'<i class="mTone'+i+'" style="width:'+(total?list.length/total*100:0).toFixed(3)+'%"></i>').join('');
 const legend=sets.map((list,i)=>{
  const key='status'+i;
  report.cards.set(key,{key,title:labels[i],value:metricNum(list.length),note:'of '+total+' started',rows:list,turns:[],formula:'Latest state per started work. Inactive work is excluded from delivery and success rates.'});
  return button('metric','<i class="mTone'+i+'"></i><span>'+labels[i]+'</span><b>'+list.length+'</b>'+icon('right',14),key,'mLegend');
 }).join('');
 return '<section class="mPanel"><div class="mSectionHead"><h2>Work status</h2><span>'+total+' started</span></div><div class="mStrip" aria-hidden="true">'+strip+'</div>'+legend+'</section>';
}
function metricDetails(report,rows,turns,book,choose){
 const names=['Quality','Autonomy','Timing','Cost','Agents','Harness','Versions','Data'];
 const controls=names.map(name=>button('metricGroup',name,name,'','aria-pressed="'+(choose.group===name)+'"')).join('');
 const listings=[...report.cards.values()].filter(c=>c.group===choose.group&&!['verified','first','delivery','review','resultCost','autonomy'].includes(c.key));
 let intro='';
 if(choose.group==='Versions')intro=metricComparison(report,rows,book,choose);
 if(choose.group==='Agents')intro=metricAgents(report,rows,turns,book);
 if(choose.group==='Data')intro='<p class="mMuted">DSH supplies up to 32 recent turns per session. Unlinked or shared turns stay in the project view, outside individual work totals. '+
  'Unknown does not mean zero. Recorded feedback or defects are observations, not estimates.</p>';
 if(choose.group==='Timing')intro='<details class="mForecast"><summary>Project forecast · all work</summary>'+forecastSummary({})+'</details>';
 if(choose.group==='Cost')intro='<p class="mMuted">Model rates per million tokens from the current plan. Costs here cover visible calls only. Summary shows the full session counters. ≥ marks partial sums.</p>';
 if(choose.group==='Autonomy')intro='<p class="mMuted">A question can be a necessary decision. A short “continue” is a signal, not proof of forced intervention.</p>';
 if(choose.group==='Harness')intro='<p class="mMuted">Tool failures and context load are automatic signals. A successful turn alone does not establish instruction compliance.</p>';
 return '<section class="mLower"><div class="mGroups" role="group" aria-label="Metric category">'+controls+'</div><h2 class="sr">'+choose.group+'</h2>'+intro+
  (listings.length?'<div class="mGrid">'+listings.map(c=>metricCard(c,true)).join('')+'</div>':'')+'</section>';
}
function metricBody(){
 if(graphError||requirementError)return '<h1>Harness metrics</h1><p role="alert">'+esc(graphError||requirementError)+'</p>';
 const now=Date.now(),book=metricLedger(state,plan,live,now),choose=metricChoice;
 const {rows,turns,scope,scopes,groups,risks,start,broad}=metricFilters(book,choose,now);
 const report=metricReport(book,rows,turns,now),s=report.summary;
 metricCards=report.cards;metricPrices=book.rates;
 const options=list=>[...list].sort().map(v=>[v,v]);
 const selectors=metricSelect('scope','Scope',[['','Whole project'],...scopes.map(g=>[g.id,g.title||g.id])],choose.scope)+
  metricSelect('days','Started',[['all','All time'],['7','Last 7 days'],['30','Last 30 days'],['90','Last 90 days']],choose.days)+
  metricSelect('topic','Topic',[['','All topics'],...options(groups)],choose.topic)+
  (risks.size?metricSelect('risk','Risk',[['','All levels'],...options(risks)],choose.risk):'');
 const figures=['verified','first','delivery','review','resultCost','autonomy'].map(k=>metricCard(report.cards.get(k))).join('');
 const window=turns.filter(t=>t.measured).length;
 const flags=[(broad&&!start?window+' of '+book.totalTurns+' measured turns':window+' measured turns'),
  !book.rates?'No rates':null,!live.size?'No session data':null,
  book.unknownSessions&&broad?book.unknownSessions+' sessions missing':null,
  broad&&turns.some(t=>t.shared)?turns.filter(t=>t.shared).length+' shared turns':null].filter(Boolean);
 const header='<div class="mHeader"><div><h1>Harness metrics</h1><p id="metricScopeNote" aria-live="polite">'+rows.length+' work items started'+(scope?' · '+scope.steps.length+' steps in scope':'')+' · '+s.verified.length+' independently checked</p></div><div class="mControls">'+selectors+'</div></div>';
 const status='<div class="mData">'+icon('clock',15)+'<span>'+esc(flags.join(' · '))+'</span>'+button('metricGroup','Data quality '+icon('right',14),'Data','mInfo')+'</div>';
 const empty=!rows.length?'<p class="mEmpty">No work started in this selection. '+(turns.length?'Session activity is still available.':'Change filters or start a recorded work item.')+'</p>':'';
 return '<div class="mPage">'+header+empty+'<div class="mTop">'+figures+'</div>'+status+'<div class="mVisual">'+metricTimeline(report,rows,book,choose)+metricOutcome(report,rows)+'</div>'+metricDetails(report,rows,turns,book,choose)+'</div>';
}
function renderMetrics(reset=false,refresh=false){
 const area=$('insights');if(area.hidden)return;
 const top=area.scrollTop,focused=document.activeElement,within=area.contains(focused);
 const open=area.querySelector('.mForecast')?.open;
 const focusName=focused?.dataset?.act,focusValue=focused?.dataset?.val;
 try{
  const html=metricBody();
  if(refresh)refreshContent(area,html);else area.innerHTML=html;
 }catch{metricCards.clear();area.innerHTML='<h1>Harness metrics</h1><p role="alert">Could not read the metric sources. Check project data.</p>'}
 if(!refresh&&open&&area.querySelector('.mForecast'))area.querySelector('.mForecast').open=true;
 if(within&&!focused.isConnected){
  const target=focused.id?$(focused.id):[...area.querySelectorAll('button')].find(b=>b.dataset.act===focusName&&b.dataset.val===focusValue);
  target?.focus({preventScroll:true});
 }
 area.scrollTop=reset?0:top;
}
function scheduleMetrics(){
 if($('insights').hidden||metricTimer)return;
 metricTimer=setTimeout(()=>{metricTimer=null;if(!drawer.open)renderMetrics(false,true)},320);
}
$('insights').addEventListener('change',e=>{
 const key=e.target.dataset.filter;
 if(!['scope','days','topic','risk','before','after'].includes(key))return;
 metricChoice[key]=e.target.value;renderMetrics(!['before','after'].includes(key));
});
drawer.addEventListener('close',()=>scheduleMetrics());
function openNode(id){select(id,false);panel('open',id)}
let suppress=false;
document.addEventListener('click',e=>{
 if(suppress){suppress=false;return}
 if(e.target===drawer&&e.clientX<drawer.getBoundingClientRect().left){closePanel();return}
 const el=e.target.closest('button[data-act]');if(!el){const c=e.target.closest('[data-node]');if(c)openNode(c.dataset.node);return}
 const {act,val:v}=el.dataset;
 if(act==='open'){openNode(v);return}
 if(act==='follow'){select(v);panel('open',v);return}
 if(act==='back'){const a=historyStack.pop();if(a){if(a.type==='open')select(a.v);panel(a.type,a.v,true)}return}
 if(act==='overview'||act==='requirements'||act==='requirement'){display(act==='overview'?'overview':'requirements',v);return}
 if(act==='leaf'){showLeaf(v,true);return}
 if(act==='tree'){$('split').classList.remove('reading');$('tree').querySelector('[aria-current=true]')?.focus();return}
 if(act==='expand'||act==='collapse'){
  const open=act==='expand';$('tree').querySelectorAll('details').forEach(el=>{el.open=open});return;
 }
 if(act==='moreRows'){
  const prev=el.previousElementSibling;el.insertAdjacentHTML('beforebegin',listPage(v,+el.dataset.offset));el.remove();prev?.nextElementSibling?.focus();return;
 }
 if(act==='metrics'){showPlan(false,true);return}
 if(act==='metric'){panel('metric',v);return}
 if(act==='metricTrend'){metricChoice.trend=v;renderMetrics();return}
 if(act==='metricGroup'){
  metricChoice.group=v;renderMetrics();const tab=document.querySelector('.mGroups [aria-pressed=true]');
  tab?.focus({preventScroll:true});tab?.parentElement.scrollIntoView({block:'start'});return;
 }
 if(act==='workGroup'){$('group-'+v)?.focus();return}
 if(act==='projectSummary'||act==='graph'){showPlan(act==='graph');return}
 if(['help','people','profile','sessions','activity','pending'].includes(act)){panel(act,v);return}
 if(act==='goto'&&library.open)library.close();
 if((!$('home').hidden||!$('insights').hidden)&&['goto','actor','session','highlightSession','branch'].includes(act))showPlan(true);
 closePanel();
 switch(act){
 case 'close':break;
 case 'axis':if(state.axis!==v){state.axis=v;reflow()}break;
 case 'zoom':state.z=+v?Math.max(0,Math.min(2,state.z+Number(v))):1;reflow();break;
 case 'jump':jump(v);break;

 case 'actor':case 'session':{
  const box=el.closest('[data-node]');if(box)state.selected=box.dataset.node;
  if(state.filter?.kind===act&&state.filter.value===v){state.filter=null;highlight()}else filter(act,v);break;}
 case 'highlightSession':filter(state.nodes.some(n=>n.sid===v)?'session':'actor',v);break;
 case 'branch':filter('branch',v);break;
 case 'clear':state.filter=null;highlight();break;
 case 'goto':state.filter=null;select(v);$('node-'+v).querySelector('.hit').focus({preventScroll:true});break;
 case 'cycle':{const rows=matching();const i=rows.findIndex(x=>x.id===state.selected);const j=(i+(v==='prev'?-1:1)+rows.length)%rows.length;select(rows[j].id);$('focusbar').querySelector('[data-val="'+v+'"]').focus({preventScroll:true});break;}
 }
});
let scrollFrame=0;
canvas.addEventListener('scroll',()=>{
 $('labels').scrollTop=canvas.scrollTop;
 if(!scrollFrame)scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;syncScroll()});
},{passive:true});
canvas.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||e.button!==0)return;drag={x:e.clientX,y:e.clientY,scroll:canvas.scrollLeft,top:canvas.scrollTop,id:e.pointerId}});
canvas.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId||e.buttons!==1)return;
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 if(Math.hypot(dx,dy)>5||drag.moving){
  if(!drag.moving){canvas.setPointerCapture(e.pointerId);drag.moving=true;canvas.classList.add('grabbing')}
  canvas.scrollLeft=drag.scroll-dx;canvas.scrollTop=drag.top-dy;
 }});
function endDrag(){if(drag?.moving){suppress=true;setTimeout(()=>suppress=false,0)}drag=null;canvas.classList.remove('grabbing')}
window.addEventListener('pointerup',endDrag);window.addEventListener('pointercancel',endDrag);
canvas.addEventListener('wheel',e=>{
 if(e.ctrlKey||e.shiftKey||Math.abs(e.deltaX)>=Math.abs(e.deltaY))return;
 if(canvas.scrollHeight>canvas.clientHeight+1)return;
 const x=canvas.scrollLeft;if((x>0&&e.deltaY<0)||(x+canvas.clientWidth<canvas.scrollWidth-1&&e.deltaY>0)){
  e.preventDefault();canvas.scrollLeft+=e.deltaY*(e.deltaMode===1?20:1);
 }
},{passive:false});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!e.defaultPrevented&&!drawer.open&&!library.open&&$('home').hidden&&(state?.nodes.length||!$('insights').hidden)){
  showPlan(false);
  ($('home').querySelector('[aria-current=true]')||$('views').firstElementChild).focus({preventScroll:true});
 }
});
function keyboard(e){
 const delta=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;
 if(!delta&&!['Home','End'].includes(e.key))return;
 e.preventDefault();
 if(e.currentTarget===canvas){
  const list=matching(),id=e.target.closest('[data-node]')?.dataset.node||state.selected;
  const i=e.key==='Home'?0:e.key==='End'?list.length-1:list.findIndex(n=>n.id===id)+delta;
  const item=list[Math.max(0,Math.min(list.length-1,i))];
  if(item){select(item.id);$('node-'+item.id).querySelector('.hit').focus({preventScroll:true})}
 }else canvas.scrollTo({left:delta?canvas.scrollLeft+delta*layout.period:e.key==='Home'?0:layout.width,behavior:motion.matches?'instant':'smooth'});
}
canvas.addEventListener('keydown',keyboard);$('mapbox').addEventListener('keydown',keyboard);
function scrub(e){const r=$('mapbox').getBoundingClientRect();canvas.scrollLeft=(e.clientX-r.left)/r.width*layout.width-canvas.clientWidth/2;syncScroll()}
$('mapbox').addEventListener('pointerdown',e=>{$('mapbox').setPointerCapture(e.pointerId);scrub(e)});
$('mapbox').addEventListener('pointermove',e=>{if($('mapbox').hasPointerCapture(e.pointerId))scrub(e)});
// The native horizontal scrollbar shortens the canvas but not the label
// column. Give both the same scroll range, including at fractional zoom.
new ResizeObserver(([entry])=>{
 const {width,height}=entry.contentRect;
 $('labels').style.height=height+'px';
 document.querySelector('.timeline').style.setProperty('--view',width+'px');
 syncScroll();
}).observe(canvas);
drawer.addEventListener('cancel',()=>{activePanel=null;historyStack=[]});
// The parent can publish from iframe.onload while Web Crypto is still working.
let initialActivity=snapshot.runtime;
// The iframe has an opaque origin: accept only the parent and this session.
// Never insert CSS text, remote stylesheets, or a theme from the plan itself.
if(snapshot.activeSession&&window.parent!==window)window.addEventListener('message',e=>{
 if(e.source!==window.parent||e.data?.session!==snapshot.activeSession)return;
 if(e.data.kind==='workspace-plan:snapshot'){receive(e.data.data);return}
 if(e.data.kind==='workspace-plan:show'){
  if(!state)return;
  const view=e.data.view;
  if(view==='requirements'||view==='overview')display(view);
  else if(view==='projectSummary'||view==='graph'||view==='metrics')showPlan(view==='graph',view==='metrics');
  return;
 }
 if(e.data.kind==='workspace-plan:theme'){
  const root=document.documentElement,{dark,colors,font,mono,size,code}=e.data;
  root.dataset.scheme=dark?'dark':'light';root.style.colorScheme=root.dataset.scheme;
  for(const name of ['bg','paper','ink','sub','stroke','rail','hover','accent','primary','texton','red','green','amber','violet']){
   const value=colors?.[name];
   if(value&&CSS.supports('color',value))root.style.setProperty('--'+name,value);
   else root.style.removeProperty('--'+name);
  }
  for(const [name,value] of [['font',font],['mono',mono]]){
   if(value&&CSS.supports('font-family',value))root.style.setProperty('--'+name,value);
  }
  if(Number.isFinite(size))root.style.setProperty('--content-size',Math.min(22,Math.max(10,size))+'px');
  if(Number.isFinite(code))root.style.setProperty('--code-size',Math.min(16,Math.max(10,code))+'px');
 }else if(e.data.kind==='workspace-plan:activity'){
  receiveActivity(e.data.data);
 }
});
if(snapshot.activeSession&&window.parent!==window)document.querySelector('body>header').hidden=true;
// Only messages from the embedding DSH page for this session reach this code.
// Keep the same iframe, never accept a resource URL or a host command here.
async function readModel(prior){

try{if(snapshot.planError)throw Error(snapshot.planError);loadRequirements()}catch(e){byId.clear();requirementError=e.message}
try{
 if(requirementError)throw Error(requirementError);
 const rows=snapshot.journal?.events;
 if(Array.isArray(rows)&&rows.length<=25000&&rows.some(r=>r?.conditions!==undefined)){
  if(!state)document.body.inert=true;
  await verifyConditions(rows);
  if(!state)document.body.inert=false;
 }
 state=loadGraph();
}catch(e){document.body.inert=false;graphError=e.message;state={nodes:[],sessions:[]}}
if(prior&&graphError)throw Error(graphError);
setLabel($('project'),String(plan.title||'Project'));
// Short aliases are display-only; reserve the same labels when plan rows reorder.
[...new Set([...state.sessions.map(s=>s[0]),...Object.keys(people)])].sort().forEach(compactId);
if(!state.nodes.length){
 $('empty').innerHTML='<h2>'+(graphError?'Could not open the plan':'No events yet')+'</h2><p>'+esc(graphError||'The plan lives in state/workspace/plan.json. You can still open Requirements and Overview.')+'</p>';
}else{
 if(matchMedia('(max-width:820px)').matches)state.z=0;
 document.querySelector('[data-val=plan]').disabled=!state.nodes.some(n=>n.future);
 document.querySelector('[data-val=now]').disabled=!state.nodes.some(n=>!n.future);
}
const pending=$('pending'),count=state.pending?.length??0;
if(pending.hidden!==!count)pending.hidden=!count;
if(count)setLabel(pending,(hasWithdrawn()?'Work':'Open work')+' · '+count);
}
let queuedSnapshot,busy=true;
function receive(data){
 if(!data||data.activeSession!==snapshot.activeSession||!Number.isFinite(data.readAt)||data.readAt<snapshot.readAt)return;
 queuedSnapshot=data;
 if(!busy)void drain();
}
async function drain(){
 busy=true;
 try{
  while(queuedSnapshot){
   const data=queuedSnapshot;queuedSnapshot=null;
   if(data.readAt===snapshot.readAt)continue;
   const before={snapshot,plan,people,byId,state,dateFormat,graphError,requirementError};
   snapshot=data;plan=data.plan??{requirements:[]};people=Object.create(null);byId=new Map();
   graphError='';requirementError='';
   try{await readModel(before)}catch{
    ({snapshot,plan,people,byId,state,dateFormat,graphError,requirementError}=before);
    if(!$('liveError')){const note=document.createElement('p');note.id='liveError';note.setAttribute('role','alert');
     note.textContent='Update failed. Showing the previous snapshot.';document.body.prepend(note)}
    continue;
   }
   $('liveError')?.remove();
   restorePlace(before);
  }
 }finally{busy=false}
}
function restorePlace(before){
 const old=before.state,home=$('home'),graph=home.hidden&&$('insights').hidden,top=home.scrollTop;
 const focused=document.activeElement,focusId=focused?.id,values=focused?.dataset;
 const selected=old.selected,near=layout?.pos[selected];
 const left=canvas.scrollLeft,vertical=canvas.scrollTop;

 const panelScroll=drawer.scrollTop,popup=activePanel;
 const activeTree=!!$('tree'),reading=$('split')?.classList.contains('reading');
 const treeTop=$('tree')?.scrollTop,leafTop=$('leaf')?.scrollTop;
 const selection=focusId==='query'?[focused.selectionStart,focused.selectionEnd]:null;
 state.z=old.z??state.z;state.axis=old.axis??state.axis;
 if(get(selected))state.selected=selected;
 const previous=old.filter;
 if(previous){
  const {kind,value}=previous;
  if(kind==='branch'?get(value):kind==='actor'?people[value]:state.sessions.some(s=>s[0]===value)){
   state.filter={kind,value};if(!matching().length)state.filter=null;
  }
 }
 layout=null;
 lists.clear();
 installActivity({records:[...live.values()]},true);
 if(!$('insights').hidden)renderMetrics(false,true);
 home.scrollTop=top;
 if(graph){
  const has=!!state.nodes.length;
  $('shell').hidden=$('jumps').hidden=$('scaleGroup').hidden=$('graphFooter').hidden=!has;
  $('empty').hidden=has;
  if(has){
   draw();const here=layout.pos[selected];
   if(near&&here){canvas.scrollTo({left:left+here.cx-near.cx,top:vertical+here.cy-near.cy,behavior:'instant'});syncScroll()}
   else center(state.selected);
  }
 }
 if(library.open){
  if(activeTree){
   const selectedRequirement=activeRequirement;
   requirementView();
   if(reading&&byId.has(selectedRequirement)&&activeRequirement!==selectedRequirement)showLeaf(selectedRequirement,false);
   $('split')?.classList.toggle('reading',!!reading);
   if($('tree'))$('tree').scrollTop=treeTop;if($('leaf'))$('leaf').scrollTop=leafTop;
  }else if(before.snapshot.overview!==snapshot.overview)display('overview');
 }else if(drawer.open&&popup){
  const {type,v}=popup;
  if((type==='open'&&!get(v))||(type==='profile'&&!people[v])||(type==='activity'&&!sessionRows.has(v)))closePanel();
  else{panel(type,v,true,true);drawer.scrollTop=panelScroll}
 }
 const target=(focusId&&$(focusId))||(values?.act&&[...document.querySelectorAll('button[data-act]')].find(el=>el.dataset.act===values.act&&el.dataset.val===values.val));
 if(target&&!focused.isConnected){target.focus({preventScroll:true});if(selection)target.setSelectionRange(...selection)}
}
await readModel(null);
installActivity(initialActivity);
initialActivity=null;
showPlan(!snapshot.plan&&!state.nodes.length);
busy=false;if(queuedSnapshot)void drain();
if(location.hash==='#requirements'||location.hash==='#overview')display(location.hash.slice(1));
window.addEventListener('hashchange',()=>{if(location.hash==='#requirements'||location.hash==='#overview')display(location.hash.slice(1));else if(library.open)library.close()});
}

// DSH's list confines and resolves directories; byte reads alone permit absolute paths.
async function readWorkspace(files,sessionId,signal,versions){
 const listing=await files.list(sessionId,ROOT,signal);
 if(!listing.ok){
  if(listing.error?.code==='workspace-file/not-found')return {plan:null,overview:null};
  throw Error('Workspace unavailable. Check your session and access to '+ROOT+'.');
 }
 if(listing.value.path!==ROOT)throw Error('The workspace directory must not redirect to another location.');
 async function read(name){
  const path=ROOT+'/'+name,max=name==='events.json'?64*1024*1024:name==='plan.json'?PLAN_LIMIT:OVERVIEW_LIMIT;
  const decoder=new TextDecoder('utf-8',{fatal:true});let text='',offset=0,stamp;
  for(;;){
   const length=Math.min(1024*1024,max-offset+1);
   const result=await files.readBytes(sessionId,path,{range:{offset,length}},signal);
   if(!result.ok){if(!offset&&result.error?.code==='workspace-file/not-found')return null;throw Error('Could not read '+path+'.')}
   const {data,eof,bytes,version,offset:actual}=result.value;
   if(bytes>max||offset+data.byteLength>max)throw Error('File '+path+' exceeds '+(max===OVERVIEW_LIMIT?'512 KiB':max===PLAN_LIMIT?'128 MiB':'64 MiB')+'.');
   if(!offset)stamp=version;
   if((actual!==undefined&&actual!==offset)||data.byteLength>length||
       (offset&&(!stamp||stamp!==version))||(!eof&&(!data.byteLength||!stamp))||
       (eof&&bytes!==undefined&&bytes!==offset+data.byteLength))throw Error('File changed while loading '+path+'. Refresh to retry.');
   try{text+=decoder.decode(data,{stream:!eof})}catch{throw Error('Could not read '+path+': expected UTF-8 text.')}
   if(eof){
    if(versions)versions[name]=stamp||null;
    return text;
   }
   offset+=data.byteLength;
  }
 }
 const [plan,overview,journal]=await Promise.allSettled([read('plan.json').then(t=>{
  if(t===null)return null;
  let value;try{value=JSON.parse(t)}catch{throw Error('Check the syntax of plan.json.')}
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Expected an object in plan.json.');
  return value;
 }),read('overview.html'),read('events.json').then(t=>{
  if(t===null)return null;
  let value;try{value=JSON.parse(t)}catch{throw Error('Check the syntax of events.json.')}
  if(value?.version!==1||!Array.isArray(value.events))throw Error('Invalid events.json format.');
  return value;
 })]);
 return {plan:plan.value??null,overview:overview.value??null,journal:journal.value??null,eventError:journal.reason?.message,planError:plan.reason?.message,overviewError:overview.reason?.message};
}
// Watching metadata does not grant read authority. Every actual read still
// resolves the same session and confines the workspace directory in readWorkspace.
function watchWorkspace(remote,sessionId,publish,notify){
 const controller=new AbortController(),{signal}=controller,files=remote.workspaceFiles;
 const paths=['plan.json','events.json','overview.html'].map(name=>ROOT+'/'+name);
 const streams=[];
 let timer,writing=false,queued=false,again=false,monitor=true,first=true,lastVersion,lastRead=-Infinity;
 function queue(){
  if(signal.aborted)return;
  queued=true;
  if(!writing&&!timer){
   const delay=Math.max(160,lastRead+1000-performance.now());
   timer=setTimeout(()=>{timer=undefined;void refresh()},delay);
  }
 }
 async function refresh(){
  if(writing||signal.aborted)return;
  queued=false;writing=true;lastRead=performance.now();
  try{
   const versions={};
   const data=await readWorkspace(files,sessionId,signal,versions);
   if(signal.aborted)return;
   if(!first&&(data.planError||data.eventError||data.overviewError||!data.plan)){
    notify('Update failed. Showing the previous snapshot.');
    if(!again){again=true;queue()}
    return;
   }
   again=false;
   // A ready frame may repeat the initial snapshot. Only deduplicate when
   // all present files have an authoritative revision and parsed cleanly.
   const key=Object.values(versions).every(Boolean)&&!data.planError&&!data.eventError&&!data.overviewError?
    JSON.stringify(Object.entries(versions).sort()):null;
   if(!key||first||key!==lastVersion){
    publish({...data,activeSession:sessionId,readAt:Date.now()},first);
    lastVersion=key;first=false;
   }
   notify(monitor?'':'Live updates unavailable. Use Refresh.');
  }catch{
   if(signal.aborted)return;
   notify(first?'Could not load the project. Use Refresh.':'Update failed. Showing the previous snapshot.');
   if(!again){again=true;queue()}
  }finally{
   writing=false;
   if(queued)queue();
  }
 }
 async function follow(path){
  try{
   const stream=remote.$stream({name:'Workspace plan: '+path,
    open:s=>files.changes(sessionId,path,s),ended:()=>new Error('Workspace file watch ended')});
   streams.push(stream);
   for await(const item of stream){
    if(signal.aborted)return;
    if(item.value.kind==='ready')item.accept();
    // Initial-ready and reconnect both close the read / subscription race.
    queue();
   }
  }catch{ /* a disconnected stream must never mark the displayed snapshot fresh */ }
  if(signal.aborted)return;
  monitor=false;notify('Live updates unavailable. Use Refresh.');
 }
 if(typeof remote.$stream==='function'&&typeof files.changes==='function')for(const path of paths)void follow(path);
 else monitor=false;
 void refresh();
 return ()=>{
  controller.abort();clearTimeout(timer);
  for(const s of streams)s.dispose();
 };
}
// Join only the selected workspace's registered sessions. Neither a matching
// title nor a matching cwd is evidence of membership. Children belong through
// DSH's parentId (not fork ancestry) and keep their original session ID.
function workspaceSessions(selected,workspaces,byId){
 if(!selected||!Array.isArray(workspaces)||!byId)return null;
 const membership=new Map();
 for(const w of workspaces){
  if(!Array.isArray(w?.sessionIds))continue;
  for(const id of w.sessionIds){
   if(membership.has(id)&&membership.get(id)!==w)membership.set(id,null);
   else membership.set(id,w);
  }
 }
 let root=selected;
 const path=new Set();
 while(!membership.has(root)&&byId[root]?.origin==='subagent'){
  if(path.has(root))return null;
  path.add(root);root=byId[root].parentId;
 }
 const workspace=membership.get(root);
 if(!workspace)return null;
 const ids=new Set(workspace.sessionIds),children=new Map();
 for(const s of Object.values(byId)){
  if(!s?.parentId||s.origin!=='subagent'||!s.id)continue;
  if(membership.has(s.id)&&membership.get(s.id)!==workspace)continue;
  if(!children.has(s.parentId))children.set(s.parentId,[]);
  children.get(s.parentId).push(s.id);
 }
 // Set iteration includes descendants added during the loop, once each.
 for(const id of ids)for(const child of children.get(id)??[])ids.add(child);
 const records=[];
 for(const id of ids){
  if(membership.has(id)&&membership.get(id)!==workspace)continue;
  const s=byId[id],a=s?.projectionValues?.workspacePlanActivity;
  const parentId=s?.origin==='subagent'&&ids.has(s.parentId)?s.parentId:undefined;
  records.push({id,parentId,child:s?.origin==='subagent',running:s?.running===true,
   title:s?.title,activity:a});
 }
 return {selected,records};
}
if(typeof window==='undefined'){
 module.exports={renderWorkspace,readWorkspace,workspaceSessions,watchWorkspace};
 return;
}
window.__ModuleLoader__.load({
 id:PLUGIN,
 factory(require){
  const React=require('react'),h=React.createElement,key='workspace-plan';
// Included once by workspace-plan, never registered as a separate DSH client.
// This editor lives in the trusted React host. No command handler in the viewer.
const { useCallback, useEffect, useRef, useState } = React
const FILE = '.dsh/rules.md'
const MAX_BYTES = 32 * 1024

    const CSS = `
.pr-modal{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);border:1px solid var(--dsw-alias-border-l2);border-radius:14px;padding:0;width:min(840px,96vw);height:min(740px,92dvh);max-width:100vw;max-height:100dvh;font:14px/1.5 var(--dsw-font-family);box-shadow:0 12px 48px #0002}
.pr-modal::backdrop{background:rgb(0 0 0 / 30%)}
.pr-root{height:100%;display:flex;flex-direction:column}
.pr-root *{box-sizing:border-box}
.pr-top{display:flex;align-items:center;gap:9px;padding:9px 14px;border-bottom:1px solid var(--dsw-alias-border-l1);flex:none;min-height:46px;flex-wrap:wrap}
.pr-title{font-size:15px;font-weight:700;margin:0;letter-spacing:-.01em}
.pr-file{font-family:var(--ds-font-family-code,monospace);font-size:12px;color:var(--dsw-alias-label-secondary);border:1px solid var(--dsw-alias-border-l1);border-radius:999px;padding:1px 8px}
.pr-spacer{flex:1}
.pr-btn{display:inline-flex;align-items:center;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);border-radius:7px;padding:5px 9px;font:inherit;font-size:12px;min-height:32px;font-weight:500;cursor:pointer;white-space:nowrap}
.pr-btn:hover{background:var(--dsw-alias-bg-layer-2)}
.pr-btn.primary{background:var(--dsw-alias-button-primary-fill,var(--dsw-alias-brand-primary));border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base)}
.pr-btn:disabled{opacity:.55;cursor:not-allowed}
.pr-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.pr-body{flex:1;min-height:0;padding:12px 14px;display:flex;flex-direction:column;gap:8px}
.pr-area{flex:1;min-height:0;width:100%;resize:none;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);padding:12px 14px;font:var(--dsh-content-font-size,14px)/1.6 var(--ds-font-family-code,monospace);tab-size:2}
.pr-area:focus{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:0;border-color:transparent}
.pr-hint{font-size:12px;color:var(--dsw-alias-label-secondary);display:flex;gap:10px;flex-wrap:wrap;min-height:15px}
.pr-error{color:var(--dsw-alias-state-error-primary);font-weight:600;overflow-wrap:anywhere}
.pr-note{color:var(--dsw-alias-label-secondary)}
.pr-actions{display:flex;gap:8px;align-items:center;justify-content:flex-end}
@media(max-width:600px){.pr-modal{width:100%;height:100dvh;border-radius:0}.pr-top{padding:10px}.pr-actions{width:100%}.pr-body{padding:10px}}
`

function isLiveSession(sessionsById, id) {
  return typeof id === 'string' && id !== '' && (sessionsById?.[id]?.retainedBy?.mainView ?? 0) > 0
}
/**
 * Read the rules file BYTE-EXACTLY through the command's `raw` op.
 *
 * WHY NOT `workspaceFiles.read`. That API is line-based: it splits on "\n" and joins
 * with "\n", so the final newline of a newline-terminated file belongs to no line and
 * never arrives. A panel that loaded 103 bytes of a 104-byte file and saved its draft
 * wrote 103 bytes back - a silent one-byte change on every untouched save. `raw` returns
 * the host's bytes in base64; the byte count is the host's count.
 *
 * @returns `{ text, bytes }` (empty when absent) or `{ error }`.
 */
async function readRulesRaw(remote, sessionId) {
  const result = await runOp(remote, sessionId, { op: 'raw' })
  if (!result.ok) return { error: result.error }
  let payload
  try { payload = JSON.parse(result.text) } catch { return { error: 'the raw read returned no bytes' } }
  if (payload === null || typeof payload !== 'object' || typeof payload.base64 !== 'string') return { error: 'the raw read returned no bytes' }
  try {
    const bytes = Uint8Array.from(atob(payload.base64), (character) => character.charCodeAt(0))
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), bytes: Number.isSafeInteger(payload.bytes) ? payload.bytes : bytes.length }
  } catch (error) {
    return { error: `the rules file is not valid UTF-8: ${error instanceof Error ? error.message : String(error)}` }
  }
}
async function runOp(remote, sessionId, op) {
  if (remote?.commands === undefined || typeof remote.commands.execute !== 'function') return { ok: false, error: 'The project-rules command is unavailable in this view.' }
  const result = await remote.commands.execute(sessionId, `/project-rules ${JSON.stringify(op)}`, [])
  if (result === null || result === undefined || !result.ok) return { ok: false, error: result?.error?.message ?? result?.error?.code ?? 'command failed' }
  const outcome = result.value?.result
  if (outcome?.kind === 'error') return { ok: false, error: outcome.text ?? 'command failed' }
  if (outcome?.kind !== 'success') return { ok: false, error: 'The project-rules command returned an unexpected result.' }
  return { ok: true, text: outcome.text ?? '' }
}

function byteLength(text) {
  return new TextEncoder().encode(text).length
}
function RulesPage({ remote, sessionId, useSessions, onClose }) {
  const sessions = useSessions?.(snapshot => snapshot.byId) ?? {}
  const hasSession = Boolean(sessionId)
  const canEdit = isLiveSession(sessions, sessionId)
  const dialog = useRef(null)
  const [draft, setDraft] = useState('')
  // The size the HOST reported for the loaded file; `draft` differs from it only when the
  // human typed, so a one-byte difference is visible instead of silent.
  const [loadedBytes, setLoadedBytes] = useState(null)
  const [loaded, setLoaded] = useState(null)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(false)
  const controller = useRef(null)

  const dirty = loaded !== null && draft !== loaded
  const bytes = byteLength(draft)
  const fileBytes = Number.isSafeInteger(loadedBytes) ? loadedBytes : null
  const overLimit = bytes > MAX_BYTES

  const reload = useCallback(async () => {
    if (!hasSession) return
    controller.current?.abort()
    const next = new AbortController()
    controller.current = next
    setLoading(true)
    try {
      const result = await readRulesRaw(remote, sessionId)
      if (next.signal.aborted) return
      if (result.error) { setError(result.error); setLoaded(null); return }
      setError('')
      setDraft(result.text)
      setLoaded(result.text)
      // The counter is the HOST's byte count, not a re-encoding of the textarea.
      const size = Number.isSafeInteger(result.bytes) ? result.bytes : byteLength(result.text)
      setStatus(size?'Saved changes apply from the next turn.':'No rules yet. Saved changes apply from the next turn.')
      setLoadedBytes(size)
    } catch (failure) {
      if (!next.signal.aborted) setError(failure?.message ?? 'read failed')
    } finally {
      if (!next.signal.aborted) setLoading(false)
    }
  }, [remote, sessionId, hasSession])
  useEffect(() => {
    const node = dialog.current
    node.showModal()
    return () => node.close()
  }, [])
  useEffect(() => {
    reload()
    return () => controller.current?.abort()
  }, [reload])
  const close = () => {
    if (!saving && (!dirty || window.confirm('Discard unsaved rule changes?'))) onClose()
  }
  const save = useCallback(async () => {
    if (!hasSession || !canEdit || overLimit || saving || loading || !dirty) return
    setSaving(true)
    try {
      const result = await runOp(remote, sessionId, { op: 'save', text: draft })
      if (!result.ok) { setError(result.error); return }
      let payload = null
      try { payload = JSON.parse(result.text) } catch { /* the re-read is the truth */ }
      setLoaded(draft)
      setError('')
      if (payload !== null && Number.isSafeInteger(payload.bytes)) {
        setStatus(`Saved ${payload.bytes} bytes exactly as typed. The next turn picks them up.`)
        setLoadedBytes(payload.bytes)
      }
      else setStatus('Saved. The next turn picks up the new rules.')
    } catch (failure) {
      setError(failure?.message ?? 'save failed')
    } finally {
      setSaving(false)
    }
  }, [remote, sessionId, hasSession, canEdit, draft, overLimit, saving, loading, dirty])
  const hint = !canEdit ? 'Read-only. Open a live chat to edit rules.' : overLimit ? 'File exceeds 32 KiB.'
    : dirty ? 'Unsaved changes. Saved rules apply from the next turn.' : status
  return h('dialog', { className:'pr-modal', ref:dialog, 'aria-labelledby':'pr-title', onCancel:e=>{e.preventDefault();close()} },
    h('div', { className:'pr-root' }, h('style', null, CSS),
      h('div', { className:'pr-top' },
        h('h2', { className:'pr-title', id:'pr-title' }, 'Project rules'), h('span', { className:'pr-file' }, FILE),
        h('span', {className:'pr-spacer'}),
        h('div', {className:'pr-actions'},
          h('button', { type:'button', className:'pr-btn', onClick:reload, disabled:loading || saving || dirty }, loading ? 'Loading…' : 'Reload'),
          h('button', { type:'button', className:'pr-btn primary', onClick:save, disabled:!dirty || saving || loading || !canEdit || overLimit }, saving ? 'Saving…' : 'Save'),
          h('button', { type:'button', className:'pr-btn', onClick:close, disabled:saving, 'aria-label':'Close rules' }, 'Close'))),
      h('div', { className:'pr-body' },
        h('textarea', { className:'pr-area', value:draft, onChange:e=>setDraft(e.target.value), spellCheck:false,
          readOnly:!canEdit || loaded===null || loading || saving, 'aria-label':'Workspace rules', 'aria-describedby':'pr-hint',
          placeholder:'Rules for every agent and subagent. Saved changes apply from the next turn.' }),
        h('div', { className:'pr-hint', id:'pr-hint', role:'status' },
          h('span',{className:error || overLimit?'pr-error':'pr-note'}, error || hint), h('span',{className:'pr-spacer'}),
          h('span', null, (fileBytes!==null && fileBytes!==bytes ? 'File: '+fileBytes+' bytes · ' : '') + bytes + ' / ' + MAX_BYTES + ' bytes')))))
}
  function Trigger({sessionId,layout,open}){
   return h('button',{type:'button',disabled:!sessionId,onClick:()=>{open(sessionId);layout.selectPanel(key)},title:'Project plan',
    style:{display:'inline-flex',alignItems:'center',gap:5,color:'var(--dsw-alias-label-primary, inherit)',fontFamily:'var(--dsw-font-family,inherit)',fontSize:13,fontWeight:500,background:'transparent',border:'1px solid var(--dsw-alias-border-l2, currentColor)',borderRadius:8,padding:'4px 9px',cursor:'pointer'}},
    h('svg',{width:14,height:14,viewBox:'0 0 16 16',fill:'none',stroke:'currentColor',strokeWidth:1.4,strokeLinecap:'round','aria-hidden':true},h('path',{d:'M2 3h7M5 8h9M2 13h8M3 2v2m8 3v2M6 12v2'})),'Plan');
  }
  function sendTheme(frame,session){
   const source=document.body,style=getComputedStyle(source);
   const read=name=>style.getPropertyValue(name).trim();
   const aliases={bg:'bg-base',paper:'bg-layer-1',ink:'label-primary',sub:'label-secondary',stroke:'border-l2',rail:'border-l4',
    hover:'interactive-bg-hover-solid',accent:'state-business-primary',primary:'button-primary-fill',texton:'label-primary-inverted',
    red:'state-error-primary',green:'state-success-primary',amber:'state-warn-label',violet:'state-done-primary'};
   const colors=Object.fromEntries(Object.entries(aliases).map(([key,name])=>[key,read('--dsw-alias-'+name)]));
   const scheme=getComputedStyle(document.documentElement).colorScheme;
   const dark=source.hasAttribute('data-ds-dark-theme')||scheme==='dark'||(!colors.bg&&matchMedia('(prefers-color-scheme: dark)').matches);
   frame.current?.contentWindow?.postMessage({kind:'workspace-plan:theme',session,dark,colors,
    font:read('--dsw-font-family')||style.fontFamily,mono:read('--ds-font-family-code'),
    size:parseFloat(read('--dsh-content-font-size')),code:parseFloat(read('--dsh-code-font-size'))},'*');
  }
  function Page({remote,layout,store,useWorkspaces,useSessions}){
   const id=React.useSyncExternalStore(store.subscribe,store.getSnapshot,store.getSnapshot);
   const [rev,refresh]=React.useReducer(x=>x+1,0);
   const [result,set]=React.useState(null);
   const [editing,setEditing]=React.useState(null);
   const workspaces=useWorkspaces?.(s=>s.items),sessions=useSessions?.(s=>s.byId);
   const frame=React.useRef(null);
   // Send the newest metadata once per burst, not once per streaming delta.
   const feed=React.useRef(null);
   const publish=()=>{
    const child=frame.current?.contentWindow,slot=feed.current;
    if(!child||!slot||slot.id!==id||slot.rev!==rev)return;
    const data=workspaceSessions(id,slot.workspaces,slot.sessions),json=JSON.stringify(data);
    if(json===slot.sent)return;
    slot.sent=json;
    child.postMessage({kind:'workspace-plan:activity',session:id,data},'*');
   };
   React.useLayoutEffect(()=>{
    const slot=feed.current={id,rev};
    return ()=>{clearTimeout(slot.timer);feed.current=null};
   },[id,rev]);
   React.useLayoutEffect(()=>{
    const slot=feed.current;Object.assign(slot,{workspaces,sessions});
    if(id&&slot.sent!==undefined&&!slot.timer)slot.timer=setTimeout(()=>{slot.timer=null;publish()},1000);
   },[id,rev,workspaces,sessions]);
   const [notice,report]=React.useState(null),latest=React.useRef(null);
   const updateFrame=()=>{
    const child=frame.current?.contentWindow,record=latest.current;
    if(child&&record?.id===id&&record.rev===rev){
     child.postMessage({kind:'workspace-plan:snapshot',session:id,data:record.data},'*');
    }
   };
   React.useEffect(()=>{
    latest.current=null;report(null);
    if(!id)return;
    return watchWorkspace(remote,id,(data,first)=>{
     const title=String(data.plan?.title||'Project');
     if(first)set({id,rev,title,html:renderWorkspace(data)});
     else{
      latest.current={id,rev,data};
      set(prev=>prev?.id===id&&prev.rev===rev&&prev.title!==title?{...prev,title}:prev);
      updateFrame();
     }
    },message=>report(message?{id,rev,message}:null));
   // Cordis creates a new proxy on each namespace access. Its identity must
   // never drive this effect: set(result) would restart it and reload srcDoc.
   },[id,rev]);
   const current=result?.id===id&&result.rev===rev?result:null;
   React.useEffect(()=>{
    if(!current?.html)return;
    const update=()=>sendTheme(frame,id),observer=new MutationObserver(update);
    for(const root of [document.documentElement,document.body])observer.observe(root,{attributes:true});
    const scheme=matchMedia('(prefers-color-scheme: dark)');scheme.addEventListener('change',update);update();
    return ()=>{observer.disconnect();scheme.removeEventListener('change',update)};
   },[current,id]);
   const text=!id?'Open the plan from a project chat.':notice?.id===id?'':'Loading plan…';
   // Only the trusted header can open the editor. Host commands and drafts
   // are never routed through the snapshot, its HTML overview, or postMessage.
   const show=view=>frame.current?.contentWindow?.postMessage({kind:'workspace-plan:show',session:id,view},'*');
   const action=(title,call,path,disabled=false,cls='')=>h('button',{type:'button',title,'aria-label':title,onClick:call,disabled,className:cls},
    h('svg',{width:16,height:16,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.75,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},h('path',{d:path})),h('span',null,title));
   const pending=!current?.html;
   return h('section',{className:'wp-page'},
    h('style',null,headerStyles),
    h('nav',{className:'wp-header','aria-label':'Project'},
     action('Back to chat',()=>layout.selectPanel(null),'M20 12H4m7-7-7 7 7 7',false,'wp-back'),
     h('strong',{title:current?.title},current?.title||'Plan'),
     action('Requirements',()=>show('requirements'),'M5 3h14v18H5zM9 3v18m3-12h4m-4 4h4',pending),
     action('Overview',()=>show('overview'),'M3 4h18v16H3zM3 10h18M10 10v10',pending),
     action('Rules',()=>setEditing(id),'M6 3h9l4 4v14H6zM9 10h6m-6 4h4',!id),
     action('Refresh',refresh,'M20 5v6h-6M4 19v-6h6M5 9a7.5 7.5 0 0 1 14-1l1 3M4 13l1 3a7.5 7.5 0 0 0 14-1',!id,'wp-refresh')),
    notice?.id===id&&notice.rev===rev?h('p',{role:'alert',style:{padding:'6px 12px'}},notice.message):null,
    current?.html?h('iframe',{key:id+':'+rev,title:'Project plan',ref:frame,onLoad:()=>{sendTheme(frame,id);publish();updateFrame()},srcDoc:current.html,sandbox:'allow-scripts',referrerPolicy:'no-referrer',style:{width:'100%',border:0,flex:1,minHeight:0}}):h('p',{role:'status',style:{padding:16}},text),
    editing&&editing===id?h(RulesPage,{key:id,sessionId:id,remote,useSessions,onClose:()=>setEditing(null)}):null);
  }
  const headerStyles=`
.wp-page{display:flex;flex-direction:column;height:100%;min-height:0;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:13px/1.4 var(--dsw-font-family);container-type:inline-size}
.wp-header{display:flex;align-items:center;gap:3px;padding:6px 12px;border-bottom:1px solid var(--dsw-alias-border-l2)}
.wp-header strong{font-size:14px;margin:0 auto 0 7px;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600}
.wp-header button{display:inline-flex;align-items:center;justify-content:center;gap:6px;border:0;border-radius:8px;cursor:pointer;font:inherit;background:transparent;color:var(--dsw-alias-label-secondary);padding:6px 9px;white-space:nowrap;min-height:32px}
.wp-header button:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}.wp-header button:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary)}
.wp-header button:disabled{opacity:.5;cursor:default}.wp-header .wp-refresh span{display:none}.wp-header .wp-back{border-radius:8px;color:var(--dsw-alias-label-primary)}
@container (max-width:760px){.wp-header .wp-back span,.wp-header button:not(.wp-back,.wp-refresh) svg{display:none}.wp-header{padding:5px 6px}.wp-header button{padding:5px 6px}}
@container (max-width:530px){.wp-header{justify-content:space-between;font-size:12px;gap:0;padding:4px}.wp-header strong{display:none}.wp-header button{padding:5px 4px;min-width:28px}}
@container (max-width:350px){.wp-header{font-size:11px}.wp-header button{padding:5px 2px}}
`;
  return {inject:['slots','remote','remote.commands','remote.workspaceFiles','layout'],apply(ctx){
   let current=null;const listeners=new Set();
   const store={subscribe:fn=>{listeners.add(fn);return ()=>listeners.delete(fn)},getSnapshot:()=>current};
   const open=id=>{current=id;for(const listener of listeners)listener()};
   ctx.slots.inject('main',()=>ctx.slots.register({name:'main',key,inject:()=>({remote:ctx.remote,store,layout:ctx.layout})},Page));
   ctx.slots.inject('conversation.session.header.actions',()=>ctx.slots.register({name:'conversation.session.header.actions',id:key,order:35,inject:sessionId=>({sessionId,layout:ctx.layout,open})},Trigger));
  }};
 }
});
})();

