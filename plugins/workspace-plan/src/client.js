'use strict'
// One trusted viewer for the DSH slot and offline exports. Never interpolate workspace HTML into its DOM.
;(() => {
const PLUGIN = '@cc/dsh-workspace-plan'
const ROOT = 'state/workspace'
const LIMIT = 512 * 1024
// @include shell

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
// @include graph
// @include timeline

// @include requirements
// @include activity
function panel(type,v='',back=false){
 if(drawer.open&&!back&&activePanel)historyStack.push(activePanel);else if(!drawer.open)historyStack=[];
 activePanel={type,v};let h='',title='';const n=get(v)||get(state.selected);
 switch(type){
 case 'projectSummary':title='Project summary';h=projectSummary();break;
 case 'open':title='Event details';h=detail(n);break;
 case 'pending':title=hasWithdrawn()?'Project work':'Open work';h=pendingView();break;
 case 'people':title='Agents';h=[...agentIds].map(id=>live.has(id)?sessionItem(id):entry(people[id].name,'Events: '+ordered().filter(n=>n.actor===id).length,'profile',id,idtag(id))).join('');break;
 case 'profile':title='Agent activity';h=profile(v);break;
 case 'sessions':title='Workspace sessions';h=[...sessionRows.keys()].map(sessionItem).join('');break;
 case 'activity':title='Session activity';h=sessionPanel(v);break;
 default:title='Timeline guide';h=section('Steps and time','<p>Each row groups one type of event. Arrows connect related events. Use Steps for one column per event or Time to see the gaps between them.</p>')+
 section('Move around','<p>Drag the timeline, use the navigator below it, or press the left and right arrow keys. Home and End take you to the first and last events.</p>')+
 section('Follow a thread','<p>Select a session or agent ID to highlight its events. In Details, select Highlight related events to see what led to an event and what followed. Dashed cards show planned work that has not started yet.</p>')+colorGuide();
 }
 $('panelTitle').textContent=title;$('body').innerHTML=h;$('panelBack').hidden=!historyStack.length;
 if(!drawer.open)drawer.showModal();drawer.scrollTop=0;drawer.querySelector('[data-act=close]').focus({preventScroll:true});
}
function closePanel(){if(drawer.open)drawer.close();activePanel=null;historyStack=[]}
function reflow(){
 const near=ordered().reduce((a,b)=>Math.abs(layout.pos[a.id].cx-canvas.scrollLeft-canvas.clientWidth/2)<Math.abs(layout.pos[b.id].cx-canvas.scrollLeft-canvas.clientWidth/2)?a:b);
 const id=layout.pos[state.selected]&&Math.abs(layout.pos[state.selected].cx-canvas.scrollLeft-canvas.clientWidth/2)<canvas.clientWidth/2?state.selected:near.id;
 draw();center(id);
 if(!motion.matches)stage.animate([{opacity:.55},{opacity:1}],{duration:160,easing:'ease-out'});
}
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
 if(['projectSummary','help','people','profile','sessions','activity','pending'].includes(act)){panel(act,v);return}
 if(act==='goto'&&library.open)library.close();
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
 if(e.data.kind==='workspace-plan:show'){
  if(!state)return;
  const view=e.data.view;
  if(view==='requirements'||view==='overview')display(view);
  else if(view==='projectSummary'){if(library.open)library.close();panel(view)}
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
  if(state)installActivity(e.data.data);else initialActivity=e.data.data;
 }
});
if(snapshot.activeSession&&window.parent!==window)document.querySelector('body>header').hidden=true;
$('project').textContent=String(plan.title||'Project');
try{if(snapshot.planError)throw Error(snapshot.planError);loadRequirements()}catch(e){byId.clear();requirementError=e.message}
try{
 if(requirementError)throw Error(requirementError);
 const rows=snapshot.journal?.events;
 if(Array.isArray(rows)&&rows.length<=500&&rows.some(r=>r?.conditions!==undefined)){
  document.body.inert=true;
  await verifyConditions(rows);
  document.body.inert=false;
 }
 state=loadGraph();
}catch(e){document.body.inert=false;graphError=e.message;state={nodes:[],sessions:[]}}
// Short aliases are display-only; reserve the same labels when plan rows reorder.
[...new Set([...state.sessions.map(s=>s[0]),...Object.keys(people)])].sort().forEach(compactId);
if(!state.nodes.length){
 $('shell').hidden=true;$('empty').hidden=false;$('jumps').hidden=$('scaleGroup').hidden=true;
 $('empty').innerHTML='<h2>'+(graphError?'Could not open the plan':'No events yet')+'</h2><p>'+esc(graphError||'The plan lives in state/workspace/plan.json. You can still open Requirements and Overview.')+'</p>';
}else{
 if(matchMedia('(max-width:820px)').matches)state.z=0;draw();
 document.querySelector('[data-val=plan]').disabled=!state.nodes.some(n=>n.future);
 document.querySelector('[data-val=now]').disabled=!state.nodes.some(n=>!n.future);
}
if(state.pending?.length){$('pending').hidden=false;$('pending').textContent=(hasWithdrawn()?'Work':'Open work')+' · '+state.pending.length}
installActivity(initialActivity);
initialActivity=null;
if(state.nodes.length)center(state.selected);
if(location.hash==='#requirements'||location.hash==='#overview')display(location.hash.slice(1));
window.addEventListener('hashchange',()=>{if(location.hash==='#requirements'||location.hash==='#overview')display(location.hash.slice(1));else if(library.open)library.close()});
}

// DSH's list confines and resolves directories; byte reads alone permit absolute paths.
async function readWorkspace(files,sessionId,signal){
 const listing=await files.list(sessionId,ROOT,signal);
 if(!listing.ok){
  if(listing.error?.code==='workspace-file/not-found')return {plan:null,overview:null};
  throw Error('Workspace unavailable. Check your session and access to '+ROOT+'.');
 }
 if(listing.value.path!==ROOT)throw Error('The workspace directory must not redirect to another location.');
 async function read(name){
  const path=ROOT+'/'+name;
  const result=await files.readBytes(sessionId,path,{range:{offset:0,length:LIMIT+1}},signal);
  if(!result.ok){if(result.error?.code==='workspace-file/not-found')return null;throw Error('Could not read '+path+'.')}
  const {data,eof,bytes}=result.value;
  if(!eof||data.byteLength>LIMIT||bytes>LIMIT)throw Error('File '+path+' exceeds 512 KiB.');
  try{return new TextDecoder('utf-8',{fatal:true}).decode(data)}
  catch{throw Error('Could not read '+path+': expected UTF-8 text.')}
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
 module.exports={renderWorkspace,readWorkspace,workspaceSessions};
 return;
}
window.__ModuleLoader__.load({
 id:PLUGIN,
 factory(require){
  const React=require('react'),h=React.createElement,key='workspace-plan';
// @include rules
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
   // Send only metadata. Avoid resetting the graph, open tree or scroll on a new turn.
   const json=React.useMemo(()=>JSON.stringify(workspaceSessions(id,workspaces,sessions)),[id,workspaces,sessions]);
   const publish=React.useCallback(()=>{
    const child=frame.current?.contentWindow;
    if(child)child.postMessage({kind:'workspace-plan:activity',session:id,data:JSON.parse(json)},'*');
   },[id,json]);
   React.useEffect(()=>{
    if(!id)return;
    const controller=new AbortController();const {signal}=controller;
    readWorkspace(remote.workspaceFiles,id,signal).then(data=>{if(!signal.aborted)set({id,rev,title:String(data.plan?.title||'Project'),html:renderWorkspace({...data,activeSession:id})})},error=>{if(!signal.aborted)set({id,rev,error:error.message})});
    return ()=>controller.abort();
   },[id,rev,remote.workspaceFiles]);
   const current=result?.id===id&&result.rev===rev?result:null;
   React.useEffect(()=>{if(current?.html)publish()},[current,publish]);
   React.useEffect(()=>{
    if(!current?.html)return;
    const update=()=>sendTheme(frame,id),observer=new MutationObserver(update);
    for(const root of [document.documentElement,document.body])observer.observe(root,{attributes:true});
    const scheme=matchMedia('(prefers-color-scheme: dark)');scheme.addEventListener('change',update);update();
    return ()=>{observer.disconnect();scheme.removeEventListener('change',update)};
   },[current,id]);
   const text=!id?'Open the plan from a project chat.':current?.error||'Loading plan…';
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
     action('Summary',()=>show('projectSummary'),'M3 20h18M6 16v-4m6 4V4m6 12V8',pending),
     action('Refresh',refresh,'M20 5v6h-6M4 19v-6h6M5 9a7.5 7.5 0 0 1 14-1l1 3M4 13l1 3a7.5 7.5 0 0 0 14-1',!id,'wp-refresh')),
    current?.html?h('iframe',{title:'Project plan',ref:frame,onLoad:()=>{sendTheme(frame,id);publish()},srcDoc:current.html,sandbox:'allow-scripts',referrerPolicy:'no-referrer',style:{width:'100%',border:0,flex:1,minHeight:0}}):h('p',{role:'status',style:{padding:16}},text),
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

