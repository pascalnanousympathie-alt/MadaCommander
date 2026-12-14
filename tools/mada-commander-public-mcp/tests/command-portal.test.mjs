import test from "node:test";
import assert from "node:assert/strict";
import {PORTAL_COMMANDS,installCommandPortal,parsePortalCommand} from "../lib/command-portal.mjs";
const A="11111111-1111-4111-8111-111111111111",B="22222222-2222-4222-8222-222222222222",J="33333333-3333-4333-8333-333333333333";
function fixture(){
 const ids=["portal-load","portal-target","portal-command","portal-manual","portal-manual-row","portal-timeout","portal-preview","portal-approve","portal-send","portal-check","portal-new","portal-reconciled","portal-reconcile-row","portal-status","portal-result"];
 const nodes=Object.fromEntries(ids.map(id=>[id,{value:"",checked:false,disabled:false,textContent:"",children:[],handlers:{},addEventListener(n,f){this.handlers[n]=f;},replaceChildren(){this.children=[];},appendChild(n){this.children.push(n);}}]));
 nodes["portal-timeout"].value="120000";
 const sent=[];let handler;
 const old=globalThis.document;globalThis.document={createElement(){return{value:"",textContent:""};}};
 installCommandPortal(id=>nodes[id],async(method,params)=>{sent.push({method,params});return handler(params.name,params.arguments);},()=>({}),PORTAL_COMMANDS,parsePortalCommand);
 return {nodes,sent,set(f){handler=f;},async click(id,event="click"){await nodes["portal-"+id].handlers[event]();},cleanup(){if(old===undefined)delete globalThis.document;else globalThis.document=old;}};
}
test("fixed terminal templates exclude arbitrary shell or credential inputs",()=>{
 assert.equal(Object.keys(PORTAL_COMMANDS).length,19);
 for(const [line,[program,args]] of Object.entries(PORTAL_COMMANDS)){
  assert.equal(line,[program,...args].join(" "));
  assert.ok(["node","npm","git","python3","java","./gradlew"].includes(program));
 }
 assert.equal(Object.hasOwn(PORTAL_COMMANDS,"npm run build; cat .env"),false);
 assert.equal(Object.hasOwn(PORTAL_COMMANDS,"__proto__"),false);
});
test("explicit target, exact template and approval are required; direct MCP job and result",async()=>{
 const f=fixture();try{
  f.set((name,args)=>{
   if(name==="mada_list_projects")return {structuredContent:{projects:[{name:"General workspace",projectId:"workspace",agentId:A,agentConnected:true},{name:"General workspace",projectId:"workspace",agentId:B,agentConnected:true},{name:"Offline",projectId:"offline",agentId:A,agentConnected:false}]}};
   if(name==="mada_run_command")return {structuredContent:{jobId:J,status:"queued",operation:"run_command",projectId:"workspace"}};
   if(name==="mada_job_status")return {structuredContent:{jobId:J,projectId:"workspace",profile:"run_command",status:"succeeded",result:{exitCode:0,timedOut:false,stdout:"PRIVATE_RAW_OUTPUT"}}};
   throw Error("unexpected");
  });
  await f.click("load");assert.equal(f.nodes["portal-target"].children.length,3);
  f.nodes["portal-target"].value=B+"/workspace";await f.click("target","change");
  f.nodes["portal-command"].value="npm test";await f.click("command","change");
  await f.click("send");assert.equal(f.sent.length,1);
  f.nodes["portal-approve"].checked=true;await f.click("approve","change");await f.click("send");
  assert.deepEqual(f.sent[1],{method:"tools/call",params:{name:"mada_run_command",arguments:{projectId:"workspace",agentId:B,program:"npm",args:["test"],cwd:".",timeoutMs:120000}}});
  await f.click("send");assert.equal(f.sent.length,2);
  await f.click("check");assert.match(f.nodes["portal-status"].textContent,/succeeded/);assert.match(f.nodes["portal-result"].textContent,/Code de sortie : 0/);assert.doesNotMatch(f.nodes["portal-result"].textContent,/PRIVATE_RAW_OUTPUT/);
  await f.click("new");assert.equal(f.nodes["portal-send"].disabled,true);
 }finally{f.cleanup();}
});
test("invalid commands never leave the widget; interrupted job is not resent",async()=>{
 const f=fixture();try{
  f.set(name=>{if(name==="mada_list_projects")return {structuredContent:{projects:[{name:"QA",projectId:"workspace",agentId:A,agentConnected:true}]}};throw Error("timeout");});
  await f.click("load");f.nodes["portal-target"].value=A+"/workspace";await f.click("target","change");
  f.nodes["portal-command"].value="npm test; echo SECRET_FIXTURE";await f.click("command","change");
  f.nodes["portal-approve"].checked=true;await f.click("send");assert.equal(f.sent.length,1);
  f.nodes["portal-command"].value="node --version";await f.click("command","change");f.nodes["portal-approve"].checked=true;await f.click("approve","change");await f.click("send");
  assert.equal(f.sent.length,2);assert.match(f.nodes["portal-status"].textContent,/non confirmée/);
  f.nodes["portal-approve"].checked=true;await f.click("send");assert.equal(f.sent.length,2);
  assert.equal(f.nodes["portal-new"].disabled,true);
  await f.click("new");assert.equal(f.nodes["portal-command"].disabled,true);
  f.nodes["portal-reconciled"].checked=true;await f.click("reconciled","change");assert.equal(f.nodes["portal-new"].disabled,false);await f.click("new");assert.equal(f.nodes["portal-command"].disabled,false);
 }finally{f.cleanup();}
});

test("manual command grammar accepts only bounded nonsecret formats",()=>{
 const parse=x=>parsePortalCommand(x,PORTAL_COMMANDS);
 assert.deepEqual(parse("node --check src/main.test.js"),{program:"node",args:["--check","src/main.test.js"]});
 assert.deepEqual(parse("git log -n 20 --oneline"),{program:"git",args:["log","-n","20","--oneline"]});
 for(const bad of ["node --check ../app.js","node --check /tmp/app.js","node --check .hidden/app.js","node --check src//app.js","node --check src/../app.js","node --check src/token.js","node --check node_modules/index.js","node --check src/.env.js","node --check src/app.js; ls","node --check -e.js","node -e 1","git log -n 21 --oneline","git log -n 00 --oneline","npm run build\nls","curl https://example.com","OTP=123456","__proto__", "a".repeat(181)])assert.equal(parse(bad),null,bad);
});
test("manual preview and timeout changes require new explicit approval",async()=>{
 const f=fixture();try{
  f.set((name,args)=>{
   if(name==="mada_list_projects")return {structuredContent:{projects:[{name:"QA",projectId:"workspace",agentId:A,agentConnected:true}]}};
   if(name==="mada_run_command")return {structuredContent:{jobId:J,status:"queued",operation:"run_command",projectId:"workspace"}};
   if(name==="mada_job_status")return {structuredContent:{jobId:J,projectId:"workspace",profile:"run_command",status:"succeeded",result:{exitCode:1,timedOut:false,stdout:"raw"}}};
   throw Error("unexpected");
  });
  await f.click("load");f.nodes["portal-target"].value=A+"/workspace";await f.click("target","change");
  f.nodes["portal-command"].value="__manual__";await f.click("command","change");
  f.nodes["portal-manual"].value="node --check src/main.js";await f.click("manual","input");
  assert.match(f.nodes["portal-preview"].textContent,/node --check src\/main\.js/);
  f.nodes["portal-approve"].checked=true;await f.click("approve","change");
  f.nodes["portal-manual"].value="node --check other.js";await f.click("send");assert.equal(f.sent.length,1);
  await f.click("manual","input");f.nodes["portal-approve"].checked=true;await f.click("approve","change");
  f.nodes["portal-timeout"].value="300000";await f.click("timeout","change");await f.click("send");assert.equal(f.sent.length,1);
  f.nodes["portal-approve"].checked=true;await f.click("approve","change");await f.click("send");
  assert.deepEqual(f.sent[1].params.arguments,{projectId:"workspace",agentId:A,program:"node",args:["--check","other.js"],cwd:".",timeoutMs:300000});
  assert.equal(f.nodes["portal-manual"].value,"");
  await f.click("check");assert.match(f.nodes["portal-status"].textContent,/succès de la commande non établi/);
  assert.doesNotMatch(f.nodes["portal-result"].textContent,/raw/);
 }finally{f.cleanup();}
});
test("recognized version only, never arbitrary stdout",async()=>{
 const f=fixture();try{
  f.set(name=>{
   if(name==="mada_list_projects")return {structuredContent:{projects:[{name:"QA",projectId:"workspace",agentId:A,agentConnected:true}]}};
   if(name==="mada_run_command")return {structuredContent:{jobId:J,status:"queued",operation:"run_command",projectId:"workspace"}};
   return {structuredContent:{jobId:J,projectId:"workspace",profile:"run_command",status:"succeeded",result:{exitCode:0,timedOut:false,stdout:"v26.4.0\n",stderr:"private"}}};
  });
  await f.click("load");f.nodes["portal-target"].value=A+"/workspace";await f.click("target","change");
  f.nodes["portal-command"].value="node --version";await f.click("command","change");f.nodes["portal-approve"].checked=true;await f.click("approve","change");await f.click("send");await f.click("check");
  assert.match(f.nodes["portal-result"].textContent,/Version : v26\.4\.0/);assert.doesNotMatch(f.nodes["portal-result"].textContent,/private/);
 }finally{f.cleanup();}
});
