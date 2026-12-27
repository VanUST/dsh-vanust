let state,layout,activePanel=null,historyStack=[],drag=null;
const stage=$('stage'),canvas=$('canvas'),drawer=$('drawer');
// @include viewport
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
