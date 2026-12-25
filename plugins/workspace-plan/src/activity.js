// Runtime facts are read-only. Keep turn activity separate from plan events:
// a finished model turn is not a finished task or a successful check.
let live=new Map(),sessionRows=new Map(),agentIds=new Set();
function installActivity(data){
 live=new Map((data?.records??[]).map(r=>[r.id,r]));
 sessionRows=new Map(state.sessions.map(([id,title,,status])=>[id,{id,title,status:badgeNames.get(status)??status}]));
 agentIds=new Set(Object.keys(people).filter(id=>ordered().some(n=>n.actor===id)));
 // Allocate collisions in ID order, not session arrival or graph order.
 [...live.keys()].sort().forEach(compactId);
 for(const a of live.values()){
  const original=sessionRows.get(a.id);
  const title=(original?.status==='From journal'?a.title:null)||original?.title||a.title||(a.child?'Subagent':'Chat')+' · '+compactId(a.id);
  sessionRows.set(a.id,{id:a.id,title,status:a.running?'Running':'DSH'});
  if(a.child)agentIds.add(a.id);
 }
 $('sessions').disabled=sessionRows.size===0;
 $('people').disabled=agentIds.size===0;
 $('sessions').innerHTML=icon('sessions')+'Sessions · '+sessionRows.size;
 $('people').innerHTML=icon('people')+'Agents · '+agentIds.size;
 if(drawer.open&&activePanel?.type==='projectSummary'){
  // Leave the selected work, scroll and keyboard focus intact on a new turn.
  for(const [id,html] of Object.entries(summaryParts())){
   if($(id).innerHTML!==html)$(id).innerHTML=html;
  }
 }
 if(drawer.open&&['sessions','people','activity'].includes(activePanel?.type)){
  const {type,v}=activePanel,scroll=drawer.scrollTop;
  const focused=document.activeElement,act=focused?.dataset?.act,val=focused?.dataset?.val;
  panel(type,v,true);drawer.scrollTop=scroll;
  if(act)[...drawer.querySelectorAll('button')].find(b=>b.dataset.act===act&&b.dataset.val===val)?.focus({preventScroll:true});
 }
}
function displayTime(ms){return new Date(ms).toLocaleString('en-GB',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'})}
const endLabels=new Map([['completed','Completed'],['aborted','Stopped'],['blocked','Blocked'],['error','Error'],['interrupted','Interrupted'],['max-tokens','Token limit'],['forked','Forked']]);
function routeCaption(r){return esc(r.provider||'Unknown provider')+' / '+routeLabels(r.model,r.effort)}
function attemptDetails(t){
 if(!t.attempts)return '';
 const previous=t.previousAttempts??[];
 const omitted=t.attempts-previous.length-1;
 const captions=previous.map((r,i)=>'#'+(i+omitted+1)+': '+(r?routeCaption(r):'route unknown'));
 captions.push('Last: '+(t.lastAttempt?routeCaption(t.lastAttempt):'route unknown'));
 if(omitted>0)captions.unshift('Earlier attempts outside window: '+omitted);
 return '<p>Attempts without reply: '+esc(t.attempts)+'<br>'+captions.join('<br>')+'</p>';
}
function renderTurn(t){
 const done=t.endedAt!=null;
 const elapsed=done&&t.endedAt>=t.startedAt?' · '+((t.endedAt-t.startedAt)/1000).toLocaleString('en-GB')+' s':'';
 const status=done?(endLabels.get(t.reason)||'Turn ended'):'No end recorded';
 const known=t.totalTokens==null?'Token usage unknown':'Tokens: '+t.totalTokens.toLocaleString('en-GB');
 const routes=t.routes.map(r=>'<p><strong>'+routeCaption(r)+'</strong><br>Replies recorded: '+esc(r.calls)+'</p>').join('');
 return section('Turn '+t.turn+' · '+status,'<small>'+displayTime(t.startedAt)+elapsed+'</small>'+
  (t.truncated?'<p>Showing the last four route changes.</p>':'')+
  (routes||'<p>No model reply recorded.</p>')+
  attemptDetails(t)+
  '<small>'+known+(t.attempts&&t.totalTokens!=null?' · recorded replies only':'')+'</small>');
}
function matchingEvents(id){return state.nodes.filter(n=>n.sid===id||n.actor===id)}
function sessionItem(id){
 const record=sessionRows.get(id),a=live.get(id),count=matchingEvents(id).length;
 const suffix=a?.activity?(' · turns: '+a.activity.count):a?' · no turn data':'';
 const extra=a?.child?'Subagent · ':'';
 const last=a?.activity?.turns?.at(-1)?.routes?.at(-1);
 const hint=last?' · '+(last.provider||'Unknown provider'):'';
 return entry(record.title,extra+record.status+suffix+' · events: '+count+hint,'activity',id,icon(a?.child?'people':'sessions'),false,last);
}
function sessionPanel(id){
 const record=sessionRows.get(id),a=live.get(id),v=a?.activity;
 if(!record)return '<p>Session is no longer available in this workspace.</p>';
 const linked=matchingEvents(id),kids=[...live.values()].filter(r=>r.parentId===id);
 let html=section(record.title,'<p class="mono">'+esc(id)+'</p>'+
  '<p>'+esc(a?.child?'Subagent':'Session')+(v?.role?' · '+esc(v.role):'')+' · '+esc(record.status)+'</p>'+
  (v?'<p>Created '+displayTime(v.createdAt)+' · turns: '+v.count+'</p>':'')+
  (a?.parentId&&sessionRows.has(a.parentId)?button('activity',icon('left')+'Parent session',a.parentId):''));
 if(linked.length)html+=section('Plan events',linked.map(n=>eventRow(n)).join('')+
  row(button('highlightSession','Highlight on timeline',id)));
 else html+='<p>No plan events linked to this session.</p>';
 if(kids.length)html+=section('Subagents',kids.map(k=>sessionItem(k.id)).join(''));
 if(!v)return html+'<p>DSH metadata unavailable. Model and usage unknown.</p>';
 if(!v.count)return html+'<p>No turns yet.</p>';
 html+='<p>This is session activity, not proof a requirement is met.</p>';
 if(v.count>v.turns.length)html+='<p>Showing the last '+v.turns.length+' of '+v.count+' turns. Full history is in DSH.</p>';
 return html+v.turns.slice().reverse().map(renderTurn).join('');
}
// Only intervals with both endpoints contribute. Idle gaps do not count;
// parallel parent and child turns share the same wall-clock time.
function elapsedText(ms){
 const s=Math.floor(ms/1000),m=Math.floor(s/60),h=Math.floor(m/60);
 if(ms>0&&!s)return 'less than a second';
 return [h?h+' h':'',m%60?m%60+' min':'',s%60||!s?s%60+' s':''].filter(Boolean).join(' ');
}
function forecastSummary(metrics){
 const show=text=>section('Schedule forecast',text);
 const estimates=plan.forecasts;
 if(estimates===undefined||Array.isArray(estimates)&&!estimates.length)return show('<p>No completion date has been estimated yet.</p>');
 const stamp=value=>{
  if(typeof value!=='string'||!/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)$/.test(value))return NaN;
  const day=value.slice(0,10);
  return Number.isFinite(Date.parse(day))&&new Date(day).toISOString().startsWith(day)?Date.parse(value):NaN;
 };
 const rows=Array.isArray(estimates)?estimates.map(f=>({at:stamp(f?.at),start:stamp(f?.earliest),end:stamp(f?.latest),reason:f?.reason})).sort((a,b)=>a.at-b.at):[];
 if(!rows.length||rows.some((r,i)=>!Number.isFinite(r.at)||!(r.start<=r.end)||r.at===rows[i-1]?.at||typeof r.reason!=='string'||!r.reason.trim())){
  return show('<p>Check the dates, time zone and reason in forecasts. Forecast times must not repeat.</p>');
 }
 const format=new Intl.DateTimeFormat('en-GB',{dateStyle:'short',timeStyle:'short',timeZone:'UTC'});
 const range=(label,r)=>'<p>'+label+' · '+format.format(r.at)+'<br><strong><span style="white-space:nowrap">'+format.format(r.start)+'</span> — <span style="white-space:nowrap">'+format.format(r.end)+'</span></strong></p>';
 const current=rows.at(-1),previous=rows.at(-2);
 const stampLabel=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'UTC'});
 metrics.finish=stampLabel.formatRange(current.start,current.end);
 const shift=ms=>ms===0?'unchanged':(ms>0?'later by ':'earlier by ')+(ms%86400000===0?(Math.abs(ms)/86400000).toLocaleString('en-GB',{style:'unit',unit:'day',unitDisplay:'long'}):elapsedText(Math.abs(ms)));
 let text='<small>Estimates from the plan, not a hard deadline. Times in UTC.</small>'+range('Current',current);
 if(previous){
  const start=current.start-previous.start,end=current.end-previous.end;
  text+=range('Previous',previous)+'<p>'+(start===end?'Both dates: '+shift(start):'Range start: '+shift(start)+'. End: '+shift(end))+'.</p>';
 }
 return show(text+'<p class="handoff"><strong>Reason:</strong> '+esc(current.reason)+'</p>');
}
function costSummary(metrics){
 const show=text=>section('Cost',text);
 const budget=plan.budget,valid=n=>Number.isFinite(n)&&n>=0;
 if(budget===undefined){metrics.budget='No rates set';return show('<p>No rates or spending limit set.</p>')}
 const {currency,limit,rates}=budget??{};
 const key=r=>JSON.stringify([r.provider,r.model]),prices=new Map();
 if(typeof currency!=='string'||!/^[A-Z]{3}$/.test(currency)||limit!==undefined&&!valid(limit)||!Array.isArray(rates)){
  return show('<p>Cost unknown. Check the currency, limit and rates in the plan.</p>');
 }
 for(const r of rates){
  if(![r?.provider,r?.model].every(v=>typeof v==='string'&&v.trim())||!valid(r.input)||!valid(r.output)||
     r.cacheRead!==undefined&&!valid(r.cacheRead)||r.cacheWrite!==undefined&&!valid(r.cacheWrite)||prices.has(key(r))){
   return show('<p>Cost unknown. Check prices and duplicate rates for the same model and provider.</p>');
  }
  prices.set(key(r),r);
 }
 // Compare decimal prices before rounding: 0.1 + 0.2 must not exceed 0.3.
 const gaps=new Set();
 let amount=0n,scale=0,priced=false,missing=0,unrated=0,unavailable=0;
 function units(value,perMillion=false){
  const [mantissa,exponent]=value.toExponential().split('e'),digits=mantissa.replace('.','');
  const places=digits.length-1-Number(exponent)+(perMillion?6:0);
  if(places>scale){amount*=10n**BigInt(places-scale);scale=places}
  return BigInt(digits)*10n**BigInt(scale-places);
 }
 for(const {activity:v} of live.values()){
  if(!Array.isArray(v?.costs)||!v.replies||!v.summaries){unavailable++;continue}
  let left=v.replies.calls+v.summaries.calls;
  for(const r of v.costs){
   left-=r.calls;
   const rate=prices.get(key(r));
   if(!rate){unrated+=r.calls;continue}
   if(!r.input&&!r.output&&!r.cacheRead&&!r.cacheWrite)priced=true;
   for(const field of ['input','output','cacheRead','cacheWrite']){
    if(!r[field])continue;
    if(rate[field]===undefined){gaps.add(field==='cacheRead'?'cache read':'cache write');continue}
    const price=units(rate[field],true);
    amount+=BigInt(r[field])*price;priced=true;
   }
  }
  missing+=left;
 }
 const cap=limit===undefined?null:units(limit);
 const format=new Intl.NumberFormat('en-GB',{maximumSignificantDigits:15});
 const money=n=>format.format(n+'e-'+scale)+' '+currency;
 const partial=unavailable||missing||unrated||gaps.size;
 if(priced)metrics.cost=(partial?'At least ':'')+money(amount);
 metrics.budget=cap===null?'No spending limit':!priced||partial?'Limit: '+money(cap):amount>cap?'Over limit: '+money(amount-cap):'Remaining: '+money(cap-amount);
 metrics.over=cap!==null&&priced&&amount>=cap;
 const details=[!rates.length?'No rates in the plan.':'',!live.size?'No DSH data.':'',unavailable?'Sessions without cost data: '+unavailable+'.':'',
  missing?'Calls without exact token or model breakdown: '+missing+'.':'',unrated?'Calls without a rate: '+unrated+'.':'',
  gaps.size?'No price for '+[...gaps].join(' and ')+'.':''].filter(Boolean).join(' ');
 let result='<div class="measure"><strong>'+(priced?(partial?'Estimate: at least ':'Estimate: ')+money(amount):'Cost unknown')+'</strong></div>';
 if(details)result+='<p>'+details+'</p>';
 if(cap===null)result+='<p>No spending limit set.</p>';
 else{
  result+='<p>Spending limit: <strong>'+money(cap)+'</strong><br>'+
   (!priced||partial?'Remaining budget unknown.':amount>cap?'Over limit: '+money(amount-cap):'Remaining: '+money(cap-amount))+'</p>';
  if(priced&&amount>=cap)result+='<p class="conflict">The estimate '+(amount>cap?'exceeds':'reaches')+' the limit. The owner decides whether to continue.</p>';
  result+='<small>The limit is a warning. It does not stop work.</small>';
 }
 return show(result+'<p><small>Estimate from plan rates per million tokens, not an invoice. Replies and summaries with a model call are included.</small></p>');
}
function runtimeSummary(metrics){
 const rows=[...live.values()],available=rows.filter(s=>s.activity),spans=[];
 if(!available.length)return section('Time and tokens','<p>Time and token usage are unavailable without DSH session data.</p>');
 let count=0,seen=0,total=0,attempts=0,known=0;
 const tally=()=>({tokens:0,calls:0,missing:0}),replies=tally(),summaries=tally();
 for(const {activity:v} of available){
  count+=v.count;seen+=v.turns.length;
  for(const t of v.turns){
   if(!Number.isSafeInteger(t.startedAt)||!Number.isSafeInteger(t.endedAt)||t.endedAt<t.startedAt)continue;
   spans.push([t.startedAt,t.endedAt]);total+=t.endedAt-t.startedAt;
  }
  if(!v.replies||!v.summaries)continue;
  known++;attempts+=v.attempts;
  for(const [a,b] of [[replies,v.replies],[summaries,v.summaries]]){
   a.tokens+=b.tokens;a.calls+=b.calls;a.missing+=b.missing;
  }
 }
 let elapsed=0,right=-Infinity;
 for(const [start,end] of spans.sort((a,b)=>a[0]-b[0])){
  elapsed+=Math.max(0,end-Math.max(right,start));right=Math.max(right,end);
 }
 if(spans.length)metrics.time=elapsedText(elapsed);
 metrics.coverage=spans.length+' of '+count+' recorded turns';
 const sum=replies.tokens+summaries.tokens;
 const calls=replies.calls+summaries.calls,missing=replies.missing+summaries.missing;
 if(known&&calls>missing&&Number.isSafeInteger(replies.tokens)&&Number.isSafeInteger(summaries.tokens)&&Number.isSafeInteger(sum)){
  const incomplete=missing||known<rows.length;
  metrics.tokens=(incomplete?'At least ':'')+sum.toLocaleString('en-GB');
  metrics.tokenNote='Replies + summaries';
 }
 const time=spans.length?'<div class="measure"><strong>'+elapsedText(elapsed)+'</strong> without overlap<br><small>Sum of durations: '+elapsedText(total)+'</small></div>':'<p>No turns with a known duration.</p>';
 const tokens=b=>{
  if(!b.calls||b.missing===b.calls||!Number.isSafeInteger(b.tokens))return 'no data';
  return (b.missing?'at least ':'')+b.tokens.toLocaleString('en-GB');
 };
 return section('Turn time',time+'<p>Sessions with data: '+available.length+' of '+rows.length+'. Turns included: '+spans.length+' of '+count+'.</p>'+
   (seen<count?'<p>Showing the last eight turns per session. Earlier turns outside the window: '+(count-seen)+'.</p>':'')+
   (seen>spans.length?'<p>Without exact bounds: '+(seen-spans.length)+'. Their time is excluded.</p>':'')+
   '<small>Gaps between turns are excluded. Waiting within a turn counts toward its duration.</small>')+
  section('Token usage',known?'<p>Replies: <strong>'+tokens(replies)+'</strong><br>Summaries: <strong>'+tokens(summaries)+'</strong></p>'+
   '<p>DSH session history included: '+known+' of '+rows.length+'. Replies recorded: '+replies.calls+', summaries: '+summaries.calls+'.</p>'+
   (replies.missing+summaries.missing?'<p>Without exact usage: '+(replies.missing+summaries.missing)+'.</p>':'')+
   '<small>Cache included. Attempts without a reply ('+attempts+') are not added.</small>':'<p>No aggregate counters in this data version.</p>');
}
// The headline figures and the expanded breakdown use the same validated totals.
function summaryParts(){
 const m={},schedule=forecastSummary(m),runtimeCost=costSummary(m),runtimeTime=runtimeSummary(m);
 const metric=(label,value,note,cls='')=>'<div class="metric '+cls+'"><dt>'+esc(label)+'</dt><dd'+(value?'':' class="missing"')+'>'+esc(value||'—')+(note?'<small>'+esc(note)+'</small>':'')+'</dd></div>';
 const runtimeFigures=metric('Active time',m.time,m.coverage||'No recorded durations')+
  metric('Tokens',m.tokens,m.tokenNote||'No usage data')+
  metric('Estimated cost',m.cost,m.budget||'Check plan rates',m.over?'attention':'')+
  metric('Estimated finish',m.finish,m.finish?'UTC · Not a deadline':'No forecast', 'finish');
 return {runtimeFigures,runtimeCost,runtimeTime,schedule};
}
function projectSummary(){
 const parts=summaryParts();
 const figures='<dl class="metrics" id="runtimeFigures" aria-live="polite">'+parts.runtimeFigures+'</dl>';
 const breakdown='<div class="breakdown">'+[['runtimeCost','Cost and budget'],['schedule','Forecast history'],['runtimeTime','Time and token usage']].map(([key,title])=>
  '<details><summary>'+title+'</summary><div id="'+key+'">'+parts[key]+'</div></details>').join('')+'</div>';
 if(graphError)return section('History unavailable','<p>'+esc(graphError)+'</p>')+figures+breakdown;
 const groups=state.pending,withdrawn=groups.filter(g=>g[0].req.withdrawn).length;
 const flagged=groups.filter(g=>!g[0].req.withdrawn&&(g.length>1||g[0].stale||['blocked','issue'].includes(g[0].record.op)));
 const checks=state.checked,recent=checks.slice(-3).reverse(),latest=state.nodes.filter(n=>!n.future).at(-1);
 const count=(label,n,cls='')=>'<div class="'+cls+'"><dt>'+label+'</dt><dd>'+n+'</dd></div>';
 let result='<dl class="totals">'+count('Checked',checks.length,'done')+count('Open',groups.length-withdrawn)+count('Needs attention',flagged.length+state.questions.size,flagged.length||state.questions.size?'attention':'')+'</dl>'+figures;
 if(state.questions.size)result+=section('Owner questions',[...state.questions].map(n=>entry(n.note,n.title+' · To continue: '+n.record.next,'follow',n.id,icon('ask'))).join(''));
 result+=section('Recent activity',(!checks.length&&!groups.length?'<p>No work has been logged yet.</p>':'')+
  (withdrawn?'<p>Withdrawn: '+withdrawn+'.</p>':'')+
  (checks.length?recent.map(n=>entry(n.title,'Checked · '+n.record.build+' · '+clock(n.t),'follow',n.id,icon('check'))).join(''):'<small>Manual entries and completed turns do not count as independent checks.</small>')+
  (latest&&latest.record?.op!=='question'&&!recent.includes(latest)&&!flagged.slice(0,3).some(g=>g.includes(latest))?entry('Latest event',latest.title+' · '+status(latest),'follow',latest.id,icon('clock')):''));
 if(groups.length)result+=section('Open work',flagged.slice(0,3).map(g=>entry(g[0].title,g.length>1?'Conflict · options: '+g.length:status(g[0])+(!g[0].stale&&g[0].record.returnTo?' · Returned to session '+g[0].record.returnTo:'')+(g[0].note&&!g[0].stale?' · '+g[0].note.slice(0,140):''),'follow',g[0].id,icon('stop'))).join('')+
   row(button('pending','View open work · '+groups.length)));
 const planned=state.nodes.filter(n=>n.future&&!n.req?.withdrawn);
 result+=section('Planned steps',planned.length?planned.slice(0,3).map(n=>entry(n.title,clock(n.t)+(n.duration?' · estimate: '+elapsedText(n.duration*60000):''),'follow',n.id,icon('target'))).join('')+
  '<small>Plan dates, not confirmation of completion or the overall project deadline.</small>':'<p>No upcoming steps in the plan.</p>');
 return result+breakdown;
}
