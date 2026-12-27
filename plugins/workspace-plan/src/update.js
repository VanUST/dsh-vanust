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
$('project').textContent=String(plan.title||'Project');
$('pending').hidden=true;
// Short aliases are display-only; reserve the same labels when plan rows reorder.
[...new Set([...state.sessions.map(s=>s[0]),...Object.keys(people)])].sort().forEach(compactId);
if(!state.nodes.length){
 $('empty').innerHTML='<h2>'+(graphError?'Could not open the plan':'No events yet')+'</h2><p>'+esc(graphError||'The plan lives in state/workspace/plan.json. You can still open Requirements and Overview.')+'</p>';
}else{
 if(matchMedia('(max-width:820px)').matches)state.z=0;
 document.querySelector('[data-val=plan]').disabled=!state.nodes.some(n=>n.future);
 document.querySelector('[data-val=now]').disabled=!state.nodes.some(n=>!n.future);
}
if(state.pending?.length){$('pending').hidden=false;$('pending').textContent=(hasWithdrawn()?'Work':'Open work')+' · '+state.pending.length}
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
 const old=before.state,home=$('home'),graph=home.hidden,top=home.scrollTop;
 const focused=document.activeElement,focusId=focused?.id,values=focused?.dataset;
 const selected=old.selected,near=layout?.pos[selected];
 const left=canvas.scrollLeft,vertical=canvas.scrollTop;
 const open=[...home.querySelectorAll('details')].map(d=>d.open);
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
 lists.clear();home.replaceChildren();
 installActivity({records:[...live.values()]});
 [...home.querySelectorAll('details')].forEach((item,i)=>{if(open[i]!==undefined)item.open=open[i]});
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
  else{panel(type,v,true);drawer.scrollTop=panelScroll}
 }
 const target=(focusId&&$(focusId))||(values?.act&&[...document.querySelectorAll('button[data-act]')].find(el=>el.dataset.act===values.act&&el.dataset.val===values.val));
 if(target){target.focus({preventScroll:true});if(selection)target.setSelectionRange(...selection)}
}
