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
