// Build a ledger of observed effort. A session is not a work item. Join a turn
// only once, and only if all of its explicit references agree. Never pro-rate.
const metricNumber=n=>Number.isFinite(n)&&n>=0;
const metricCount=n=>Number.isSafeInteger(n)&&n>=0;
const metricSum=(rows,fn)=>rows.reduce((n,r)=>n+fn(r),0);
const metricMedian=values=>{
 const v=values.filter(metricNumber).sort((a,b)=>a-b),mid=Math.floor(v.length/2);
 return v.length?v.length%2?v[mid]:(v[mid-1]+v[mid])/2:null;
};
function metricSpan(spans){
 let end=-Infinity,ms=0;
 for(const [a,b] of spans.filter(v=>metricNumber(v[0])&&v[1]>=v[0]).sort((a,b)=>a[0]-b[0])){
  if(b>end)ms+=b-Math.max(a,end);
  end=Math.max(end,b);
 }
 return ms;
}
function metricGroups(rows,key){
 const result=new Map();
 for(const r of rows){const k=key(r);if(!result.has(k))result.set(k,[]);result.get(k).push(r)}
 return result;
}
function metricRelease(r){
 if(!r||typeof r!=='object'||Array.isArray(r)||Object.keys(r).some(k=>!['plan','harness','profile','plugins'].includes(k)))return '';
 const version=v=>typeof v==='string'&&v.length<=64&&/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.test(v);
 const hash=v=>typeof v==='string'&&/^[a-f0-9]{16}$/.test(v);
 if(!version(r.plan)||r.harness!==undefined&&!version(r.harness)||r.profile!==undefined&&!hash(r.profile)||r.plugins!==undefined&&!hash(r.plugins))return '';
 return [r.plan,r.harness||'?',r.profile||'?',r.plugins||'?'].join(' / ');
}
function metricRates(budget){
 const prices=new Map(),valid=Array.isArray(budget?.rates)&&typeof budget.currency==='string'&&/^[A-Z]{3}$/.test(budget.currency)&&
  (budget.limit===undefined||metricNumber(budget.limit));
 if(!valid)return null;
 for(const r of budget.rates){
  if(![r?.model,r?.provider].every(v=>typeof v==='string'&&v.trim())||!metricNumber(r.input)||!metricNumber(r.output)||
    ['cacheRead','cacheWrite'].some(k=>r[k]!==undefined&&!metricNumber(r[k])))return null;
  const key=JSON.stringify([r.provider,r.model]);if(prices.has(key))return null;prices.set(key,r);
 }
 return prices.size?{prices,currency:budget.currency}:null;
}
function metricRoute(r,rates){
 const fields=['input','output','cacheRead','cacheWrite'];
 const rate=rates?.prices.get(JSON.stringify([r.provider,r.model]));
 const split=fields.every(k=>metricCount(r[k])),total=split?metricSum(fields,k=>r[k]):null;
 const complete=split&&!r.missing&&metricCount(total);
 const cost=rate&&complete&&fields.every(k=>!r[k]||metricNumber(rate[k]))?
  metricSum(fields,k=>r[k]?r[k]*rate[k]/1000000:0):null;
 return {...r,tokens:complete?total:null,cost:metricNumber(cost)?cost:null};
}
function metricPhase(row,turn,matched){
 const checks=matched.some(e=>['checked','issue'].includes(e.op));
 if(checks||turn.role==='tester')return 'Verification';
 const previous=row.lastIssue;
 if(previous!==null&&previous<=(turn.endedAt??turn.startedAt))return 'Rework';
 if(turn.role==='architect'||turn.role==='orchestrator')return 'Architect';
 return 'Execution';
}
function metricLedger(state,plan,live,now){
 const rows=outcomeRows(state,plan,now),byWork=new Map(),anchors=new Map(),rates=metricRates(plan.budget);
 const releases=new Map(),requirements=new Map((plan.requirements??[]).map(r=>[r.id,r]));
 const recordIndex=new Map();
 for(const item of rows){
  const r=requirements.get(item.requirement),owner=r?.path?.[0];
  item.topic=typeof owner==='string'?owner:'';
  item.risk=typeof r?.risk==='string'?r.risk.slice(0,60):'';
  item.observations=[];item.turns=[];item.lastIssue=null;
  item.currentEvents=item.events.filter(e=>e.op!=='plan'&&String(e.version)===String(item.version));
  const versions=new Set();
  for(const e of item.events){
   recordIndex.set(e.id,e);
   if(e.op==='plan')continue;
   if(!anchors.has(e.session))anchors.set(e.session,[]);
   anchors.get(e.session).push(e);
  }
  for(const e of item.currentEvents){
   const signature=metricRelease(e.release);
   versions.add(signature);
   if(e.op==='issue'&&item.lastIssue===null)item.lastIssue=Date.parse(e.at);
  }
  item.release=versions.size>1?'mixed':versions.values().next().value||'';
  if(item.release&&item.release!=='mixed')releases.set(item.release,Math.max(item.start??0,releases.get(item.release)??0));
  byWork.set(item.work,item);
 }
 // Optional observations must name a real ledger event. They do not change a
 // check, grant permission, override system counters or imply owner acceptance.
 const observed=new Set();
 for(const a of Array.isArray(plan.measurements)?plan.measurements:[]){
  const e=recordIndex.get(a?.event),item=byWork.get(e?.work);
  if(!item||String(item.version)!==e.version||!['intervention','ownerTime','escapedDefect','earlyStop','forgotten','instructionPass','instructionFail','idle','overhead','autonomous','assisted'].includes(a?.kind))continue;
  if(typeof a.source!=='string'||!a.source.trim()||observed.has(e.id+':'+a.kind))continue;
  if(['idle','ownerTime','overhead'].includes(a.kind)&&!metricCount(a.ms))continue;
  if(a.kind==='escapedDefect'&&e.op!=='checked')continue;
  observed.add(e.id+':'+a.kind);item.observations.push({...a,source:a.source.slice(0,320)});
 }
 const turns=[],shared=[],unassigned=[],ambiguous=new Set();let totalTurns=0,unknownSessions=0;
 for(const [id,session] of live){
  const v=session.activity,detail=v?.metrics?.turns;
  if(!v){unknownSessions++;continue}
  totalTurns+=v.count??0;
  const history=anchors.get(id)??[],ordered=history.slice().sort((a,b)=>Date.parse(a.at)-Date.parse(b.at));
  const numbered=metricGroups(history.filter(e=>metricCount(e.turn)&&e.turn>0),e=>e.turn);
  const list=Array.isArray(detail)?detail:v.turns??[];
  let pos=0;
  for(const [i,t] of list.entries()){
   if(!metricNumber(t.startedAt))continue;
   const until=t.endedAt??Math.min(now,list[i+1]?.startedAt??Infinity);
   const known=numbered.get(t.turn)??[],matched=[...known];
   while(pos<ordered.length&&Date.parse(ordered[pos].at)<t.startedAt)pos++;
   while(pos<ordered.length&&Date.parse(ordered[pos].at)<=until){
    const e=ordered[pos++];if(!e.turn)matched.push(e);
   }
   const ids=new Set([...(t.workIds||[]),...matched.map(e=>e.work)]);
   const reports=Array.isArray(detail)?(t.routes??[]).map(r=>metricRoute(r,rates)):[];
   const aggregate=k=>reports.length&&reports.every(r=>metricNumber(r[k]))?metricSum(reports,r=>r[k]):null;
   const role=t.role||matched[0]?.agent?.role||v.role||'Unknown';
   const turn={...t,id,role,child:!!session.child,routes:reports,measured:Array.isArray(detail),matched,
    tokens:metricCount(t.totalTokens)?t.totalTokens:t.missing||t.routesTruncated?null:aggregate('tokens'),
    cost:t.missing||t.routesTruncated?null:aggregate('cost'),
    duration:metricNumber(t.endedAt)&&t.endedAt>=t.startedAt?t.endedAt-t.startedAt:null};
   turns.push(turn);
   if(ids.size>1||t.ambiguous||t.workOverflow||t.truncated){
    for(const work of ids)ambiguous.add(work);
    turn.shared=true;shared.push(turn);continue;
   }
   const item=byWork.get(ids.values().next().value);
   if(!item||t.startedAt>now||!metricNumber(item.start)||until<item.start||
      (metricNumber(item.end)&&t.startedAt>item.end)||matched.some(e=>e.version!==String(item.version))){unassigned.push(turn);continue}
   turn.work=item.work;turn.phase=metricPhase(item,turn,matched);item.turns.push(turn);
  }
 }
 for(const item of rows){
  item.turns.sort((a,b)=>a.startedAt-b.startedAt);
  const represented=new Set(item.turns.flatMap(t=>t.matched.map(e=>e.id)));
  item.coveredTurns=!ambiguous.has(item.work)&&item.turns.length>0&&item.currentEvents.every(e=>represented.has(e.id));
  const complete=k=>item.coveredTurns&&item.turns.every(t=>metricNumber(t[k])&&t.duration!==null)?metricSum(item.turns,t=>t[k]):null;
  item.tokens=complete('tokens');item.cost=complete('cost');
  item.interventions=item.observations.filter(a=>a.kind==='intervention');
  const signals=item.turns.filter(t=>!t.child&&['architect','orchestrator'].includes(t.role));
  item.ownerCalls=metricSum(signals,t=>t.nudges??0);
  const explicit=kind=>item.observations.some(a=>a.kind===kind);
  const completeSignals=item.coveredTurns&&signals.length&&signals.every(t=>metricCount(t.userInputs)&&metricCount(t.nudges)&&t.duration!==null);
  // One owner instruction, all recorded steps covered and no second prompt.
  // This is an observed proxy, never proof that no human intervened elsewhere.
  const inputs=metricSum(signals,t=>t.userInputs??0);
  item.autonomy=item.interventions.length||explicit('assisted')?false:explicit('autonomous')?true:
   !completeSignals?null:item.ownerCalls?false:inputs===1&&!item.questions&&signals.every(t=>!t.asks&&!t.ownerAborts)?true:null;
 }
 return {rows,byWork,turns,totalTurns,unassigned,shared,unknownSessions,rates,releases,requirements};
}
