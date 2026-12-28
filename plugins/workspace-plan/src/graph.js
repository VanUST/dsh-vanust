const lanes={req:['Requirements','violet','Requirement'],ask:['Questions','amber','Question'],stop:['Blockers','red','Blocker'],task:['Tasks','blue','Task'],test:['Checks','teal','Check']};
let snapshot=JSON.parse($('snapshot').textContent);
let plan=snapshot.plan??{requirements:[]};
let people=Object.create(null),byId=new Map();
const requireText=(x,name)=>{if(typeof x!=='string'||!x.trim())throw Error('Missing field: '+name+'.');return x.trim()};
const safeId=(x,name)=>{const s=requireText(x,name);if(!/^[a-zA-Z0-9_-][a-zA-Z0-9._:-]{0,95}$/.test(s)||Object.hasOwn(Object.prototype,s))throw Error('Invalid ID: '+name);return s};
const list=(value,name)=>{if(!Array.isArray(value))throw Error('Expected a list: '+name);return value};
// @include criteria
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
  const warning=req?.links?.inactive?'Inactive requirement':req?.links?.invalidCriteria?'Check criteria':req?.links?.context?.review.length?'Review context':req?.links?.needsReview?'Review dependencies':
   record?.conditions!==undefined&&record.version===req.version&&record.conditions!==(record.contextBound?req.contextDigest:req.digest)?
   (req.digest?'Conditions changed without a new version':'Could not verify conditions') : '';
  const intent=item.planned===true&&item.work!==undefined;
  const start=intent?history.get(item.work)?.row:null;
  if(intent){
   const work=safeId(item.work,'planned work');
   if(work.length>91||work.startsWith('halt:')||manualIds.has(work)||intents.has(work)||!req||!String(item.version??'').trim()||(start&&(start.op!=='start'||start.requirement!==item.requirement||start.version!==String(item.version))))throw Error('Check planned work: '+work);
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
