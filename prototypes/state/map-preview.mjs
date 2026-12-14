import { frameDocument, PANEL_SOURCE, FRAME_SOURCE, VIEWPORT_MESSAGE } from '../../plugins/designmap/client/frame.js';
import { fitAppState } from '../../plugins/designmap/client/viewport.js';
import { buildNode, buildEdge } from '../../plugins/designmap/src/elements.mjs';

const scenes=new Map();
const channel='state-prototype-map';
const fontMarker='let e=this.urls.map(B=>\x60url(\x24{B}) \x24{J0.getFormat(B)}\x60).join(", ");'.replaceAll('\\x60',String.fromCharCode(96)).replaceAll('\\x24','$');
const vendoredFrame=PREVIEW_FRAME.text;
if(!vendoredFrame.includes(fontMarker))throw Error('Excalidraw font adapter needs review');
// A standalone preview cannot download the font bundles; local fonts include Cyrillic.
const zoomMarker='"aria-label":m("buttons.resetZoom"),onClick:';
if(!vendoredFrame.includes(zoomMarker))throw Error('Excalidraw zoom adapter needs review');
const frameSource=vendoredFrame.replace(fontMarker,"let e='local(Arial), local(Liberation Sans), local(DejaVu Sans)';")
 .replace(zoomMarker,'"aria-label":(g.zoom.value*100).toFixed(0)+"% — "+m("buttons.resetZoom"),onClick:');
const relay='<script>('+String(function(channel){
 window.addEventListener('message',event=>{
  const d=event.data, api=window.__designMapApi;
  if(event.source!==parent||d?.source!==channel||!api)return;
  if(d.type==='configure'){
   api.updateScene({appState:{viewModeEnabled:!d.editable,theme:d.dark?'dark':'light'}});
   parent.postMessage({source:channel,type:'configured'},'*');
  }
  if(d.type==='capture')parent.postMessage({source:channel,type:'capture',id:d.id,elements:api.getSceneElements()},'*');
 });
})+')('+JSON.stringify(channel)+')</script>';
const isolation='<meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data: blob:; font-src data:; worker-src blob:">';

function demoScene(page) {
 const nodes=page.nodes.map((label,i)=>buildNode({id:page.id+'-'+i,label,x:(i===1||i===2?1:0)*225,y:Math.floor(i/2)*136,width:170,height:68,color:i===0?'blue':'gray'}));
 const arrows=nodes.slice(1).map((node,i)=>buildEdge({id:page.id+'-edge-'+i,from:nodes[i].shape,to:node.shape}).arrow);
 return [...nodes.flatMap(node=>[node.shape,node.text]).filter(Boolean),...arrows];
}
function mountMap(frame,pages,first,{editable,dark,dataset,status}){
 const doc=frameDocument(frameSource,{surface:dark?'#151517':'#ffffff'}).replace('<html><head>',()=>'<html lang="en"><head><title>Excalidraw</title>'+isolation).slice(0,-14)+relay+'</body></html>';
 const key=id=>dataset+'/'+id;
 const elementsFor=id=>scenes.get(key(id))||demoScene(pages.find(p=>p.id===id));
 const post=(type,payload={},source=PANEL_SOURCE)=>frame.contentWindow?.postMessage({source,type,...payload},'*');
 const setReady=()=>status(editable?'Правки только в прототипе':'Только просмотр');
 const bounds=()=>frame.getBoundingClientRect();
 const fitted=elements=>{const b=bounds();return fitAppState(elements,b.width,b.height);};
 let active,requested=first,ready=false,serial=0,pending=null,stopping=false,loadTimer;
 function capture(){
  if(!ready||!editable)return Promise.resolve();
  if(pending)return pending.promise;
  const id=++serial;
  let done;
  const promise=new Promise(resolve=>{done=resolve;});
  const timer=setTimeout(()=>{pending=null;done();},550);
  pending={id,promise,done,timer,page:active};
  post('capture',{id},channel);return promise;
 }
 function receive(event){
  if(event.source!==frame.contentWindow)return;
  const d=event.data;
  if(d?.source===FRAME_SOURCE){
   if(d.type==='ready'&&!stopping){
    const elements=elementsFor(active);
    post('load',{scene:{elements,appState:{...fitted(elements),viewBackgroundColor:dark?'#151517':'#ffffff'}}});
   }
   if(d.type==='loaded')post('configure',{editable,dark},channel);
   if(d.type==='change'&&ready&&editable&&!pending&&Array.isArray(d.elements))scenes.set(key(active),d.elements);
  }
  if(d?.source!==channel)return;
  if(d.type==='configured'&&!stopping){clearTimeout(loadTimer);ready=true;if(requested!==active)open(requested);else setReady();}
  if(d.type==='capture'&&pending&&d.id===pending.id&&Array.isArray(d.elements)){
   const {page,done,timer}=pending;clearTimeout(timer);pending=null;scenes.set(key(page),d.elements);done();
  }
 }
 function load(id){
  clearTimeout(loadTimer);active=id;ready=false;status('Загрузка страницы…');frame.srcdoc=doc;
  loadTimer=setTimeout(()=>status('Редактор не ответил'),8500);
 }
 async function open(id){
  if(stopping||!pages.some(p=>p.id===id))return;
  requested=id;
  if(!ready||requested===active)return;
  await capture();
  if(!stopping&&ready&&requested!==active)load(requested);
 }
 window.addEventListener('message',receive);
 load(first);
 return {open, async fit(){if(!ready||stopping)return;await capture();if(ready&&!stopping)post(VIEWPORT_MESSAGE,{appState:fitted(elementsFor(active))});},async stop(){stopping=true;clearTimeout(loadTimer);await capture();window.removeEventListener('message',receive);}};
}
window.prototypeAssets={docs:PREVIEW_DOCS,mountMap};
