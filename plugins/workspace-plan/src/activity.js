// Runtime facts are read-only. Keep turn activity separate from plan events:
// a finished model turn is not a finished task or a successful check.
let live=new Map(),sessionRows=new Map(),agentIds=new Set();
function installActivity(data,reloading=false){
 live=new Map((data?.records??[]).map(r=>[r.id,r]));
 if(!reloading&&!$('insights').hidden)scheduleMetrics();
 sessionRows=new Map(state.sessions.map(([id,title,,status])=>[id,{id,title,status:badgeNames.get(status)??status}]));
 agentIds=new Set(Object.keys(people));
 // Allocate collisions in ID order, not session arrival or graph order.
 [...live.keys()].sort().forEach(compactId);
 for(const a of live.values()){
  const original=sessionRows.get(a.id);
  const title=(original?.status==='From journal'?a.title:null)||original?.title||a.title||(a.child?'Subagent':'Chat')+' · '+compactId(a.id);
  sessionRows.set(a.id,{id:a.id,title,status:a.running?'Running':'DSH'});
  if(a.child)agentIds.add(a.id);
 }
 for(const [id,title,count] of [['sessions','Sessions',sessionRows.size],['people','Agents',agentIds.size]]){
  const element=$(id);
  if(element.disabled!==(count===0))element.disabled=!count;
  if(!element.firstChild)element.innerHTML=icon(id)+'<span></span>';
  setLabel(element.lastElementChild,title+' · '+count);
 }
 if(reloading)refreshContent($('home'),projectSummary());
 else if(!$('home').hasChildNodes())$('home').innerHTML=projectSummary();
 else{
  // Only runtime totals change between snapshots. Keep the work list, disclosures and focus.
  const {runtimeFigures,runtimeTime,runtimeCost}=summaryParts();
  for(const [id,html] of Object.entries({runtimeFigures,runtimeTime,runtimeCost})){
   refreshContent($(id),html);
  }
 }
 if(!reloading&&drawer.open&&['sessions','people','activity'].includes(activePanel?.type)){
  const {type,v}=activePanel;
  if(type==='activity'&&!sessionRows.has(v))closePanel();else panel(type,v,true,true);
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
// Compare individual worker turns. A shared ID shows reuse, not equal tasks or savings.
function workerTurn(a){
 const v=a?.activity,t=v?.turns?.at(-1);
 if(!a?.child||!t)return '';
 const mode=v.count>1?'Reused session':'First turn';
 const elapsed=t.endedAt>=t.startedAt?elapsedText(t.endedAt-t.startedAt):'No end recorded';
 const tokens=t.totalTokens==null?'Tokens unknown':t.totalTokens.toLocaleString('en-GB')+' tokens';
 return ' · '+mode+' · Last turn: '+elapsed+' · '+tokens+(t.attempts?' (replies only)':'');
}
function sessionItem(id){
 const record=sessionRows.get(id),a=live.get(id),count=matchingEvents(id).length;
 const suffix=a?.activity?(' · turns: '+a.activity.count):a?' · no turn data':'';
 const extra=a?.child?'Subagent · ':'';
 const last=a?.activity?.turns?.at(-1)?.routes?.at(-1);
 const hint=last?' · '+(last.provider||'Unknown provider'):'';
 return entry(record.title,extra+record.status+suffix+' · events: '+count+hint+workerTurn(a),'activity',id,icon(a?.child?'people':'sessions'),false,last);
}
function sessionPanel(id){
 const record=sessionRows.get(id),a=live.get(id),v=a?.activity;
 if(!record)return '<p>Session is no longer available in this workspace.</p>';
 const linked=matchingEvents(id),kids=[...live.values()].filter(r=>r.parentId===id);
 let html=section(record.title,'<p class="mono">'+esc(id)+'</p>'+
  '<p>'+esc(a?.child?'Subagent':'Session')+(v?.role?' · '+esc(v.role):'')+' · '+esc(record.status)+'</p>'+
  (v?'<p>Created '+displayTime(v.createdAt)+' · turns: '+v.count+esc(workerTurn(a))+'</p>':'')+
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
  if(rows.length>2)text+=range('Initial',rows[0]);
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
