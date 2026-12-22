import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {parse} from "parse5";
import {HANDOFF_URI,HANDOFF_MIME,DESTINATIONS,resolveDestination,handoffTools,handoffResource,handoffHtml} from "../lib/secure-handoff.mjs";
test("only the existing connection help gains UI metadata and schemas are preserved",()=>{
 const tools=[{name:"mada_agent_status",inputSchema:{}},{name:"mada_connection_help",description:"help",inputSchema:{type:"object",properties:{},additionalProperties:false},annotations:{readOnlyHint:true}}];
 const result=handoffTools(tools);
 assert.equal(result.length,2);assert.equal(result[0],tools[0]);
 assert.deepEqual(result[1].inputSchema,tools[1].inputSchema);
 assert.deepEqual(result[1].annotations,tools[1].annotations);
 assert.equal(result[1]._meta.ui.resourceUri,HANDOFF_URI);
 assert.equal(HANDOFF_URI,"ui://mada-commander/secure-interaction-v4-3.html");
 assert.equal(result[1]._meta["openai/outputTemplate"],HANDOFF_URI);
 assert.equal(tools[1]._meta,undefined);
});
test("only fixed official destinations; OTP never opens a new challenge",()=>{
 for(const [service,row] of Object.entries(DESTINATIONS)){
  for(const method of ["login","google","key","recovery"]){
   const u=resolveDestination(service,method);
   if(u){assert.ok(Object.values(row).includes(u));const parsed=new URL(u);assert.equal(parsed.protocol,"https:");assert.equal(parsed.username+parsed.password+parsed.search+parsed.hash,"");}
  }
  assert.equal(resolveDestination(service,"otp"),null);
  assert.equal(resolveDestination(service,"alternative"),null);
  assert.equal(resolveDestination(service,"local"),null);
 }
 for(const service of ["__proto__","constructor","https://evil.example","current"])assert.equal(resolveDestination(service,"login"),null);
 assert.equal(resolveDestination("github","__proto__"),null);
 assert.equal(resolveDestination("openai","key"),"https://platform.openai.com/api-keys");
});
test("static component has a bounded nonsecret command field but no secret form or external network permissions",()=>{
 const r=handoffResource().contents[0];assert.equal(r.uri,HANDOFF_URI);assert.equal(r.mimeType,HANDOFF_MIME);
 assert.deepEqual(r._meta.ui.csp,{connectDomains:[],resourceDomains:[],frameDomains:[]});
 const walk=(node)=>[node,...(node.childNodes||[]).flatMap(walk)];
 const nodes=walk(parse(r.text));
 assert.ok(nodes.some(n=>n.tagName==="select"));
 assert.equal(nodes.filter(n=>["form","textarea","iframe","object","embed"].includes(n.tagName)).length,0);
 const inputs=nodes.filter(n=>n.tagName==="input");assert.equal(inputs.length,9);
 const attrs=n=>Object.fromEntries(n.attrs.map(a=>[a.name,a.value]));const fields=inputs.map(attrs);
 assert.deepEqual(fields.map(a=>[a.id,a.type]).sort(),[["portal-approve","checkbox"],["portal-cwd","text"],["portal-manual","text"],["portal-reconciled","checkbox"],["shell-line","text"],["shell-line-approve","checkbox"],["shell-open-approve","checkbox"],["shell-reconciled","checkbox"],["shell-stop-approve","checkbox"]]);
 assert.equal(fields.find(a=>a.id==="portal-manual").maxlength,"180");assert.equal(fields.find(a=>a.id==="portal-cwd").maxlength,"240");assert.equal(fields.find(a=>a.id==="shell-line").maxlength,"1000");assert.ok(fields.every(a=>a.autocomplete==="off"&&!Object.hasOwn(a,"name")));
 assert.ok(nodes.filter(n=>n.tagName==="button").every(n=>n.attrs.some(a=>a.name==="type"&&a.value==="button")));
 assert.ok(nodes.filter(n=>n.tagName==="script").every(n=>!n.attrs.some(a=>a.name==="src")));
});
test("browser selection, explicit retry, cancel, reset and completion with synthetic host",async()=>{
 const handlers={},sent=[],pending=[],nodes={};
 for(const id of ["service","method","message","target","open","retry","done","cancel","reset"]){
  nodes[id]={value:id==="service"?"current":id==="method"?"login":"",textContent:"",disabled:false,addEventListener(name,fn){handlers[id+":"+name]=fn;}};
 }
 let listener;const parent={postMessage(m){sent.push(m);if(m.id!==undefined)pending.push(m);}};
 const win={parent,addEventListener(name,fn){listener=fn;}};
 const script=handoffHtml().split("<script>")[1].split("</script>")[0];
 vm.runInNewContext(script,{window:win,document:{getElementById:id=>nodes[id],documentElement:{scrollHeight:300},body:{}},setTimeout:()=>1,clearTimeout:()=>{}});
 const respond=async(result,source=parent)=>{const m=pending.shift();listener({source,data:{jsonrpc:"2.0",id:m.id,result}});await Promise.resolve();await Promise.resolve();};
 assert.equal(pending[0].method,"ui/initialize");await respond({protocolVersion:"2026-01-26",hostCapabilities:{openLinks:{}}});
 assert.ok(sent.some(m=>m.method==="ui/notifications/initialized"));
 assert.ok(nodes.open.disabled);nodes.service.value="github";handlers["service:change"]();assert.equal(nodes.target.textContent,"https://github.com/login");
 const opening=handlers["open:click"]();assert.equal(pending[0].method,"ui/open-link");assert.equal(pending[0].params.url,"https://github.com/login");await respond({});await opening;
 assert.match(nodes.message.textContent,/pas encore vérifiée/);
 nodes.method.value="otp";handlers["method:change"]();assert.ok(nodes.open.disabled);assert.ok(nodes.retry.disabled);
 nodes.method.value="recovery";handlers["method:change"]();const retrying=handlers["retry:click"]();assert.equal(pending[0].params.url,"https://github.com/password_reset");await respond({isError:true});await retrying;assert.match(nodes.message.textContent,/refusée/);
 handlers["cancel:click"]();assert.ok(nodes.done.disabled);assert.equal(pending.length,0);
 handlers["reset:click"]();assert.equal(nodes.service.value,"current");assert.ok(nodes.open.disabled);
 const completion=handlers["done:click"]();assert.equal(pending[0].method,"ui/message");assert.ok(Array.isArray(pending[0].params.content));assert.equal(pending[0].params.content.length,1);assert.match(pending[0].params.content[0].text,/sans lire ni demander de secret/);await respond({});await completion;
 assert.match(nodes.message.textContent,/non encore vérifiée/);
});

test("host bridge uses a bounded long tool deadline and ignores unrelated host messages",async()=>{
 const ids=["service","method","message","target","open","retry","done","cancel","reset","portal-load","portal-target","portal-cwd","portal-up","portal-browse","portal-browse-check","portal-folder","portal-browse-status","portal-command","portal-manual","portal-manual-row","portal-timeout","portal-preview","portal-approve","portal-send","portal-check","portal-new","portal-reconciled","portal-reconcile-row","portal-status","portal-result"];
 const nodes=Object.fromEntries(ids.map(id=>[id,{value:id==="portal-timeout"?"120000":id==="service"?"current":id==="method"?"login":"",textContent:"",checked:false,disabled:false,handlers:{},children:[],addEventListener(n,f){this.handlers[n]=f;},replaceChildren(){this.children=[];},appendChild(n){this.children.push(n);}}]));
 const timers=[],sent=[];let listener;
 const parent={postMessage(m){sent.push(m);}};
 const win={parent,addEventListener(n,f){listener=f;}};
 const script=handoffHtml().split("<script>")[1].split("</script>")[0];
 vm.runInNewContext(script,{window:win,document:{getElementById:id=>nodes[id],createElement:()=>({value:"",textContent:""}),documentElement:{scrollHeight:300},body:{}},setTimeout(fn,ms){timers.push({fn,ms});return timers.length;},clearTimeout(){}});
 assert.equal(timers[0].ms,15000);
 const init=sent.find(m=>m.method==="ui/initialize");assert.equal(init.params.appInfo.version,"4.3.0");
 listener({source:parent,data:{jsonrpc:"2.0",id:init.id,result:{protocolVersion:"2026-01-26",hostCapabilities:{}}}});
 await Promise.resolve();await Promise.resolve();
 const action=nodes["portal-load"].handlers.click();
 const req=sent.find(m=>m.method==="tools/call");assert.equal(req.params.name,"mada_list_projects");
 assert.equal(timers.at(-1).ms,120000);
 listener({source:{},data:{jsonrpc:"2.0",id:req.id,result:{structuredContent:{projects:[]}}}});
 assert.equal(nodes["portal-load"].disabled,true);
 listener({source:parent,data:{jsonrpc:"2.0",id:req.id,result:{structuredContent:{projects:[]}}}});
 await action;
 assert.match(nodes["portal-status"].textContent,/Aucun projet connecté/);
 assert.equal(sent.filter(m=>m.method==="tools/call").length,1);
});

test("MCP initialization precedes optional controls and survives their failure",async()=>{
 const sent=[];let receive;
 const parent={postMessage(m,target){sent.push({m,target})}};
 const win={parent,addEventListener(n,f){receive=f}};
 const nodes={};
 const document={documentElement:{scrollHeight:260},getElementById(id){
   if(id.startsWith("portal-")||id.startsWith("browser-"))throw Error("optional control unavailable");
   return nodes[id]??={value:id==="service"?"current":"login",addEventListener(){}};
 }};
 vm.runInNewContext(handoffHtml().split("<script>")[1].split("</script>")[0],{window:win,document,setTimeout:()=>1,clearTimeout(){}});
 assert.equal(sent[0].m.method,"ui/initialize");
 const origin="https://host.example";
 receive({source:parent,origin,data:{jsonrpc:"2.0",id:sent[0].m.id,result:{protocolVersion:"2026-01-26",hostCapabilities:{}}}});
 await Promise.resolve();await Promise.resolve();
 assert.equal(sent[1].m.method,"ui/notifications/initialized");
 assert.equal(sent[1].target,origin);
 assert.match(nodes.message.textContent,/indisponible/);
});
