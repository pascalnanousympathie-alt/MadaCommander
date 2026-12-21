// Minimal independent MCP Apps probe. Never accept identity or URLs from the host.
const uri="ui://mada-commander/preview-status-1.html";
const mimeType="text/html;profile=mcp-app";
const enabled=()=>process.env.VERCEL_ENV==="preview";
export function statusTools(tools){
 if(!enabled())return tools;
 return tools.map(t=>t.name==="mada_agent_status"?{...t,_meta:{...t._meta,ui:{resourceUri:uri},"openai/outputTemplate":uri}}:t);
}
export function statusResources(){
 return enabled()?[{uri,name:"Mada Preview status",mimeType}]:[];
}
function mount(){
 const out=document.getElementById("out"),read=document.getElementById("read");
 let host="",pending=0;
 function send(id,method,params){
   window.parent.postMessage({jsonrpc:"2.0",...(id===undefined?{}:{id}),method,params},host||"*");
 }
 document.getElementById("test").onclick=()=>{out.textContent="B · Bouton actif";};
 if(window.parent===window)return;
 addEventListener("message",e=>{
   const r=e.data;
   if(e.source!==parent||!r||r.jsonrpc!=="2.0"||r.method||e.origin==="null"||!e.origin.startsWith("https://")||(host&&host!==e.origin))return;
   if(r.id===1&&!host&&r.result?.protocolVersion==="2026-01-26"){
     host=e.origin;
     send(undefined,"ui/notifications/initialized",{});
     send(undefined,"ui/notifications/size-changed",{height:document.body.scrollHeight+20});
     read.disabled=false;
     out.textContent="Interface initialisée";
   }else if(host&&pending&&r.id===pending){
     const data=r.result?.structuredContent?.projects;
     out.textContent=!r.error&&!r.result?.isError&&Array.isArray(data)?"C · Projets accessibles : "+data.length:"C · Lecture refusée";
     read.disabled=false;pending=0;
   }
 });
 let seq=1;
 read.onclick=()=>{
   if(!host||pending)return;
   read.disabled=true;
   const id=pending=++seq;
   send(id,"tools/call",{name:"mada_list_projects",arguments:{}});
   setTimeout(()=>{if(pending===id){out.textContent="C · Délai dépassé";pending=0;read.disabled=false;}},20000);
 };
 send(1,"ui/initialize",{protocolVersion:"2026-01-26",appInfo:{name:"Mada status",version:"1.0.0"},appCapabilities:{}});
}
export function statusResource(requested){
 if(!enabled()||requested!==uri)return null;
 const text='<!doctype html><html lang="fr"><meta charset="utf-8"><title>Mada Preview</title><style>body{font:16px system-ui;color-scheme:light dark}button{font:inherit;padding:9px;margin:3px}output{display:block;padding:7px}</style><body><strong>A · Mada Preview</strong><p><button id="test">Tester le bouton</button><button disabled id="read">Compter mes projets</button></p><output id="out">En attente de ChatGPT</output><script>('+mount.toString()+')()</script></body></html>';
 return {contents:[{uri,mimeType,text,_meta:{ui:{prefersBorder:true,csp:{connectDomains:[],resourceDomains:[],frameDomains:[]}}}}]};
}

// Use the same host-generated sandbox as the small status panel in Preview.
// Keep the previous URI available for existing conversations and cached tool descriptors.
const fullUri="ui://mada-commander/preview-interaction-1.html";
export function previewInfo(info){return enabled()?{...info,uri:fullUri}:info}
export function previewGuide(tools){
 if(!enabled())return tools;
 return tools.map(t=>t.name==="mada_connection_help"?{...t,_meta:{...t._meta,ui:{resourceUri:fullUri},"openai/outputTemplate":fullUri}}:t);
}
export function previewFull(requested,getResource){
 if(!enabled()||requested!==fullUri)return null;
 const [panel]=getResource().contents;
 return {contents:[{uri:fullUri,text:panel.text,mimeType:panel.mimeType,_meta:{ui:{prefersBorder:true,csp:panel._meta.ui.csp}}}]};
}
