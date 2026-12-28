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
// @include relations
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
