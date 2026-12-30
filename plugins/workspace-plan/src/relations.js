function stageView(){
 const originals=originalScopes([...(snapshot.journal?.events??[]),...(plan.events??[])]);
 if(!originals.size&&!plan.scopes?.length)return '';
 const heads=new Map(),intents=new Map(),indexed=new Map(),manual=new Map((plan.events||[]).map(e=>[e.id,e]));
 for(const n of state.nodes){
  indexed.set(n.id,n);
  if(n.intent){const row=n.record??manual.get(n.id);if(row)intents.set(row.work,row)}
 }
 for(const group of [...state.pending,...state.checked.map(n=>[n])])heads.set(group[0].record.work,group.map(n=>n.record));
 const scopes=scopeProgress(plan.scopes,intents,heads,e=>{
  const n=indexed.get(e.id);
  if(!n?.req)return 'invalid';
  if(n.req.withdrawn||n.req.links?.inactive)return 'withdrawn';
  if(n.req.links?.needsReview)return 'dependency';
  if(n.stale)return 'stale';
 },byId,ownerStamps,originals);
 const labels={planned:'Planned',waiting:'Waiting',checked:'Checked',submit:'Awaiting check',
  blocked:'Blocked',question:'Owner input',issue:'Issue',withdrawn:'Withdrawn',invalid:'Check plan',
  dependency:'Review links',conflict:'Conflict',stale:'Review version',pause:'Paused',handoff:'Handed off'};
 return scopes.map(g=>{
  if(g.invalid)return '<p>Check the step list for '+esc(g.title)+': '+g.gaps.slice(0,20).map(esc).join(', ')+'.</p>';
  const positions=new Map(g.steps.map((s,i)=>[s.work,i+1]));
  const list=g.steps.map(s=>{
   const label=s.gaps?.length?'Check links':s.unconfirmed?'Checked earlier':labels[s.status]||'In progress';
   const deps=s.dependsOn.length?' · After '+s.dependsOn.map(k=>positions.get(k)).join(', '):'';
   const attrs=s.event?'':'disabled';
   const description=s.status==='checked'?'':[s.reason,s.next].filter(Boolean).map(text=>'<small>'+esc(text)+'</small>').join('');
   return '<li>'+button('goto','<span class="stageState">'+esc(label)+'</span><span class="stageText"><b>'+esc(s.title)+'</b>'+description+'</span><span class="stageRef">'+esc(s.requirement||s.work)+esc(deps)+'</span>',s.event||'','stage '+s.status,attrs)+'</li>';
  }).join('');
  const gaps=g.gaps?.length?'Missing links: '+g.gaps.slice(0,20).map(esc).join(', '):
   g.unconfirmed?.length?'Checked '+g.checked+' of '+g.total+' steps · original scope not confirmed':'';
  const omitted=(g.omitted??[]).slice(0,10).map(c=>'<p>'+esc(c.id)+': '+esc(String(c.text??'').slice(0,200))+'</p>').join('');
  return '<details class="stagePlan" open><summary><strong>'+esc(g.title)+'</strong><span>'+(gaps||'Checked '+g.checked+' of '+g.total+' steps')+'</span></summary>'+(gaps?'':'<progress max="'+g.total+'" value="'+g.checked+'" aria-label="Checked steps"></progress>')+omitted+'<ol>'+list+'</ol></details>';
 }).join('');
}
