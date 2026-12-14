import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { ACTION_CENTER_URI, ACTION_CENTER_MIME, actionCenterTools, actionCenterDescriptor, actionCenterResource } from "../lib/secure-action-center.mjs";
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
 assert.deepEqual(resource._meta["openai/widgetCSP"].redirect_domains,[base]);
 assert.deepEqual([...resource.text.matchAll(/href="([^"]+)"/g)].map(x=>x[1]),[base+"/#connect",base+"/#devices"]);
 assert.doesNotMatch(resource.text,/<(?:input|textarea|form|iframe)\b/i);
 assert.doesNotMatch(resource.text,/\b(?:fetch|XMLHttpRequest|localStorage|sessionStorage|document\.cookie)\b/);
 const script=resource.text.match(/<script>([\s\S]+)<\/script>/)[1];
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
 const mockWindow={parent:{postMessage(message){sent.push(message);if(message.id){
   const result=message.method==="tools/call"?{structuredContent:{agents:[{connected:true},{connected:false}]}}:{};
   queueMicrotask(()=>onmessage({source:mockWindow.parent,data:{jsonrpc:"2.0",id:message.id,result}}));
 }}},addEventListener(type,handler){if(type==="message")onmessage=handler}};
 for(const id of ["reason","guide","status","clear","refresh","resume","account","devices"]){
  elements.set(id,{value:"agent",textContent:"",disabled:true,href:"https://mada.example/#connect",handlers:{},addEventListener(type,fn){this.handlers[type]=fn}});
 }
 const context={window:mockWindow,document:{getElementById:id=>elements.get(id)},setTimeout,clearTimeout};
 const script=actionCenterResource("https://mada.example").text.match(/<script>([\s\S]+)<\/script>/)[1];
 vm.runInNewContext(script,context);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(elements.get("refresh").disabled,false);
 assert.deepEqual(sent.map(x=>x.method),["ui/initialize","ui/notifications/initialized"]);
 await elements.get("refresh").handlers.click();
 assert.match(elements.get("status").textContent,/2 agent\(s\).*1 en ligne/);
 assert.equal(sent.at(-1).method,"tools/call");
 assert.equal(sent.at(-1).params.name,"mada_agent_status");
 assert.equal(Object.keys(sent.at(-1).params.arguments).length,0);
 await elements.get("resume").handlers.click();
 assert.equal(sent.at(-1).method,"ui/message");
 assert.match(sent.at(-1).params.content[0].text,/Ne rejoue pas automatiquement/);
 const before=sent.length;
 elements.get("clear").handlers.click();
 assert.equal(sent.length,before);
});
