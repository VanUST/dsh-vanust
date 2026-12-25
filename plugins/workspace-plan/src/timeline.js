let state,layout,activePanel=null,historyStack=[],drag=null;
const stage=$('stage'),canvas=$('canvas'),drawer=$('drawer');
const get=id=>state.nodes.find(n=>n.id===id),children=n=>state.nodes.filter(x=>x.parents.includes(n.id));
const ordered=()=>state.nodes.slice().sort((a,b)=>a.t-b.t);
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
const status=n=>n.stale?n.warning||'Outdated':n.future?'Planned':
 n.record?.op==='question'&&!state.questions.has(n)?'Past question':operationName.get(n.record?.op)??badgeNames.get(n.status)??n.status;
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const css=k=>'var(--'+lanes[k][1]+')';
const fullName=n=>n.actor==='owner'?'Owner':n.actor==='none'?'Unassigned':n.role+' '+n.actor+' · '+n.provider+' / '+n.model+' · '+n.eff;
const badge=n=>'<span class="badge" style="color:'+css(n.k)+'">'+icon(n.k,15)+esc(lanes[n.k][2])+'</span>';
// A shared prefix such as "session-" does not distinguish agents. Reserve
// distinct compact labels once per view, and use full IDs for all joins.
const labels=new Map(),usedLabels=new Set();
function compactId(id){
 if(!labels.has(id)){
  const key=id.replace(/^session-/,'').replaceAll('-','')||id;
  const base=id.length<=6?id:key.slice(-6);
  let label=base;
  for(let i=1;usedLabels.has(label);i++)label=base.slice(0,3)+'·'+i.toString(36);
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
 const p=people[n.actor],earlier=state.nodes.some(m=>m.actor===n.actor&&!m.future&&m.t<n.t);
 const hint=(n.future?'Planned, not yet started. ':'')+fullName(n)+'. Highlight all steps';
 return button('actor','<b>'+esc(compactId(n.actor))+'</b>'+(earlier&&!n.future?icon('return',12):'')+routeLabels(n.model,n.eff,!detail),n.actor,'actor','style="--ac:var(--'+p.color+')" title="'+esc(hint)+'" aria-description="'+esc(hint)+'"');
}
function geometry(){
 const size=[{w:172,h:88,g:28,pad:8},{w:196,h:96,g:36,pad:10},{w:228,h:104,g:46,pad:12}][state.z];
 const {w,h,g,pad}=size,arr=ordered(),first=arr[0].t,last=arr.at(-1).t,step=state.axis==='step';
 const period=w+g,rate=Math.min([23,27,32][state.z],80000/Math.max(1,last-first));
 // A batch can share one timestamp. In Steps each event has its own column;
 // Time preserves simultaneous events and stacks them only where they overlap.
 const ticks=step?arr:arr.filter((n,i)=>!i||n.t!==arr[i-1].t);
 const coordinates=new Map(arr.map((n,i)=>[n.id,Math.round(g+w/2+(step?i*period:(n.t-first)*rate))]));
 const x=n=>coordinates.get(n.id);
 const total=x(arr.at(-1))+w/2+g;const pos={},rows=[];let y=48;
 for(const k of Object.keys(lanes)){
  const ends=[],events=arr.filter(v=>v.k===k);
  for(const n of events){
   const start=x(n)-w/2;let slot=ends.findIndex(e=>e+12<=start);
   if(slot<0)slot=ends.length;ends[slot]=start+w;
   pos[n.id]={x:start,y:y+pad+slot*(h+pad),slot,cx:start+w/2,cy:y+pad+slot*(h+pad)+h/2};
  }
  const height=ends.length?(h+pad)*ends.length+pad:44;
  rows.push({k,y,height,events});y+=height;
 }
 const before=arr.filter(n=>!n.future).at(-1),after=arr.find(n=>n.future);
 const now=!after?total:!before?0:x(after)>x(before)?(x(before)+x(after))/2:total;
 return {w,h,g,pad,period,ticks,x,first,last,pos,rows,now,width:total,height:y,rate};
}
function axis(){
 const L=layout,step=state.axis==='step';let ticks='',end=-Infinity;
 L.ticks.forEach((n,i)=>{const px=L.x(n);if(px-end<128&&!step)return;end=px;
  ticks+='<div class="tick" style="left:'+px+'px"></div><div class="clock" style="left:'+px+'px">'+(step?'<span class="step">'+(i+1)+'</span>':'')+esc(clock(n.t))+'</div>'});
 const planned=L.now<L.width?'<div class="futureArea" style="left:'+L.now+'px"></div><div class="horizon" style="left:'+L.now+'px"></div>':'';
 return planned+'<div class="ruler">'+ticks+'</div>';
}
// Компоновка вычисляется из времени и класса. Округляем только прямые углы.
function rounded(points){let d='M'+points[0].join(' ');for(let i=1;i<points.length-1;i++){
 const [a,b]=points[i-1],[x,y]=points[i],[c,e]=points[i+1];const r=Math.min(9,Math.hypot(x-a,y-b)/2,Math.hypot(c-x,e-y)/2);
 d+='L'+(x-Math.sign(x-a)*r)+' '+(y-Math.sign(y-b)*r)+'Q'+x+' '+y+' '+(x+Math.sign(c-x)*r)+' '+(y+Math.sign(e-y)*r);
 }return d+'L'+points.at(-1).join(' ')}
function path(parent,n){
 const {pos,w,h,g}=layout,a=pos[parent.id],b=pos[n.id],x1=a.x+w,x2=b.x-5,y1=a.cy,y2=b.cy;
 const blocks=Object.entries(pos).filter(([id])=>id!==parent.id&&id!==n.id).map(([,p])=>p);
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
 const candidates=[mid,a.cx,b.cx,0,layout.width-1,...blocks.flatMap(p=>[p.x-7,p.x+w+7])];
 const x=candidates.filter(x=>clear(x,ya,x,yb)).sort((u,v)=>Math.abs(u-mid)-Math.abs(v-mid))[0];
 const points=[[a.cx,startY],[a.cx,ya],[x,ya],[x,yb],[b.cx,yb],[b.cx,endY-dir*2]];
 return rounded(points.filter((p,i)=>!i||p[0]!==points[i-1][0]||p[1]!==points[i-1][1]));
}
function edges(){const L=layout;
 const markers=['wire','accent'].map(c=>'<marker id="end-'+c+'" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5 0 10z" fill="var(--'+c+')"/></marker>').join('');
 return '<svg id="links" width="'+L.width+'" height="'+L.height+'" aria-hidden="true"><defs>'+markers+'</defs>'+ordered().map(n=>n.parents.map(id=>'<path data-from="'+id+'" data-to="'+n.id+'" class="wire '+(n.future?'future':'')+'" marker-end="url(#end-wire)" d="'+path(get(id),n)+'"/>').join('')).join('')+'</svg>';
}
function node(n){const L=layout,p=L.pos[n.id],time=(n.future?'Estimate: ':'')+clock(n.t);
 return '<article id="node-'+n.id+'" class="node '+(state.z===0?'compact ':'')+(n.future?'isFuture':'')+'" style="--t:'+css(n.k)+';left:'+p.x+'px;top:'+p.y+'px;width:'+L.w+'px;height:'+L.h+'px" data-node="'+n.id+'">'+
 '<div class="meta"><span class="flag'+(n.record?.op==='issue'||n.status==='Error'?' error':'')+'"><i></i><span title="'+esc(status(n))+'">'+esc(status(n))+'</span></span>'+button('session',esc(compactId(n.sid)),n.sid,'sid','title="Session '+n.sid+'"')+'</div>'+
 button('open',esc(n.title),n.id,'hit','aria-label="'+esc(time+' · '+lanes[n.k][2]+' · '+n.title+' · '+status(n))+'" title="'+esc(time+' · '+n.title)+'"')+actor(n)+'</article>';
}
function ancestry(id){const seen=new Set([id]);function walk(i,down){(down?children(get(i)).map(v=>v.id):get(i).parents).forEach(j=>{if(!seen.has(j)){seen.add(j);walk(j,down)}})}walk(id,false);walk(id,true);return seen}
function matching(){const f=state.filter;if(!f)return ordered();const set=f.kind==='branch'?ancestry(f.value):null;return ordered().filter(n=>set?set.has(n.id):f.kind==='actor'?n.actor===f.value:n.sid===f.value)}
function highlight(){const f=state.filter,sel=get(state.selected),items=matching(),set=new Set(items.map(n=>n.id)),related=new Set([...sel.parents,...children(sel).map(n=>n.id)]);
 for(const n of ordered()){
  const card=$('node-'+n.id);card.classList.toggle('selected',n.id===sel.id);card.classList.toggle('related',related.has(n.id));card.classList.toggle('faded',!!f&&!set.has(n.id));
  card.querySelector('.hit').setAttribute('aria-current',String(n.id===sel.id));
 }
 stage.querySelectorAll('.wire').forEach(el=>{const {from,to}=el.dataset,isNear=from===sel.id||to===sel.id;
  const hot=f?f.kind==='branch'&&set.has(from)&&set.has(to):isNear;
  el.classList.toggle('hot',hot);el.classList.toggle('dim',!!f&&!hot);el.setAttribute('marker-end','url(#end-'+(hot?'accent':'wire')+')');
 });
 $('focusbar').hidden=!f;
 if(f){let title=f.kind==='branch'?'Related events · '+get(f.value).title:f.kind==='actor'?f.value+' · '+people[f.value].name:f.value+' · '+state.sessions.find(s=>s[0]===f.value)[1];
  $('focusbar').innerHTML='<strong class="focusName">'+esc(title)+'</strong><span>Events: '+items.length+'</span>'+button('cycle',icon('left'),'prev','icon spacer','aria-label="Previous event"')+(items.findIndex(n=>n.id===sel.id)+1)+' / '+items.length+button('cycle',icon('right'),'next','icon','aria-label="Next event"')+button('clear','Clear filter','','btn');}
 
 const elapsed=sel.duration?(sel.future?'≈ ':'')+sel.duration+' min':'';
 $('summary').innerHTML='<div class="summaryIcon" style="--t:'+css(sel.k)+'">'+icon(sel.k,20)+'</div><div class="summaryText"><div class="row context">'+badge(sel)+'<span>'+esc(clock(sel.t))+(elapsed?' · '+elapsed:'')+'</span><span class="mono" title="'+esc(sel.sid)+'">'+esc(compactId(sel.sid))+'</span></div><h2>'+esc(sel.title)+'</h2><p>'+esc(sel.note)+'</p></div><div class="row">'+button('open','Details '+icon('right'),sel.id,'btn primary')+'</div>';
 if(!motion.matches&&$('summary').dataset.selection!==sel.id)$('summary').querySelector('.summaryText').animate([{opacity:0,transform:'translateY(3px)'},{opacity:1,transform:'none'}],{duration:160,easing:'ease-out'});
 $('summary').dataset.selection=sel.id;
 const band=$('column'),position=layout.pos[sel.id];
 band.style.width=(layout.w+layout.g)+'px';band.style.left=(position.cx-(layout.w+layout.g)/2)+'px';
 minimap();
}
function minimap(){let L=layout;$('map').setAttribute('viewBox','0 0 '+L.width+' '+(L.height-48));
 const keys=new Set(matching().map(n=>n.id));
 $('map').innerHTML='<rect x="'+L.now+'" y="0" width="'+(L.width-L.now)+'" height="100%" fill="var(--soft)"/>'+L.rows.slice(1).map(row=>'<path d="M0 '+(row.y-48)+'h'+L.width+'" stroke="var(--stroke)" stroke-width="7"/>').join('')+ordered().map(n=>{const p=L.pos[n.id];return '<rect x="'+(p.x+8)+'" y="'+(p.y-35)+'" width="'+(L.w-16)+'" height="'+(L.h-26)+'" rx="8" fill="'+css(n.k)+'" opacity="'+(keys.has(n.id)?n.future?.45:.9:.14)+'"/>'}).join('')+'<path d="M'+L.now+' 0V'+L.height+'" stroke="var(--accent)" stroke-width="4"/>';syncScroll();}
// Give empty stretches a destination without moving the rows as the user pans.
function showNeighbors(row,start,end){
 const box=$('neighbors-'+row.k),nodes=row.events;
 const visible=nodes.some(n=>layout.pos[n.id].x+layout.w>start&&layout.pos[n.id].x<end);
 const earlier=!visible&&nodes.findLast(n=>layout.pos[n.id].cx<start);
 const later=!visible&&nodes.find(n=>layout.pos[n.id].cx>end);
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
function syncScroll(){if(!layout)return;const w=layout.width,c=canvas.clientWidth;const start=canvas.scrollLeft;
 for(const row of layout.rows)showNeighbors(row,start,start+c);
 $('labels').scrollTop=canvas.scrollTop;
 $('window').style.left=(100*start/w)+'%';$('window').style.width=Math.min(100,100*c/w)+'%';$('mapbox').setAttribute('aria-valuenow',Math.round(100*start/Math.max(1,w-c)));
 const vis=state.nodes.filter(n=>layout.pos[n.id].cx>=start&&layout.pos[n.id].cx<=start+c);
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
 stage.innerHTML=L.rows.map((r,i)=>'<div class="track '+(i%2?'alt ':'')+(i===4?'last':'')+'" style="top:'+r.y+'px;height:'+r.height+'px"><div class="neighbors" id="neighbors-'+r.k+'"></div></div>').join('')+'<div id="column"></div>'+axis()+edges()+ordered().map(node).join('');
 highlight();
}
function moveTo(id,left,smooth){
 const p=layout.pos[id];
 const top=p.cy-(canvas.clientHeight+48)/2;
 canvas.scrollTo({left,top,behavior:smooth&&!motion.matches?'smooth':'instant'});
 syncScroll();
}
function center(id,offset=.5,smooth=false){moveTo(id,layout.pos[id].cx-canvas.clientWidth*offset,smooth)}
function select(id,move=true){if(!get(id))return;state.selected=id;if(state.filter&&!matching().some(n=>n.id===id))state.filter=null;highlight();if(move)center(id,.5,true)}
function filter(kind,value){state.filter={kind,value};const nodes=matching();const sel=kind==='branch'?value:nodes.find(n=>n.id===state.selected)?.id||nodes[0]?.id;if(sel)select(sel);else state.filter=null}
function jump(v){
 state.filter=null;
 const all=ordered(),node=v==='now'?all.filter(n=>!n.future).at(-1):v==='past'?all[0]:all.find(n=>n.future);
 if(!node)return;select(node.id,false);
 const start=layout.pos[node.id].x;
 const target=v==='now'?layout.now-canvas.clientWidth*.68:v==='past'?0:layout.now-18;
 moveTo(node.id,Math.max(start+layout.w+8-canvas.clientWidth,Math.min(start-8,target)),true);
}

function entry(title,caption,act,val,mark,cur=false,route=null){
 return button(act,(mark||'')+'<span class="grow"><b>'+esc(title)+'</b><small>'+esc(caption)+(route?' · '+routeLabels(route.model,route.effort||route.eff):'')+'</small></span>'+icon('right',15),val,'item','aria-current="'+cur+'"');
}
function eventRow(n,act='goto'){
 return entry(n.title,(n.future?'≈ ':'')+clock(n.t)+' · '+n.sid+' · '+status(n)+' · '+(n.actor==='owner'?'Owner':n.actor==='none'?'Unassigned':n.actor),act,n.id,'<span style="--t:'+css(n.k)+'">'+icon(n.k,19)+'</span>',n.id===state.selected,people[n.actor]?n:null);
}
function idtag(a){return '<span class="idtag" style="--ac:var(--'+people[a].color+')">'+a+'</span>'}
const section=(title,body)=>'<section>'+(title?'<h3>'+esc(title)+'</h3>':'')+body+'</section>';
const row=content=>'<div class="row actions">'+content+'</div>';
