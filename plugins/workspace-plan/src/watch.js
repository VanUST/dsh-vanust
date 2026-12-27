// Watching metadata does not grant read authority. Every actual read still
// resolves the same session and confines the workspace directory in readWorkspace.
function watchWorkspace(remote,sessionId,publish,notify){
 const controller=new AbortController(),{signal}=controller,files=remote.workspaceFiles;
 const paths=['plan.json','events.json','overview.html'].map(name=>ROOT+'/'+name);
 const streams=[];
 let timer,writing=false,queued=false,again=false,monitor=true,first=true;
 function queue(){
  if(signal.aborted)return;
  queued=true;
  if(!writing&&!timer)timer=setTimeout(()=>{timer=undefined;void refresh()},160);
 }
 async function refresh(){
  if(writing||signal.aborted)return;
  queued=false;writing=true;
  try{
   const data=await readWorkspace(files,sessionId,signal);
   if(signal.aborted||queued)return;
   if(!first&&(data.planError||data.eventError||data.overviewError||!data.plan)){
    notify('Update failed. Showing the previous snapshot.');
    if(!again){again=true;queue()}
    return;
   }
   again=false;
   publish({...data,activeSession:sessionId,readAt:Date.now()},first);
   first=false;
   notify(monitor?'':'Live updates unavailable. Use Refresh.');
  }catch{
   if(signal.aborted)return;
   notify(first?'Could not load the project. Use Refresh.':'Update failed. Showing the previous snapshot.');
   if(!again){again=true;queue()}
  }finally{
   writing=false;
   if(queued)queue();
  }
 }
 async function follow(path){
  try{
   const stream=remote.$stream({name:'Workspace plan: '+path,
    open:s=>files.changes(sessionId,path,s),ended:()=>new Error('Workspace file watch ended')});
   streams.push(stream);
   for await(const item of stream){
    if(signal.aborted)return;
    if(item.value.kind==='ready')item.accept();
    // Initial-ready and reconnect both close the read / subscription race.
    queue();
   }
  }catch{ /* a disconnected stream must never mark the displayed snapshot fresh */ }
  if(signal.aborted)return;
  monitor=false;notify('Live updates unavailable. Use Refresh.');
 }
 if(typeof remote.$stream==='function'&&typeof files.changes==='function')for(const path of paths)void follow(path);
 else monitor=false;
 void refresh();
 return ()=>{
  controller.abort();clearTimeout(timer);
  for(const s of streams)s.dispose();
 };
}
