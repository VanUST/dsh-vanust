// Definitions are shared by the headline, chart, comparison and the evidence drawer.
const metricNum=n=>metricNumber(n)?n.toLocaleString('en-GB',{maximumFractionDigits:2}):'—';
const metricTime=n=>!metricNumber(n)?'—':n<1000?(n?'<1s':'0s'):n>=86400000?
 Math.floor(n/86400000)+'d '+Math.floor(n/3600000%24)+'h':elapsedText(n).replaceAll(' min','m').replaceAll(' h','h').replaceAll(' s','s');
const metricMoney=(n,rates)=>metricNumber(n)&&rates?n.toLocaleString('en-GB',{maximumFractionDigits:6})+' '+rates.currency:'—';
const metricPercent=(n,d)=>d?metricNum(n*100/d)+'%':'—';
function metricSummary(rows){
 const active=rows.filter(r=>!r.inactive),verified=active.filter(r=>r.verified),first=verified.filter(r=>r.firstPass);
 const known=verified.filter(r=>r.autonomy!==null),alone=known.filter(r=>r.autonomy);
 const typed=verified.filter(r=>metricNumber(r.cost)),metered=verified.filter(r=>metricNumber(r.tokens));
 const delivery=metricMedian(verified.map(r=>r.deliveryMs)),review=metricMedian(verified.map(r=>r.reviewMs));
 const money=metricSum(typed,r=>r.cost),tokens=metricSum(metered,r=>r.tokens);
 return {active,verified,first,known,alone,typed,metered,delivery,review,money,tokens,
  price:typed.length?money/typed.length:null,perWork:metered.length?tokens/metered.length:null};
}
function metricPeak(rows){return rows.reduce((v,r)=>metricNumber(r)?Math.max(v??0,r):v,null)}
function metricReport(book,rows,turns,now){
 const cards=new Map(),add=(group,key,title,value,note,formula,data=rows,usage=[],extra={})=>{
  const card={key,title,value,note,formula,rows:data,turns:usage,group,...extra};cards.set(key,card);return card;
 };
 const summary=metricSummary(rows);
 const {active,verified,first,known,alone,typed,metered,delivery,review,price,perWork}=summary;
 const real=turns.filter(t=>t.measured),money=n=>metricMoney(n,book.rates);
 const counted=(key,caption,fn)=>{
  const source=active.filter(fn);
  return add('Quality',key,caption,active.length?metricNum(source.length):'—','of '+active.length+' current works',caption+' in this selection.',source);
 };
 const med=(group,key,title,base,field,hint)=>{
  const valid=base.filter(r=>metricNumber(r[field]));
  add(group,key,title,metricTime(metricMedian(valid.map(r=>r[field]))),valid.length+' of '+base.length+' timed',hint,valid,[],{field});
 };
 const observation=(group,key,title,kind,field,hint)=>{
  const matches=rows.flatMap(r=>r.observations.filter(a=>a.kind===kind)),ids=new Set(matches.map(a=>a.event));
  const works=rows.filter(r=>r.observations.some(a=>ids.has(a.event)));
  const n=matches.length?field?metricSum(matches,a=>a[field]):matches.length:null;
  return add(group,key,title,field==='ms'?metricTime(n):field==='amount'?money(n):metricNum(n),matches.length?matches.length+' recorded':'Not observed',hint,works,[],{facts:matches});
 };
 const measured=(group,key,title,field,hint)=>{
  const available=real.filter(t=>metricCount(t[field]));
  const n=available.length?metricSum(available,t=>t[field]):null;
  add(group,key,title,metricNum(n),available.length+' measured turns',hint,[],available.filter(t=>t[field]>0),{field});
  return n;
 };
 const timed=verified.filter(r=>metricNumber(r.start)&&metricNumber(r.end));
 const beginning=timed.reduce((n,r)=>Math.min(n,r.start),Infinity),end=metricPeak(timed.map(r=>r.end));
 add('Quality','verified','Verified work',active.length?verified.length+' / '+active.length:'—','Independent checks','Current verified work divided by started work, excluding withdrawn and replaced requirements. A check is not acceptance.',active);
 add('Quality','first','First-pass success',metricPercent(first.length,verified.length),first.length+' of '+verified.length+' verified','One submission on the current revision and no returned issue. Failed tool calls are tracked separately.',verified);
 med('Timing','delivery','Median delivery',verified,'deliveryMs','From start of the current revision to a valid independent check. Includes waits.');
 med('Timing','review','Median review',verified,'reviewMs','From the last submission to its independent check, including the review queue.');
 med('Timing','firstResult','First result',active,'firstMs','Median from the start of this revision to the first submission. A submission is not proof.');
 add('Timing','elapsed','Elapsed',metricTime(timed.length?end-beginning:null),timed.length+' timed results','First start to last check across verified work. Parallel work is not added twice.',timed);
 const done=turns.filter(t=>metricNumber(t.duration));
 add('Timing','active','Active time',metricTime(done.length?metricSpan(done.map(t=>[t.startedAt,t.endedAt])):null),done.length+' closed turns','Union of observed intervals. No double counting parallel turns or counting time between them.',[],done);
 const blocked=active.filter(r=>metricNumber(r.blockedMs)&&r.blockedMs>0);
 add('Timing','block','Blocked time',metricTime(active.length?metricSum(blocked,r=>r.blockedMs):null),blocked.length+' affected works','Sum of blocked time per work, including open blockers. Overlap between different jobs is not elapsed time.',blocked,[],{field:'blockedMs'});
 const waiting=active.filter(r=>r.head?.op==='submit');
 add('Timing','queue','Awaiting review',active.length?metricNum(waiting.length):'—','Current queue','Submitted but not yet checked. Select a work item to see when and on which build.',waiting);
 observation('Timing','idle','Idle time','idle','ms','Only documented idle time with permitted work available. Gaps between sessions do not prove idleness.');
 med('Timing','forecast','Forecast error',verified,'forecastErrorMs','Median absolute error of the original duration estimate for an individual work item. No estimate means no sample.');
 add('Autonomy','autonomy','Autonomous delivery',metricPercent(alone.length,known.length),known.length+' of '+verified.length+' assessed','Verified work with a documented assessment, or one recorded input and no further prompt across covered architect turns. An unanswered question or a gap is not proof. Unassessed work is excluded.',verified,verified.flatMap(r=>r.turns.filter(t=>!t.child)));
 observation('Autonomy','interventions','Owner interventions','intervention',null,'Confirmed forced interventions only. A clarification is not an intervention; absence of evidence is not zero.');
 measured('Autonomy','nudges','Continuation prompts','nudges','Explicit short prompts to continue in the visible turns. These are signals, not necessarily corrections.');
 measured('Autonomy','autoContinuations','Automatic continuations','autoContinuations','Plan notices marked as continuations while an answer was stopping. Counted apart from plan reminders; an observed notice is not proof the stop was a defect.');
 measured('Autonomy','ownerAborts','Owner cancellations','ownerAborts','A user cancellation can be intentional. It is not automatically a failure.');
 observation('Autonomy','ownerTime','Owner time','ownerTime','ms','Documented time spent by the owner. Time waiting for a response is not time spent by a person.');
 const questions=active.filter(r=>r.questions);
 add('Autonomy','questions','Owner questions',active.length?metricNum(metricSum(questions,r=>r.questions)):'—',questions.length+' works','Recorded questions connected to blockers. These may be necessary decisions, not forced intervention.',questions);
 measured('Autonomy','workspaceReminders','Plan reminders','workspaceReminders','Restored conditions and older work notices, excluding separately marked automatic continuations. A notice is not a new owner request.');
 measured('Autonomy','asks','Clarification calls','asks','Calls to ask the owner, separate from recorded blockers. A question may be justified.');
 observation('Autonomy','early','Premature stops','earlyStop',null,'Confirmed stops with authorised work still available. A pause alone does not establish a defect.');
 observation('Autonomy','forgotten','Forgotten tasks','forgotten',null,'Requires a documented omission. Waiting, withdrawal and a missing owner decision do not qualify.');
 const open=active.filter(r=>['start','progress','resume','revision'].includes(r.head?.op)&&!r.stale&&!r.conflict);
 const ended=open.filter(r=>r.turns.some(t=>t.reason==='completed'&&t.matched.includes(r.head)));
 add('Autonomy','unfinished','Still open after turn',real.length?metricNum(ended.length):'—','Check the latest step','A normal turn ended with this work still active. The next step may be waiting or delegated. This is a signal, not a confirmed premature stop.',ended,ended.flatMap(r=>r.turns));
 const stale=open.filter(r=>now-Date.parse(r.head.at)>86400000);
 add('Autonomy','aging','No update in 24h',active.length?metricNum(stale.length):'—','Active work only','Active work with no journal update for 24 hours. Age alone is not evidence that it was forgotten.',stale);
 const paused=active.filter(r=>r.head?.op==='pause');
 add('Autonomy','pauses','Unresolved pauses',active.length?metricNum(paused.length):'—','Inspect before acting','Currently interrupted work with no continuation. Not proof it was forgotten.',paused);
 const interrupted=active.filter(r=>r.currentEvents.some(e=>e.op==='pause'));
 const resumed=interrupted.filter(r=>{
  const paused=r.currentEvents.findLastIndex(e=>e.op==='pause');
  return r.head&&!r.conflict&&r.currentEvents.slice(paused+1).some(e=>e.op==='resume');
 });
 add('Autonomy','recovery','Recovery rate',metricPercent(resumed.length,interrupted.length),resumed.length+' of '+interrupted.length+' interrupted','Interrupted works explicitly resumed after a pause on this version. Does not certify semantic recovery after a summary.',interrupted);
 const needs=active.filter(r=>r.issues>0);
 add('Quality','issues','Review issues',active.length?metricNum(metricSum(needs,r=>r.issues)):'—',needs.length+' works returned','All returns by an independent tester on the current revision.',needs);
 counted('reopened','Reopened work',r=>r.reopens>0).formula='New revisions after a previous check. A changed requirement does not imply a defect.';
 counted('stale','Needs review',r=>r.stale||r.conflict);
 observation('Quality','escaped','Escaped defects','escapedDefect',null,'A later defect explicitly linked to an earlier check. A revision or an issue before a check is not a missed defect.');
 const manual=new Map((plan.events??[]).map(e=>[e.id,e.work]));
 const intents=new Set(state.nodes.filter(n=>n.intent).map(n=>n.record?.work??manual.get(n.id)));
 const planned=active.filter(r=>intents.has(r.work));
 add('Harness','priorPlan','Plan coverage',metricPercent(planned.length,active.length),planned.length+' of '+active.length+' started','Started work with a matching recorded intention. Not every small action requires a plan. This measures a process, not quality.',active);
 const reqs=new Map();for(const r of active){if(!reqs.has(r.requirement))reqs.set(r.requirement,{seen:new Set(),checked:false});
  if(r.verified){const v=reqs.get(r.requirement);v.checked=true;for(const o of r.head?.observations??[])v.seen.add(o.criterionId)}
 }
 const requirements=[...book.requirements.values()].filter(r=>book.reqIds.has(r.id)&&!book.links.get(r.id)?.inactive);
 let total=0,passed=0,missing=0,proven=0;
 for(const r of requirements){const seen=reqs.get(r.id);if(seen?.checked)proven++;
  if(!r.criteria?.length)missing++;else{total+=r.criteria.length;passed+=r.criteria.filter(c=>seen?.seen.has(c.id)).length}
 }
 add('Quality','proof','Verified requirements',metricPercent(proven,requirements.length),proven+' of '+requirements.length+' requirements','Distinct active requirements with a current independent check. A requirement without work still counts in the full project.',active,[],{requirements});
 add('Quality','coverage','Evidence coverage',metricPercent(passed,total),passed+' of '+total+' criteria','Distinct criteria with a matching observation for this version. Requirements without criteria are separate.',active,[],{requirements});
 add('Quality','noCriteria','Missing criteria',requirements.length?metricNum(missing):'—','Requirements','Requirements with no recorded criteria. No observations are inferred.',[],[],{requirements:requirements.filter(r=>!r.criteria?.length)});
// @include economy
 return {cards,summary};
}
