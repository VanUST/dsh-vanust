// @include outcomes
// @include accounting
// @include indicators
// @include compare

// The active view is local to this mounted project. Its filters never cross a
// session switch or an export. Labels and data from the workspace are text.
const metricChoice={scope:'',days:'all',topic:'',risk:'',group:'Quality',trend:'delivery',before:'',after:''};
let metricCards=new Map(),metricTimer,metricPrices;
function metricTrace(key){
 const c=metricCards.get(key);
 if(!c)return '<p>This selection changed. Open the measure again.</p>';
 const turnEntry = t => {
  const label=(sessionRows.get(t.id)?.title||compactId(t.id))+' · Turn '+t.turn;
  const routes=t.routes.map(r=>r.model+(r.effort?' / '+r.effort:'')).join(', ');
  const tokens=metricNumber(t.tokens)?metricNum(t.tokens)+' tokens':'Tokens unknown';
  const status=metricCount(t[c.field])?' · '+c.title+': '+t[c.field]:'';
  const cost=metricNumber(t.cost)?metricMoney(t.cost,metricPrices):'';
  return entry(label,[t.role,routes,metricTime(t.duration),tokens,cost,t.phase].filter(Boolean).join(' · ')+status,'activity',t.id,icon('sessions'));
 };
 const workEntry=r=>{
  const id=r.head?.id??r.events.find(e=>e.op==='start')?.id;
  const value=c.field?.endsWith('Ms')?metricTime(r[c.field]):r.verified?'Checked':r.conflict?'Conflict':r.stale?'Needs review':r.head?.op;
  const details=[r.work,r.requirement,value];
  if(c.key==='resultTokens')details.push(metricNum(r.tokens)+' tokens');
  if(c.key==='resultCost')details.push(metricMoney(r.cost,metricPrices));
  if(c.key==='autonomy')details.push(r.autonomy===null?'Not assessed':r.autonomy?'No additional prompt':'Assisted');
  if(c.key==='first')details.push(r.firstPass?'First pass':'Returned or resubmitted');
  return '<div class="mTrace">'+entry(r.title,details.filter(Boolean).join(' · '),'goto',id,icon('flow'))+
   '<details><summary>Events · '+r.events.length+'</summary>'+paged('events:'+r.work,r.events,e=>eventRow(get(e.id)),16)+'</details></div>';
 };
 const reqs=c.requirements??[];
 const links=reqs.length?section('Requirements · '+reqs.length,paged('metricReq',reqs,r=>entry(r.title,r.id+' · '+requirementStatus(byId.get(r.id)),'requirement',r.id,icon('req')))):'';
 const works=c.rows.length?section('Work · '+c.rows.length,paged('metricWork',c.rows,workEntry,12)):'';
 const activity=c.turns.length?section('Turns · '+c.turns.length,paged('metricTurn',c.turns,turnEntry,20)):'';
 const facts=c.facts?.length?section('Observations',paged('metricObs',c.facts,a=>entry(a.kind,a.source,'goto',a.event,icon('test')))):'';
 return '<div class="mRead"><strong>'+esc(c.value)+'</strong><span>'+esc(c.note)+'</span></div><p class="mExplain">'+esc(c.formula)+'</p>'+
  (facts+links+works+activity||'<p class="mMuted">No matching records in this selection.</p>');
}
function metricCard(c,compact=false){
 return button('metric','<span>'+esc(c.title)+'</span><strong'+(c.value==='—'?' class="mMuted"':'')+'>'+esc(c.value)+'</strong><small>'+esc(c.note)+'</small>'+icon('right',14),c.key,compact?'mLine':'mKpi');
}
function metricOutcome(report,rows){
 const total=rows.length;
 const labels=['Verified','Awaiting review','In progress','Needs attention','Inactive'];
 const sets=labels.map(()=>[]);
 for(const row of rows){
  const i=row.inactive?4:row.verified?0:row.conflict||row.stale||['blocked','issue','question','pause'].includes(row.head?.op)?3:row.head?.op==='submit'?1:2;
  sets[i].push(row);
 }
 const strip=sets.map((list,i)=>'<i class="mTone'+i+'" style="width:'+(total?list.length/total*100:0).toFixed(3)+'%"></i>').join('');
 const legend=sets.map((list,i)=>{
  const key='status'+i;
  report.cards.set(key,{key,title:labels[i],value:metricNum(list.length),note:'of '+total+' started',rows:list,turns:[],formula:'Latest state per started work. Inactive work is excluded from delivery and success rates.'});
  return button('metric','<i class="mTone'+i+'"></i><span>'+labels[i]+'</span><b>'+list.length+'</b>'+icon('right',14),key,'mLegend');
 }).join('');
 return '<section class="mPanel"><div class="mSectionHead"><h2>Work status</h2><span>'+total+' started</span></div><div class="mStrip" aria-hidden="true">'+strip+'</div>'+legend+'</section>';
}
function metricDetails(report,rows,turns,book,choose){
 const names=['Quality','Autonomy','Timing','Cost','Agents','Harness','Versions','Data'];
 const controls=names.map(name=>button('metricGroup',name,name,'','aria-pressed="'+(choose.group===name)+'"')).join('');
 const listings=[...report.cards.values()].filter(c=>c.group===choose.group&&!['verified','first','delivery','review','resultCost','autonomy'].includes(c.key));
 let intro='';
 if(choose.group==='Versions')intro=metricComparison(report,rows,book,choose);
 if(choose.group==='Agents')intro=metricAgents(report,rows,turns,book);
 if(choose.group==='Data')intro='<p class="mMuted">DSH supplies up to 32 recent turns per session. Unlinked or shared turns stay in the project view, outside individual work totals. '+
  'Unknown does not mean zero. Recorded feedback or defects are observations, not estimates.</p>';
 if(choose.group==='Timing')intro='<details class="mForecast"><summary>Project forecast · all work</summary>'+forecastSummary({})+'</details>';
 if(choose.group==='Cost')intro='<p class="mMuted">Model rates per million tokens from the current plan. Costs here cover visible calls only. Summary shows the full session counters. ≥ marks partial sums.</p>';
 if(choose.group==='Autonomy')intro='<p class="mMuted">A question can be a necessary decision. A short “continue” is a signal, not proof of forced intervention.</p>';
 if(choose.group==='Harness')intro='<p class="mMuted">Tool failures and context load are automatic signals. A successful turn alone does not establish instruction compliance.</p>';
 return '<section class="mLower"><div class="mGroups" role="group" aria-label="Metric category">'+controls+'</div><h2 class="sr">'+choose.group+'</h2>'+intro+
  (listings.length?'<div class="mGrid">'+listings.map(c=>metricCard(c,true)).join('')+'</div>':'')+'</section>';
}
function metricBody(){
 if(graphError||requirementError)return '<h1>Harness metrics</h1><p role="alert">'+esc(graphError||requirementError)+'</p>';
 const now=Date.now(),book=metricLedger(state,plan,live,now),choose=metricChoice;
 const {rows,turns,scope,scopes,groups,risks,start,broad}=metricFilters(book,choose,now);
 const report=metricReport(book,rows,turns,now),s=report.summary;
 metricCards=report.cards;metricPrices=book.rates;
 const options=list=>[...list].sort().map(v=>[v,v]);
 const selectors=metricSelect('scope','Scope',[['','Whole project'],...scopes.map(g=>[g.id,g.title||g.id])],choose.scope)+
  metricSelect('days','Started',[['all','All time'],['7','Last 7 days'],['30','Last 30 days'],['90','Last 90 days']],choose.days)+
  metricSelect('topic','Topic',[['','All topics'],...options(groups)],choose.topic)+
  (risks.size?metricSelect('risk','Risk',[['','All levels'],...options(risks)],choose.risk):'');
 const figures=['verified','first','delivery','review','resultCost','autonomy'].map(k=>metricCard(report.cards.get(k))).join('');
 const window=turns.filter(t=>t.measured).length;
 const flags=[(broad&&!start?window+' of '+book.totalTurns+' measured turns':window+' measured turns'),
  !book.rates?'No rates':null,!live.size?'No session data':null,
  book.unknownSessions&&broad?book.unknownSessions+' sessions missing':null,
  broad&&turns.some(t=>t.shared)?turns.filter(t=>t.shared).length+' shared turns':null].filter(Boolean);
 const header='<div class="mHeader"><div><h1>Harness metrics</h1><p id="metricScopeNote" aria-live="polite">'+rows.length+' work items started'+(scope?' · '+scope.steps.length+' steps in scope':'')+' · '+s.verified.length+' independently checked</p></div><div class="mControls">'+selectors+'</div></div>';
 const status='<div class="mData">'+icon('clock',15)+'<span>'+esc(flags.join(' · '))+'</span>'+button('metricGroup','Data quality '+icon('right',14),'Data','mInfo')+'</div>';
 const empty=!rows.length?'<p class="mEmpty">No work started in this selection. '+(turns.length?'Session activity is still available.':'Change filters or start a recorded work item.')+'</p>':'';
 return '<div class="mPage">'+header+empty+'<div class="mTop">'+figures+'</div>'+status+'<div class="mVisual">'+metricTimeline(report,rows,book,choose)+metricOutcome(report,rows)+'</div>'+metricDetails(report,rows,turns,book,choose)+'</div>';
}
function renderMetrics(reset=false,refresh=false){
 const area=$('insights');if(area.hidden)return;
 const top=area.scrollTop,focused=document.activeElement,within=area.contains(focused);
 const open=area.querySelector('.mForecast')?.open;
 const focusName=focused?.dataset?.act,focusValue=focused?.dataset?.val;
 try{
  const html=metricBody();
  if(refresh)refreshContent(area,html);else area.innerHTML=html;
 }catch{metricCards.clear();area.innerHTML='<h1>Harness metrics</h1><p role="alert">Could not read the metric sources. Check project data.</p>'}
 if(!refresh&&open&&area.querySelector('.mForecast'))area.querySelector('.mForecast').open=true;
 if(within&&!focused.isConnected){
  const target=focused.id?$(focused.id):[...area.querySelectorAll('button')].find(b=>b.dataset.act===focusName&&b.dataset.val===focusValue);
  target?.focus({preventScroll:true});
 }
 area.scrollTop=reset?0:top;
}
function scheduleMetrics(){
 if($('insights').hidden||metricTimer)return;
 metricTimer=setTimeout(()=>{metricTimer=null;if(!drawer.open)renderMetrics(false,true)},320);
}
$('insights').addEventListener('change',e=>{
 const key=e.target.dataset.filter;
 if(!['scope','days','topic','risk','before','after'].includes(key))return;
 metricChoice[key]=e.target.value;renderMetrics(!['before','after'].includes(key));
});
drawer.addEventListener('close',()=>scheduleMetrics());
