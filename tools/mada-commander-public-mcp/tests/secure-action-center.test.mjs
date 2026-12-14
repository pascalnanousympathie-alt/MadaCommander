import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { ACTION_CENTER_URI, ACTION_CENTER_MIME, actionCenterTools, actionCenterDescriptor, actionCenterResource } from "../lib/secure-action-center.mjs";
import { validateExtra } from "../lib/catalog.mjs";
test("action center adds UI only to existing authenticated support tool",()=>{
 const input=[{name:"mada_support",securitySchemes:[{type:"oauth2",scopes:["mada:workspace"]}],annotations:{readOnlyHint:true}},{name:"mada_agent_status"}];
 const result=actionCenterTools(input);
 assert.equal(result.length,input.length);
 assert.equal(result[1],input[1]);
 assert.equal(result[0]._meta.ui.resourceUri,ACTION_CENTER_URI);
 assert.deepEqual(result[0].securitySchemes,input[0].securitySchemes);
 assert.deepEqual(result[0].annotations,input[0].annotations);
 assert.equal(input[0]._meta,undefined);
 assert.equal(actionCenterDescriptor().mimeType,ACTION_CENTER_MIME);
});
test("action center resource contains only fixed official links and no secret capture",()=>{
 const base="https://mada.example";
 const resource=actionCenterResource(base);
 assert.equal(resource.uri,ACTION_CENTER_URI);
 assert.deepEqual(resource._meta.ui.csp,{connectDomains:[],resourceDomains:[],frameDomains:[]});
 assert.ok(resource._meta["openai/widgetCSP"].redirect_domains.includes(base));
 assert.ok(resource._meta["openai/widgetCSP"].redirect_domains.includes("https://github.com"));
 assert.deepEqual([...resource.text.matchAll(/href="([^"]+)"/g)].map(x=>x[1]),[base+"/#connect",base+"/#devices"]);
 assert.deepEqual([...resource.text.matchAll(/<input\b[^>]*>/g)].map(x=>x[0]),['<input id="acknowledged" type="checkbox">']);
 assert.doesNotMatch(resource.text,/<(?:textarea|form|iframe)\b/i);
 assert.doesNotMatch(resource.text,/\b(?:fetch|XMLHttpRequest|localStorage|sessionStorage|document\.cookie)\b/);
 const script=resource.text.match(/<script>([\s\S]+)<\/script>/)[1];
 const config=JSON.parse(resource.text.match(/<script id="mada-config" type="application\/json">([\s\S]+)<\/script>/)[1]);
 assert.equal(config.routes.github.routes.reset,"https://github.com/password_reset");
 assert.equal(config.routes.google.routes.reset,"https://accounts.google.com/signin/recovery");
 assert.ok(Object.values(config.routes).every(p=>Object.values(p.routes).every(u=>new URL(u).protocol==="https:")));
 assert.ok(validateExtra("mada_support",{}));
 assert.ok(validateExtra("mada_support",{reason:"mfa",provider:"google"}));
 assert.ok(!validateExtra("mada_support",{password:"not-a-secret-fixture"}));
 assert.ok(!validateExtra("mada_support",{provider:"https://example.invalid"}));
 assert.doesNotThrow(()=>new vm.Script(script));
 for(const value of ["http://mada.example","https://user:pass@mada.example","https://mada.example/?redirect=x","https://mada.example/path","javascript:alert(1)"]){
  assert.throws(()=>actionCenterResource(value));
 }
 assert.doesNotThrow(()=>actionCenterResource("http://127.0.0.1:8789"));
});
test("panel host bridge calls only status and fixed user-requested follow-up",async()=>{
 const elements=new Map();
 const sent=[];
 let onmessage;
 const jobId="12345678-1234-1234-1234-123456789abc";
 const mockWindow={parent:{postMessage(message){sent.push(message);if(message.id){
   const result=message.method==="tools/call"?(message.params.name==="mada_job_status"?{structuredContent:{jobId,status:"failed",result:null,error:""}}:{structuredContent:{agents:[{connected:true},{connected:false}]}}):{};
   queueMicrotask(()=>onmessage({source:mockWindow.parent,data:{jsonrpc:"2.0",id:message.id,result}}));
 }}},addEventListener(type,handler){if(type==="message")onmessage=handler}};
 const resource=actionCenterResource("https://mada.example").text;
 for(const id of ["reason","provider","guide","destination","status","clear","refresh","resume","account","devices","job-check","job-info","acknowledged","mada-config"]){
  elements.set(id,{value:id==="provider"?"mada":"agent",textContent:"",disabled:true,checked:false,hidden:false,href:"https://mada.example/#connect",handlers:{},removeAttribute(key){delete this[key]},addEventListener(type,fn){this.handlers[type]=fn}});
 }
 elements.get("mada-config").textContent=resource.match(/<script id="mada-config" type="application\/json">([\s\S]+)<\/script>/)[1];
 const context={window:mockWindow,document:{getElementById:id=>elements.get(id)},setTimeout,clearTimeout,URL};
 const script=resource.match(/<script>([\s\S]+)<\/script>/)[1];
 vm.runInNewContext(script,context);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(elements.get("refresh").disabled,false);
 assert.deepEqual(sent.map(x=>x.method),["ui/initialize","ui/notifications/initialized"]);
 await elements.get("refresh").handlers.click();
 assert.match(elements.get("status").textContent,/2 agent\(s\).*1 en ligne/);
 assert.equal(sent.at(-1).method,"tools/call");
 assert.equal(sent.at(-1).params.name,"mada_agent_status");
 assert.equal(Object.keys(sent.at(-1).params.arguments).length,0);
 assert.equal(elements.get("resume").disabled,true);
 onmessage({source:mockWindow.parent,data:{jsonrpc:"2.0",method:"ui/notifications/tool-input",params:{arguments:{jobId,provider:"github",reason:"reset"}}}});
 assert.equal(elements.get("account").href,"https://github.com/password_reset");
 await elements.get("job-check").handlers.click();
 assert.equal(sent.at(-1).params.name,"mada_job_status");
 assert.equal(sent.at(-1).params.arguments.metadataOnly,true);
 assert.match(elements.get("job-info").textContent,/failed/);
 const beforeAck=sent.length;
 await elements.get("resume").handlers.click();
 assert.equal(sent.length,beforeAck);
 elements.get("acknowledged").checked=true;
 elements.get("acknowledged").handlers.change();
 await elements.get("resume").handlers.click();
 assert.equal(sent.at(-1).method,"ui/message");
 assert.match(sent.at(-1).params.content[0].text,new RegExp(jobId));
 assert.match(sent.at(-1).params.content[0].text,/pas.*preuve|pas cette déclaration comme une preuve/);
 assert.match(sent.at(-1).params.content[0].text,/Ne rejoue pas automatiquement/);
 const before=sent.length;
 elements.get("clear").handlers.click();
 assert.equal(sent.length,before);
});
