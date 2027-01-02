// DSH's list confines and resolves directories; byte reads alone permit absolute paths.
async function readWorkspace(files,sessionId,signal,versions){
 const listing=await files.list(sessionId,ROOT,signal);
 if(!listing.ok){
  if(listing.error?.code==='workspace-file/not-found')return {plan:null,overview:null};
  throw Error('Workspace unavailable. Check your session and access to '+ROOT+'.');
 }
 if(listing.value.path!==ROOT)throw Error('The workspace directory must not redirect to another location.');
 async function read(name){
  const path=ROOT+'/'+name,max=name==='events.json'?64*1024*1024:name==='plan.json'?PLAN_LIMIT:OVERVIEW_LIMIT;
  const decoder=new TextDecoder('utf-8',{fatal:true});let text='',offset=0,stamp;
  for(;;){
   const length=Math.min(1024*1024,max-offset+1);
   const result=await files.readBytes(sessionId,path,{range:{offset,length}},signal);
   if(!result.ok){if(!offset&&result.error?.code==='workspace-file/not-found')return null;throw Error('Could not read '+path+'.')}
   const {data,eof,bytes,version,offset:actual}=result.value;
   if(bytes>max||offset+data.byteLength>max)throw Error('File '+path+' exceeds '+(max===OVERVIEW_LIMIT?'512 KiB':max===PLAN_LIMIT?'128 MiB':'64 MiB')+'.');
   if(!offset)stamp=version;
   if((actual!==undefined&&actual!==offset)||data.byteLength>length||
       (offset&&(!stamp||stamp!==version))||(!eof&&(!data.byteLength||!stamp))||
       (eof&&bytes!==undefined&&bytes!==offset+data.byteLength))throw Error('File changed while loading '+path+'. Refresh to retry.');
   try{text+=decoder.decode(data,{stream:!eof})}catch{throw Error('Could not read '+path+': expected UTF-8 text.')}
   if(eof){
    if(versions)versions[name]=stamp||null;
    return text;
   }
   offset+=data.byteLength;
  }
 }
 const [plan,overview,journal]=await Promise.allSettled([read('plan.json').then(t=>{
  if(t===null)return null;
  let value;try{value=JSON.parse(t)}catch{throw Error('Check the syntax of plan.json.')}
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Expected an object in plan.json.');
  return value;
 }),read('overview.html'),read('events.json').then(t=>{
  if(t===null)return null;
  let value;try{value=JSON.parse(t)}catch{throw Error('Check the syntax of events.json.')}
  if(value?.version!==1||!Array.isArray(value.events))throw Error('Invalid events.json format.');
  return value;
 })]);
 return {plan:plan.value??null,overview:overview.value??null,journal:journal.value??null,eventError:journal.reason?.message,planError:plan.reason?.message,overviewError:overview.reason?.message};
}
