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
