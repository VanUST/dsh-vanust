function stageView(){
 if(!Array.isArray(plan.scopes)||!plan.scopes.length)return '';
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
  if(n.req.links?.reasons.length)return 'dependency';
  if(n.stale)return 'stale';
 });
 const labels={planned:'Planned',waiting:'Waiting',checked:'Checked',submit:'Awaiting check',
  blocked:'Blocked',question:'Owner input',issue:'Issue',withdrawn:'Withdrawn',invalid:'Check plan',
  dependency:'Review links',conflict:'Conflict',stale:'Review version',pause:'Paused',handoff:'Handed off'};
 return scopes.map(g=>{
  if(g.invalid)return '<p>Check the step list for '+esc(g.title)+'.</p>';
  const positions=new Map(g.steps.map((s,i)=>[s.work,i+1]));
  const list=g.steps.map(s=>{
   const label=labels[s.status]||'In progress';
   const deps=s.dependsOn.length?' · After '+s.dependsOn.map(k=>positions.get(k)).join(', '):'';
   const attrs=s.event?'':'disabled';
   const description=s.next&&s.status!=='checked'?'<small>'+esc(s.next)+'</small>':'';
   return '<li>'+button('goto','<span class="stageState">'+esc(label)+'</span><span class="stageText"><b>'+esc(s.title)+'</b>'+description+'</span><span class="stageRef">'+esc(s.requirement||s.work)+esc(deps)+'</span>',s.event||'','stage '+s.status,attrs)+'</li>';
  }).join('');
  return '<details class="stagePlan" open><summary><strong>'+esc(g.title)+'</strong><span>Checked '+g.checked+' of '+g.total+' steps</span></summary><progress max="'+g.total+'" value="'+g.checked+'" aria-label="Checked steps"></progress><ol>'+list+'</ol></details>';
 }).join('');
}
