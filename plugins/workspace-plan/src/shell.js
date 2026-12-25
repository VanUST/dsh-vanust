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
.totals{display:flex;margin:14px 0;gap:32px}.totals dt{color:var(--sub);font-size:13px}.totals dd{margin:0;color:var(--ink);font-size:22px;font-weight:600;line-height:1.35;font-variant-numeric:tabular-nums}
#body .transfer .mono{font-size:var(--code-size)}.summaryText p:empty{display:none}
@media (prefers-reduced-motion:no-preference){#column{transition:left .2s var(--ease)}#split.reading #leaf{animation:enter .16s var(--ease)}.near{animation:veil .16s var(--ease)}}
.timeline:has(#canvas:focus-visible)::after{content:'';position:absolute;inset:0 0 0 var(--label);box-shadow:inset 0 0 0 2px var(--accent);z-index:8;pointer-events:none}
#participants{gap:4px}#participants button{min-height:32px;font-size:13px;padding:5px 9px}#participants button:not(.primary){border:none;background:none;color:var(--sub)}#participants button:not(.primary):hover{color:var(--ink);background:var(--hover)}
@media (max-width:1020px){#participants button svg,.tool[data-act=jump] svg{display:none}#participants button,.controls .tool,.controls .choice button{padding-inline:7px;font-size:12px}.controls{gap:4px}}
@media (max-width:860px){#participants{order:-1;width:100%;justify-content:flex-end}.controls{padding:5px 8px}#participants #sessions{margin-right:auto}#participants button svg{display:block}}
@media (max-width:560px){#participants button svg,.controls #jumps svg{display:none}.controls{padding:3px 6px;gap:2px}.controls .row{width:auto;gap:2px;flex-wrap:nowrap}.controls #participants{width:100%;justify-content:space-between}.controls .tool,.controls .choice button,#participants button{padding-inline:5px}.zoom{margin-left:3px}.controls .zoom .tool{padding:3px;min-width:36px}.zoom .icon{width:25px}#summary{padding:9px 10px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px}.summaryText .mono{display:none}.summaryText .context{gap:6px}.summaryText h2{margin-top:2px}#summary>.row button{min-height:34px}.summaryText p{display:none}#summary>.row button svg{display:none}footer{padding:2px 10px}}
@media (max-width:420px){#jumps [data-val=plan]:disabled{display:none}.controls #jumps{gap:1px}.controls .choice button{padding-inline:5px}.controls .tool{padding-inline:4px}.controls #scaleGroup{margin-left:auto}}
.aside:has(#runtimeFigures){width:min(500px,100vw)}
.totals{display:grid;grid-template-columns:1fr .85fr 1.4fr;gap:12px;margin:0 0 16px}.totals dd{font-size:26px}.done dd{color:var(--teal)}.attention dd,.attention small{color:color-mix(in srgb,var(--amber) 70%,var(--ink))}
.metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px 14px;padding:15px 16px;background:var(--ghost);border-block:1px solid var(--stroke);margin:0 -4px 4px;line-height:1.35}
.metric dt{color:var(--sub);font-size:13px}.metric dd{font-weight:600;letter-spacing:-.02em;font-variant-numeric:tabular-nums;font-size:18px;margin:4px 0 2px;overflow-wrap:anywhere}.metric small{display:block;font-size:12px;font-weight:400;letter-spacing:normal;margin-top:3px}.metric dd.missing{font-size:15px;font-weight:500;color:var(--sub)}.finish dd{font-size:15px;letter-spacing:0}
.breakdown summary{cursor:pointer;padding:12px 0;font-weight:500}.breakdown details{border-bottom:1px solid var(--stroke)}.breakdown summary:hover{color:var(--blue)}#body .breakdown section{padding:2px 0 14px}.breakdown section:first-child h3{display:none}
@media (max-width:440px){.metrics{padding:12px;gap:13px 10px}.metric dd{font-size:16px}.finish dd,.metric dd.missing{font-size:14px}.totals{gap:4px}.totals dt{font-size:12px}}
/* Source hues are mixed with foreground for small labels, not used as backgrounds for white text. */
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
 <nav class="spacer tabs" aria-label="Project"><button class="nav" data-act="requirements"><span data-icon="book"></span>Requirements</button><button class="nav" data-act="overview"><span data-icon="map"></span>Overview</button><button class="nav" data-act="projectSummary"><span data-icon="clock"></span>Summary</button></nav>
</div></header>
<main class="wrap">
 <h1 class="sr">Timeline</h1>
 <div class="controls">
  <div class="row" id="jumps"><button class="tool" data-act="jump" data-val="past" title="Go to the first event"><span data-icon="left"></span>Start</button><button class="tool" data-act="jump" data-val="now" title="Go to the latest event"><span data-icon="target"></span>Latest</button><button class="tool" data-act="jump" data-val="plan" title="Go to upcoming work">Planned<span data-icon="right"></span></button></div>
  <div class="row" id="scaleGroup"><div class="choice" aria-label="Timeline scale" role="group"><button data-act="axis" data-val="step" title="One column per event">Steps</button><button data-act="axis" data-val="time" title="Space events by elapsed time">Time</button></div><div class="zoom"><button class="icon" data-act="zoom" data-val="-1" aria-label="Zoom out" data-icon="minus"></button><button id="scale" class="tool" data-act="zoom" data-val="0" title="Reset zoom"></button><button class="icon" data-act="zoom" data-val="1" aria-label="Zoom in" data-icon="plus"></button></div></div>
  <div class="row" id="participants"><button class="btn" data-act="sessions" id="sessions"></button><button class="btn" data-act="people" id="people"></button><button class="btn primary" data-act="pending" id="pending" hidden></button></div>
 </div>
 <section id="shell" class="shell" aria-label="Project timeline">
 <div id="focusbar" class="row" hidden></div>
 <div class="timeline"><div id="labels"></div><div id="canvas" tabindex="0" role="region" aria-label="Timeline. Use the arrow keys to select events or drag to pan."><div id="stage"></div></div></div>
 <div id="overview"><div class="overlabel"><span data-icon="flow"></span>Navigator</div><div id="mini"><div class="mapbox" id="mapbox" role="slider" tabindex="0" aria-label="Timeline position" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><svg id="map" preserveAspectRatio="none" aria-hidden="true"></svg><div id="window"></div></div><span id="stats"></span></div></div>
 <div id="summary" aria-live="polite"></div>
 </section>
 <div id="empty" hidden></div>
 <footer><span><span id="statusline"></span></span><button data-act="help" class="footlink"><span data-icon="help"></span>Timeline guide</button></footer>
</main>
<dialog class="aside" id="drawer" aria-labelledby="panelTitle"><header><button class="icon" id="panelBack" data-act="back" aria-label="Back" data-icon="left"></button><h2 id="panelTitle"></h2><button class="icon" data-act="close" aria-label="Close" data-icon="close"></button></header><div id="body"></div></dialog>
<dialog id="library" aria-labelledby="libraryTitle"><header><h2 id="libraryTitle"></h2><span id="resultCount" class="muted" aria-live="polite"></span><button class="icon" id="closeLibrary" aria-label="Close" data-icon="close"></button></header><div id="viewer"></div></dialog>`
