import test from "node:test";
import assert from "node:assert/strict";
import {parseTerminalLine,installTerminalPortal} from "../lib/terminal-portal.mjs";
const A="11111111-1111-4111-8111-111111111111",B="22222222-2222-4222-8222-222222222222",S="33333333-3333-4333-8333-333333333333",J="44444444-4444-4444-8444-444444444444";
function fixture(){
 const names=["target","open-approve","open","session","mode","line","preview","line-approve","send","read","check","close","stop-approve","stop","secure","resume","new","secret-note","reconcile-row","reconciled","reconcile","status","output"];
 const nodes=Object.fromEntries(names.map(id=>[id,{value:id==="mode"?"command":"",checked:false,disabled:false,textContent:"",handlers:{},addEventListener(n,f){this.handlers[n]=f;}}]));
 let ctx={key:A+"/workspace",agentId:A,projectId:"workspace",dir:"qa-project"},handler,secureCount=0;
 const sent=[];
 const controller=installTerminalPortal(id=>nodes[id.slice(6)],async(name,args)=>{sent.push({name,args});return handler(name,args);},()=>ctx,parseTerminalLine,()=>{secureCount++;});
 return {nodes,sent,controller,context(v){ctx=v;controller.sync();},set(fn){handler=fn;},secureCount(){return secureCount;},async click(id,event="click"){await nodes[id].handlers[event]();},async approve(id){nodes[id].checked=true;await this.click(id,"change");}};
}
const queued=op=>({jobId:J,status:"queued",operation:op,projectId:"workspace"});
const done=(operation,data)=>({jobId:J,projectId:"workspace",profile:"extended",status:"succeeded",result:{operation,data},error:""});
test("nonsecret shell syntax and bounded menu responses; sensitive-looking lines rejected",()=>{
 for(const v of ["pwd","cd src && npm test","printf '%s\\n' hello","git status | head","read choice; echo done","echo ok > output.txt"])assert.equal(parseTerminalLine("command",v),v);
 for(const v of ["", " ", "password=example","echo $API_KEY","cat .env","printenv","env","ssh host","read -s value","sudo ls","123456","echo x\npwd","a".repeat(1001)])assert.equal(parseTerminalLine("command",v),null,v);
 for(const v of ["yes","non","y","1","20","continue"])assert.equal(parseTerminalLine("reply",v),v);
 for(const v of ["123456","21","my password","yes; pwd","any text"])assert.equal(parseTerminalLine("reply",v),null,v);
});
test("start and shell line are user-confirmed, target is frozen, read uses cursor, close verifies exit",async()=>{
 const f=fixture();let op="";
 f.set((name,args)=>{
  if(name==="mada_job_status"){
   if(op==="terminal_start")return done(op,{sessionId:S,running:true});
   if(op==="terminal_input")return done(op,{accepted:true});
   if(op==="terminal_read")return done(op,{sessionId:S,running:args.jobId===J&&f.sent.filter(x=>x.name==="mada_terminal_read").length===1,output:"hello\n",nextCursor:f.sent.filter(x=>x.name==="mada_terminal_read").length*6,truncated:false,exitCode:0});
   if(op==="terminal_close")return done(op,{inputClosed:true});
  }
  op=name.slice(5);return queued(op);
 });
 await f.click("open");assert.equal(f.sent.length,0);
 await f.approve("open-approve");f.context({key:B+"/workspace",agentId:B,projectId:"workspace",dir:"other"});await f.click("open");assert.equal(f.sent.length,0);
 f.context({key:A+"/workspace",agentId:A,projectId:"workspace",dir:"qa-project"});await f.approve("open-approve");await f.click("open");
 assert.deepEqual(f.sent[0],{name:"mada_terminal_start",args:{projectId:"workspace",agentId:A,directory:"qa-project"}});
 await f.click("open");assert.equal(f.sent.length,1);await f.click("check");
 assert.match(f.nodes.session.textContent,/ouverte/);
 f.context({key:B+"/workspace",agentId:B,projectId:"workspace",dir:"other"});
 f.nodes.line.value="pwd";await f.click("line","input");await f.approve("line-approve");
 f.nodes.line.value="npm test";await f.click("send");assert.equal(f.sent.length,2);
 await f.click("line","input");await f.approve("line-approve");await f.click("send");
 assert.deepEqual(f.sent[2],{name:"mada_terminal_input",args:{projectId:"workspace",agentId:A,sessionId:S,line:"npm test"}});
 assert.equal(f.nodes.line.value,"");await f.click("check");
 assert.match(f.nodes.status.textContent,/pas une preuve de succès/);
 await f.click("read");assert.equal(f.sent.at(-1).args.cursor,0);await f.click("check");assert.match(f.nodes.output.textContent,/hello/);
 f.nodes.mode.value="reply";await f.click("mode","change");f.nodes.line.value="yes";await f.click("line","input");await f.approve("line-approve");await f.click("send");assert.equal(f.sent.at(-1).args.line,"yes");await f.click("check");
 await f.click("close");await f.click("check");assert.equal(f.nodes.send.disabled,true);
 await f.click("read");assert.equal(f.sent.at(-1).args.cursor,6);await f.click("check");assert.match(f.nodes.status.textContent,/terminé/);
 await f.click("new");assert.equal(f.nodes.session.textContent,"");
});
test("secret center suspends input; sensitive output withheld; no secret sent",async()=>{
 const f=fixture();let op="";
 f.set(name=>{if(name==="mada_job_status")return op==="terminal_start"?done(op,{sessionId:S,running:true}):done(op,{sessionId:S,running:true,output:"Password: FIXTURE_NOT_A_SECRET",nextCursor:20});op=name.slice(5);return queued(op);});
 await f.approve("open-approve");await f.click("open");await f.click("check");await f.click("read");await f.click("check");
 assert.doesNotMatch(f.nodes.output.textContent,/FIXTURE_NOT_A_SECRET/);assert.equal(f.nodes.line.disabled,true);
 await f.click("resume");await f.click("secure");assert.equal(f.secureCount(),1);assert.equal(f.nodes.line.disabled,true);
 f.nodes.line.value="pwd";await f.approve("line-approve");const count=f.sent.length;await f.click("send");assert.equal(f.sent.length,count);
 await f.click("resume");f.nodes.line.value="password=fixture";await f.click("line","input");await f.approve("line-approve");await f.click("send");assert.equal(f.sent.length,count);
});
test("ambiguous start cannot be replayed; explicit reconciliation required; local denial remains authoritative",async()=>{
 const f=fixture();f.set(()=>{throw Error("timeout");});await f.approve("open-approve");await f.click("open");
 await f.approve("open-approve");await f.click("open");assert.equal(f.sent.length,1);
 assert.equal(f.nodes.reconcile.disabled,true);await f.approve("reconciled");await f.click("reconcile");
 f.set(name=>name==="mada_terminal_start"?queued("terminal_start"):{jobId:J,projectId:"workspace",profile:"extended",status:"failed",result:null});
 await f.approve("open-approve");await f.click("open");await f.click("check");assert.match(f.nodes.status.textContent,/opt-in terminal local/);assert.equal(f.nodes.line.disabled,true);
});
test("wrong session/status rejected and stop requires session-specific confirmation",async()=>{
 const f=fixture();let op="",bad=true;
 f.set(name=>{if(name==="mada_job_status"){if(op==="terminal_start")return done(op,{sessionId:S,running:true});if(op==="terminal_read")return done(op,{sessionId:bad?B:S,running:true,output:"wrong",nextCursor:4});return done(op,{stopRequested:true});}op=name.slice(5);return queued(op);});
 await f.approve("open-approve");await f.click("open");await f.click("check");
 await f.click("read");await f.click("check");assert.equal(f.nodes.output.textContent,"");assert.equal(f.nodes.read.disabled,true);
 bad=false;await f.click("check");assert.equal(f.nodes.output.textContent,"wrong");
 const count=f.sent.length;await f.click("stop");assert.equal(f.sent.length,count);await f.approve("stop-approve");await f.click("stop");assert.deepEqual(f.sent.at(-1),{name:"mada_process_stop",args:{projectId:"workspace",agentId:A,sessionId:S}});await f.click("check");assert.equal(f.nodes.send.disabled,true);
});

test("extended status must carry the matching operation and an object payload; never replay",async()=>{
 const f=fixture();let response=done("terminal_read",{sessionId:S,running:true});
 f.set(name=>name==="mada_job_status"?response:queued("terminal_start"));
 await f.approve("open-approve");await f.click("open");await f.click("check");
 assert.equal(f.nodes.session.textContent,"");assert.equal(f.nodes.open.disabled,true);
 response={...done("terminal_start",{}),result:{sessionId:S,running:true}};await f.click("check");
 assert.equal(f.nodes.session.textContent,"");
 response=done("terminal_start",[]);await f.click("check");assert.equal(f.nodes.session.textContent,"");
 response=done("terminal_start",{sessionId:S,running:true});await f.click("check");
 assert.match(f.nodes.session.textContent,/ouverte/);assert.equal(f.sent.filter(x=>x.name==="mada_terminal_start").length,1);
});
