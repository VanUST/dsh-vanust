// Dense comparisons, with a row or column opening the same trace as a figure.
function metricFilters(book,choose,now){
 const scopes=Array.isArray(plan.scopes)?plan.scopes.filter(g=>g&&typeof g.id==='string'&&Array.isArray(g.steps)):[];
 const scope=scopes.find(g=>g.id===choose.scope),allowed=scope?new Set(scope.steps.map(s=>s?.work)):null;
 const start=choose.days==='all'?0:now-Number(choose.days)*86400000;
 const groups=new Set(),risks=new Set();
 for(const row of book.rows){if(row.topic)groups.add(row.topic);if(row.risk)risks.add(row.risk)}
 if(!scope)choose.scope='';
 if(!groups.has(choose.topic))choose.topic='';if(!risks.has(choose.risk))choose.risk='';
 const broad=!scope&&!choose.topic&&!choose.risk;
 const rows=book.rows.filter(r=>(!allowed||allowed.has(r.work))&&(!choose.topic||r.topic===choose.topic)&&
  (!choose.risk||r.risk===choose.risk)&&(!start||(metricNumber(r.start)&&r.start>=start&&r.start<=now)));
 const work=new Set(rows.map(r=>r.work));
 const turns=book.turns.filter(t=>t.work?work.has(t.work):broad&&t.startedAt>=start&&t.startedAt<=now);
 book.reqIds=new Set(rows.map(r=>r.requirement));
 if(!start){
  if(broad)book.reqIds=new Set(book.requirements.keys());
  else for(const n of state.nodes)if(n.future&&n.req&&(!allowed||allowed.has(n.record?.work??n.id))&&
    (!choose.topic||n.req.path[0]===choose.topic)&&(!choose.risk||book.requirements.get(n.req.id)?.risk===choose.risk))book.reqIds.add(n.req.id);
 }
 book.links=requirementLinks([...book.requirements.values()],taskContexts(plan));
 return {rows,turns,start,scope,scopes,groups,risks,broad};
}
function metricSelect(id,label,choices,current){
 return '<label class="mSelect"><span>'+esc(label)+'</span><select id="m-'+id+'" data-filter="'+id+'">'+choices.map(([value,text])=>
  '<option value="'+esc(value)+'"'+(current===value?' selected':'')+'>'+esc(text)+'</option>').join('')+'</select></label>';
}
function metricTimeline(report,rows,book,choose){
 const names={delivery:'Delivery',first:'First pass',cost:'Cost'},mode=choose.trend;
 const timed=rows.filter(r=>metricNumber(r.start)&&!r.inactive).sort((a,b)=>a.start-b.start);
 const distinct=new Set(timed.map(r=>new Date(r.start).toISOString().slice(0,10)));
 const byWork=timed.length<=10&&distinct.size<2;
 const precision=distinct.size>12?7:10;
 const parts=byWork?timed.map(r=>[r.work,[r]]):[...metricGroups(timed,r=>new Date(r.start).toISOString().slice(0,precision))];
 const bars=parts.slice(-12).map(([label,group],i)=>{
  const s=metricSummary(group),n=s.verified.length,key='period-'+mode+'-'+label;
  const value=mode==='delivery'?s.delivery:mode==='cost'?s.price:n?s.first.length/n:null;
  const formatted=mode==='delivery'?metricTime(value):mode==='cost'?metricMoney(value,book.rates):metricPercent(s.first.length,n);
  report.cards.set(key,{key,title:label,value:formatted,note:n+' verified · '+group.length+' started',rows:group,
   formula:report.cards.get(mode==='cost'?'resultCost':mode).formula,turns:mode==='cost'?group.flatMap(r=>r.turns):[]});
  return {label,key,value,formatted};
 });
 const max=mode==='first'?1:Math.max(1,...bars.map(b=>b.value||0));
 return '<section class="mPanel mPlot"><div class="mSectionHead"><h2>Performance</h2><div class="choice" aria-label="Chart measure" role="group">'+
  Object.entries(names).map(([k,name])=>button('metricTrend',name,k,'','aria-pressed="'+(mode===k)+'"')).join('')+'</div></div>'+
  '<p class="mMuted">'+(mode==='delivery'?'Median time to check':mode==='first'?'Passed on first submission':'Mean cost per measured result')+
  (byWork?' · By work item':(precision===10?' · By start date':' · By start month')+' (UTC)')+(parts.length>12?' · Last 12 groups':'')+'</p>'+
  (bars.length?'<div class="mBars">'+bars.map(b=>button('metric','<span>'+esc(b.label)+'</span><i aria-hidden="true"><i style="width:'+((b.value||0)/max*100).toFixed(2)+'%"></i></i><b>'+esc(b.formatted)+'</b>',b.key,'mBar','title="'+esc(b.label)+'"')).join('')+'</div>':'<p class="mMuted">No starts in this selection.</p>')+'</section>';
}
function metricAgents(report,rows,turns,book){
 const groups=new Map();
 function group(role,provider,model,effort){
  const parts=[role||'Unknown role',provider||'Unknown provider',model||'Unknown model',effort||'—'];
  const key=JSON.stringify(parts);
  if(!groups.has(key))groups.set(key,{parts,rows:new Set(),turns:new Set(),routes:[],results:new Set(),issues:0,returns:0});
  return groups.get(key);
 }
 for(const r of rows){
  if(r.inactive)continue;
  const last=r.currentEvents.findLast(e=>e.op==='submit');
  const returned=new Set(r.currentEvents.filter(e=>e.op==='issue').map(e=>e.parents[0]));
  for(const e of r.currentEvents){
   if(!e.agent)continue;
   const {role,provider,model,effort}=e.agent,g=group(role,provider,model,effort);
   g.rows.add(r);if(e===last&&r.verified)g.results.add(r);if(e.op==='issue')g.issues++;
   if(returned.has(e.id))g.returns++;
  }
 }
 for(const turn of turns)for(const route of turn.routes){
  const g=group(turn.role,route.provider,route.model,route.effort);
  g.turns.add(turn);g.routes.push(route);if(turn.work)g.rows.add(book.byWork.get(turn.work));
 }
 const lines=[...groups.values()].sort((a,b)=>b.rows.size-a.rows.size||b.turns.size-a.turns.size);
 const line=(g,i)=>{
  const [role,provider,model,effort]=g.parts,results=[...g.results],key='route-'+JSON.stringify(g.parts);
  const priced=results.filter(r=>metricNumber(r.cost));
  const subtotal=(k,format)=>{
   const known=g.routes.filter(r=>metricNumber(r[k]));
   return known.length?(known.length<g.routes.length?'≥ ':'')+format(metricSum(known,r=>r[k])):'—';
  };
  const value=metricPercent(results.filter(r=>r.firstPass).length,results.length),money=subtotal('cost',v=>metricMoney(v,book.rates));
  const name=role+' · '+model+' · '+effort;
  report.cards.set(key,{key,title:name,value:g.rows.size+' works',note:provider+' · '+g.issues+' review issues filed',
   formula:'Work includes participants. First pass, time and cost per result group verified work by the final submitter. Cost per result includes other measured roles on that work. Token and cost columns use measured model calls for this route, not every participant’s full bill.',rows:[...g.rows],turns:[...g.turns]});
  return '<tr><td>'+button('metric',esc(role)+'<small>'+esc(model)+' · '+esc(effort)+'<br>'+esc(provider)+'</small>',key,'mLink')+'</td><td>'+g.rows.size+'</td><td>'+g.turns.size+'</td><td>'+esc(metricTime(metricMedian(results.map(r=>r.deliveryMs))))+'</td><td>'+esc(subtotal('tokens',metricNum))+'</td><td>'+esc(money)+'</td><td>'+esc(metricMoney(metricSummary(priced).price,book.rates))+'<small>'+priced.length+' priced</small></td><td>'+esc(value)+'<small>'+results.length+' verified</small></td><td>'+g.returns+'</td></tr>';
 };
 if(!lines.length)return '<p>No agent activity in this selection.</p>';
 return '<p class="mMuted">Roles can share work. Delivery and first pass use the final submitter. Spend uses actual calls. Filter by topic and risk before comparing.</p><div class="mScroll" tabindex="0" role="region" aria-label="Agent comparison"><table><thead><tr><th>Role &amp; model</th><th>Work</th><th>Turns</th><th>Delivery</th><th>Tokens</th><th>Spend</th><th>Cost / result</th><th>First pass</th><th>Returns</th></tr></thead><tbody>'+
  lines.slice(0,100).map(line).join('')+'</tbody></table></div>'+(lines.length>100?'<p>Top 100 routes by work count. Narrow your selection.</p>':'');
}
function metricComparison(report,rows,book,choose){
 const candidates=metricGroups(rows.filter(r=>r.release&&r.release!=='mixed'&&!r.inactive),r=>r.release);
 const keys=[...candidates.keys()].sort((a,b)=>book.releases.get(a)-book.releases.get(b));
 const explain='<p class="mMuted">Release at execution: plan plugin / DSH / profile / plugin set. A ? means unknown. Mixed or untagged works are excluded. Compare like tasks, not just versions.</p>';
 if(!keys.length)return explain+'<p>No release recorded for these works. Earlier events are never relabelled.</p>';
 if(!candidates.has(choose.after))choose.after=keys.at(-1);
 if(!candidates.has(choose.before)||choose.after===choose.before)choose.before=keys.filter(k=>k!==choose.after).at(-1)||'';
 const options=keys.map(k=>[k,k+' · n='+candidates.get(k).length]);
 const select=metricSelect('before','Baseline',options.filter(([k])=>k!==choose.after),choose.before)+metricSelect('after','Compare',options,choose.after);
 if(!choose.before){
  const sample=candidates.get(choose.after);
  report.cards.set('oneBuild',{key:'oneBuild',title:'Recorded build',value:sample.length+' work items',note:choose.after,formula:'One known build in this selection. A second build is needed for comparison.',rows:sample,turns:sample.flatMap(r=>r.turns)});
  return explain+button('metric',esc(options[0][1])+' · View work','oneBuild','mLink')+'<p>A second build is needed for comparison.</p>';
 }
 function column(k){
  const sample=candidates.get(k),s=metricSummary(sample),usage=sample.flatMap(r=>r.turns),obs=sample.flatMap(r=>r.observations);
  const count=kind=>obs.filter(o=>o.kind===kind).length||null;
  const arch=usage.filter(t=>t.role==='architect');
  const values=[s.active.length,s.verified.length,s.delivery,s.price,s.perWork,s.verified.length?s.first.length/s.verified.length:null,
   count('intervention'),count('escapedDefect'),metricPeak(arch.map(t=>t.peakTokens)),obs.some(o=>o.kind==='overhead')?metricSum(obs.filter(o=>o.kind==='overhead'),a=>a.ms):null,
   s.known.length?s.alone.length/s.known.length:null,arch.length&&arch.every(t=>metricNumber(t.tokens))?metricSum(arch,t=>t.tokens):null];
  return {sample,usage,values};
 }
 const left=column(choose.before),right=column(choose.after);
 const labels=['Started','Verified','Median delivery','Cost per result','Tokens per result','First pass','Interventions','Escaped defects','Architect peak','Coordination time','Autonomous','Architect tokens'];
 const rowsHtml=labels.map((label,i)=>{
  const a=left.values[i],b=right.values[i];
  const show=n=>!metricNumber(n)?'—':i===2||i===9?metricTime(n):i===3?metricMoney(n,book.rates):(i===5||i===10)?metricPercent(n,1):metricNum(n);
  const cell=(group,id,k)=>{
   const key='version-'+k+'-'+i,value=show(group.values[i]);
   report.cards.set(key,{key,title:label,value,note:k,formula:'Works in this build. Blank fields lack comparable observations. Changing the filters changes both samples.',rows:group.sample,turns:group.usage});
   return button('metric',esc(value),key,'mLink');
  };
  const comparable=!choose.before.includes('?')&&!choose.after.includes('?');
  return '<tr><th>'+label+'</th><td>'+cell(left,'a',choose.before)+'</td><td>'+cell(right,'b',choose.after)+'</td><td>'+(!comparable||!metricNumber(a)||!metricNumber(b)?'—':(b>a?'+':b<a?'−':'')+esc(i===5||i===10?metricNum(Math.abs(b-a)*100)+' pp':show(Math.abs(b-a))))+'</td></tr>';
 }).join('');
 return explain+'<div class="mVersions">'+select+'</div><div class="mScroll" tabindex="0" role="region" aria-label="Version comparison"><table><thead><tr><th>Measure</th><th>Baseline</th><th>Compare</th><th>Change</th></tr></thead><tbody>'+rowsHtml+'</tbody></table></div>';
}
