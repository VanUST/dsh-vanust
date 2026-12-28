// The two views share graph identities, never a copy of requirement text.
const library=$('library'), viewer=$('viewer');
let activeRequirement=null, query='',expanded=new Set(),graphError='',requirementError='';
function isNarrow(){return matchMedia('(max-width:700px)').matches}
function mandateView(m){
 if(m===undefined)return '';
 const names=v=>v===undefined||Array.isArray(v)&&v.every(s=>typeof s==='string'&&s.trim());
 if(!m||typeof m!=='object'||Array.isArray(m)||Object.keys(m).some(k=>!['tools','limits','expiresAt'].includes(k))||
    !names(m.limits)||!names(m.tools)||m.expiresAt!==undefined&&(typeof m.expiresAt!=='string'||!/(Z|[+-]\d\d:\d\d)$/.test(m.expiresAt)||!Number.isFinite(Date.parse(m.expiresAt)))){
  return section('Limits','<p>Check the mandate limits and expiry in the plan.</p>');
 }
 const limits=(m.limits??[]).map(s=>'<p class="handoff">'+esc(s)+'</p>').join('');
 const tools=m.tools?'<p class="handoff"><strong>Tools:</strong> '+(m.tools.length?m.tools.map(esc).join(', '):'none')+'</p>':'';
 const end=m.expiresAt?'<p class="handoff"><strong>'+(Date.parse(m.expiresAt)<=Date.now()?'Mandate expired':'Mandate valid until')+':</strong> '+esc(m.expiresAt)+'</p>':'';
 return section('Limits',limits+tools+end+'<p class="source">A plan entry does not grant permission to act.</p>');
}
function showLeaf(id,focus){
 const r=byId.get(id);if(!r)return;
 activeRequirement=id;
 document.querySelectorAll('#tree .leafButton').forEach(button=>button.setAttribute('aria-current',String(button.dataset.val===id)));
 const links=ordered().filter(n=>n.req===r);
 $('leaf').innerHTML=button('tree',icon('left')+'All topics','','btn','id="returnTree"')+
  '<div class="muted">'+r.path.map(esc).join(' / ')+'</div><h3>'+esc(r.title)+'</h3>'+
  '<div class="row muted"><b class="mono">'+esc(r.id)+'</b>'+(r.version?'Version '+esc(r.version):'')+'</div>'+
  '<p class="body">'+esc(r.text)+'</p>'+(r.source||r.mandate?'<p class="source">Source: '+esc(r.source||'not set')+'</p>':'')+mandateView(r.mandate)+
  (r.withdrawn?'<p class="handoff"><strong>Mandate withdrawn.</strong> Do not continue.</p>':'')+
  contextView(r)+linksView(r)+implementationView(r)+criteriaView(r)+reviewView(r)+
  section('Related events',paged('related',links,n=>eventRow(n))||'<p class="muted">'+(graphError?'History unavailable.':'No events for this requirement yet.')+'</p>');
 $('leaf').querySelectorAll('[data-req-link]').forEach(b=>b.addEventListener('click',()=>showLeaf(b.dataset.reqLink,true)));
 $('leaf').scrollTop=0;
 if(focus){$('split').classList.add('reading');$('leaf').focus({preventScroll:true})}
}
function renderTree(){
 const words=query.trim().toLocaleLowerCase('ru').split(/\s+/).filter(Boolean);
 const root={groups:new Map(),items:[],count:0};let first=null,found=false;
 for(const r of byId.values()){
  const hay=[r.id,r.title,r.text,r.source,r.implementation?.text,...r.path,...r.criteria.flatMap(c=>[c.id,c.text])].join(' ').toLocaleLowerCase('ru');
  if(!words.every(w=>hay.includes(w)))continue;
  first??=r.id;if(r.id===activeRequirement)found=true;
  let group=root;group.count++;
  for(const name of r.path){
   if(!group.groups.has(name))group.groups.set(name,{groups:new Map(),items:[],count:0});
   group=group.groups.get(name);group.count++;
  }
  group.items.push(r);
 }
 function subtree(group,path){
  let html='';
  for(const [name,child] of group.groups){
   const names=path.concat(name),key=JSON.stringify(names);
   html+='<details data-group="'+esc(key)+'"'+(words.length||expanded.has(key)?' open':'')+'><summary>'+icon('right',14)+'<span>'+esc(name)+'</span><small>'+child.count+'</small></summary><div class="inner">'+subtree(child,names)+'</div></details>';
  }
  for(const r of group.items){const s=requirementStatus(r);html+=button('leaf','<small>'+esc(r.id)+'</small><span>'+esc(r.title)+(s?' <small class="muted">· '+esc(s)+'</small>':'')+'</span>',r.id,'leafButton')}
  return html;
 }
 $('resultCount').textContent=words.length?root.count+' of '+byId.size:String(byId.size);
 $('tree').innerHTML=subtree(root,[])||'<div class="placeholder">'+(words.length?'No matches. Try another search.':'No requirements yet.')+'</div>';
 $('tree').querySelectorAll('details').forEach(el=>{el.addEventListener('toggle',()=>{if(query.trim())return;if(el.open)expanded.add(el.dataset.group);else expanded.delete(el.dataset.group)})});
 $('split').classList.remove('reading');
 if(first)showLeaf(found?activeRequirement:first,false);else $('leaf').replaceChildren();
}
function requirementView(id){
 $('libraryTitle').textContent='Requirements';
 if(requirementError){viewer.innerHTML='<p class="placeholder">'+esc(requirementError)+'</p>';return}
 if(id){query='';activeRequirement=id}
 const target=byId.get(activeRequirement)??byId.values().next().value;
 if(target&&(!expanded.size||id))target.path.forEach((_,i)=>expanded.add(JSON.stringify(target.path.slice(0,i+1))));
 viewer.innerHTML='<div id="tools"><input type="search" id="query" placeholder="Search all topics, text or ID" aria-label="Search requirements">'+button('expand','Expand all')+button('collapse','Collapse all')+'</div><div id="split"><div id="tree" aria-label="Topics"></div><article id="leaf" tabindex="-1"></article></div>';
 $('query').value=query;$('query').oninput=e=>{query=e.target.value;renderTree()};renderTree();
 if(id){showLeaf(id,true);$('tree').querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest'})}
 if(!isNarrow()&&!id)$('query').focus();
}
// Preserve attributes on html, head and body. Never adopt the parsed document into the UI.
// The untrusted page receives a second restrictive CSP and the frame has an
// opaque origin and no sandbox permissions. CSP also limits resources in CSS/SVG.
function overviewView(){
 $('libraryTitle').textContent='Overview';
 if(snapshot.overviewError||!snapshot.overview?.trim()){
  viewer.innerHTML='<p class="placeholder">'+esc(snapshot.overviewError||'No overview yet. The architect can add a page at state/workspace/overview.html.')+'</p>';return;
 }
 const source=new DOMParser().parseFromString(snapshot.overview,'text/html');
 source.querySelectorAll('script,iframe,frame,frameset,object,embed,base,meta,link,portal,template,noscript,foreignObject,animate,animateMotion,animateTransform,set').forEach(el=>el.remove());
 for(const el of source.querySelectorAll('*')){
  for(const a of [...el.attributes]){
   const key=a.localName.toLowerCase(), v=a.value.trim();
   if(key.startsWith('on')||['action','formaction','ping','target','srcset','srcdoc','poster','background','autofocus','download'].includes(key)||
      (key==='href'&&!v.startsWith('#'))||(key==='src'&&!/^data:image\/(png|jpeg|gif|webp|avif);base64,/i.test(v)))el.removeAttributeNode(a);
  }
 }
 const frame=document.createElement('iframe');frame.id='page';frame.title='Project overview';frame.setAttribute('sandbox','');frame.referrerPolicy='no-referrer';
 const policy="default-src 'none'; script-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'; frame-src 'none'; connect-src 'none'";
 const csp=source.createElement('meta');csp.httpEquiv='Content-Security-Policy';csp.content=policy;
 source.head.prepend(csp);
 frame.srcdoc='<!doctype html>'+source.documentElement.outerHTML;
 viewer.replaceChildren(frame);
}
function display(view,id){
 closePanel();viewer.replaceChildren();$('resultCount').textContent='';
 if(!library.open)library.showModal();
 if(view==='requirements')requirementView(id);else overviewView();
}
$('closeLibrary').onclick=()=>library.close();
library.onclose=()=>{if(!library.open)viewer.replaceChildren()};
library.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();library.close()}});
function transfer(n,inList=false){
 const r=n.record,rev=r.version,group=state.pending.find(steps=>steps.includes(n)),conflict=group?.length>1;
 const check=n.warning?(n.req.digest?'Check the conditions against the source and set a new requirement version.':'Open the plan in the protected window or from a local file and check again.'):'Check the new requirement version before continuing.';
 const stopped=n.req.withdrawn;
 const showNext=!stopped&&!n.warning&&(conflict||r.op==='resolve'||!n.stale);
 const returned=r.returnTo?'<p>Work returned to session <strong>'+esc(r.returnTo)+'</strong>.</p>':'';
 const version=r.op==='revision'?r.fromVersion+' → '+rev:rev;
 const text=showNext?r.next:check;
 const progress=conflict&&r.op==='question'&&!stopped?'<p class="conflict">Resolve the conflict first.</p>':stopped?'<p class="conflict">Mandate withdrawn. Do not continue.</p>':group&&text?'<p class="handoff"><strong>Next:</strong> '+esc(text)+'</p>':conflict?'<p>No next step set.</p>':'';
 const observed=r.build?'<p>Build: '+esc(r.build)+'</p>':'';
 const material=r.evidence?'<p class="handoff">Evidence: '+esc(r.evidence)+'</p>':'';
 const results=r.op==='checked'&&Array.isArray(r.observations)?r.observations.map(o=>{
  const c=n.stale?null:n.req.criteria.find(c=>c.id===o.criterionId);
  return '<p class="handoff"><strong>'+esc(o.criterionId)+'</strong>'+(c?' · '+esc(c.text):'')+'<br>'+esc(o.detail)+'</p>';
 }).join(''):'';
 const caution=r.op==='checked'?'<small>Tester observation. Not owner acceptance.</small>':'';
 return '<div class="transfer"><b>'+esc(n.req.id)+' · version '+esc(version)+(r.version!==n.req.version?' → '+esc(n.req.version||'not set'):'')+'</b>'+
   '<small>'+esc(n.req.title)+'</small>'+observed+results+material+returned+progress+(group&&n.stale&&showNext?'<small>'+check+'</small>':'')+caution+
   (conflict&&inList?'':'<small class="mono">'+(group&&!conflict&&!stopped?'after: ':'id: ')+esc(n.id)+'</small>')+'</div>';
}
function pendingStep(n,conflict){
 const who=n.actor!==n.sid&&n.actor!=='none'?n.actor+' · '+n.sid:n.sid;
 return '<article>'+(conflict?'<b class="mono">'+esc(n.id)+'</b>':'')+
  '<small>'+esc(conflict&&!n.warning&&n.record.op!=='question'?operationName.get(n.record.op)||n.status:status(n))+' · '+esc(clock(n.t))+' · '+esc(who)+'</small>'+
  (conflict?'<small>After: '+esc(n.parents.join(', '))+'</small>':'')+
  (n.note?'<p class="handoff">'+esc(n.note)+'</p>':'')+transfer(n,true)+
  stepButtons(n,conflict?n.id:'')+'</article>';
}
function hasWithdrawn(){return state.pending.some(steps=>steps[0].req.withdrawn)}
function pendingView(){
 return paged('open',state.pending,steps=>{
  const first=steps[0];
  if(steps.length===1)return section(first.title,pendingStep(first,false));
  return section(get(first.record.work).title,'<p class="conflict">Conflict · variants: '+steps.length+' · '+esc(first.record.work)+'</p>'+
   '<div class="variants">'+steps.map(n=>pendingStep(n,true)).join('')+'</div>');
 });
}
function detail(n){
 const session=state.sessions.find(s=>s[0]===n.sid);
 const timing=n.duration?'<p><strong>'+(n.future?'Estimate':'Duration')+':</strong> '+n.duration+' min · '+clock(n.t)+'–'+clock(n.t+n.duration)+'</p>':'';
 let html=section('','<div class="meta">'+badge(n)+'<time>'+(n.intent?'Recorded: ':n.future?'≈ ':'')+clock(n.t)+'</time></div><div class="kickerless"><b>'+esc(n.title)+'</b></div><p><strong>'+esc(status(n))+'</strong> · '+esc(session[1])+'</p><p>'+esc(n.note)+'</p>'+timing);
 if(n.record)html+=transfer(n);
 html+=section(n.future?'Assignment · not run':'Who took part',actor(n,true)+(people[n.actor]?'<p>'+esc(fullName(n))+'</p>'+row(button('profile','All agent steps',n.actor)):'')+row(button('session','Session '+esc(session[1]),n.sid)));
 if(live.has(n.sid))html+=row(button('activity','Session turns',n.sid));
 if(live.has(n.actor)&&n.actor!==n.sid)html+=row(button('activity','Agent turns',n.actor));
 if(n.req)html+=section('Requirement',entry(n.req.title,n.req.path.join(' / '),'requirement',n.req.id,icon('book')));
 if(n.parents.length)html+=section('Came from',n.parents.map(id=>eventRow(get(id),'follow')).join(''));
 if(children(n).length)html+=section('What followed',children(n).map(x=>eventRow(x,'follow')).join(''));
 return n.parents.length||children(n).length?html+row(button('branch',icon('branch')+'Highlight related events',n.id)):html;
}
function profile(v){const p=people[v],actual=ordered().filter(n=>n.actor===v&&!n.future),future=ordered().filter(n=>n.actor===v&&n.future);
 return section('',idtag(v)+'<p>'+esc(p.name)+'</p>'+row(button('actor','Highlight on timeline',v,'btn primary')))+
 (actual.length?section('Participation',paged('actual',actual,n=>eventRow(n))):'')+(future.length?section('Planned only',paged('future',future,n=>eventRow(n))):'');
}
