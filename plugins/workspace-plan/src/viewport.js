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
