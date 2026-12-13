import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {setTimeout as sleep} from "node:timers/promises";
import {httpsOrigin} from "./smoke-origin.mjs";
import {failureDetails,independentTransportProbe,boundedRequestTimeout} from "./soak-diagnostics.mjs";
const args=process.argv.slice(2),options=new Map();
for(let i=0;i<args.length;i+=2){
 if(!["--duration-seconds","--interval-seconds","--termux-agent","--request-origin","--request-timeout-ms"].includes(args[i])||options.has(args[i])||args[i+1]===undefined)throw Error("Invalid soak options");
 options.set(args[i],args[i+1]);
}
function integer(key,def,min,max){const x=Number(options.get(key)??def);if(!Number.isSafeInteger(x)||x<min||x>max)throw Error("Invalid bounded soak duration or interval");return x;}
const duration=integer("--duration-seconds",25200,15,39600),interval=integer("--interval-seconds",300,15,900),requestTimeoutMs=boundedRequestTimeout(options.get("--request-timeout-ms"));
const termux=options.get("--termux-agent")??"no";
assert.ok(["yes","no"].includes(termux));
if(termux==="yes")assert.equal(process.env.PREFIX,"/data/data/com.termux/files/usr");
const base=httpsOrigin(options.get("--request-origin")??"https://mada-commander-public-mcp.vercel.app","--request-origin"),start=Date.now(),deadline=start+duration*1000;
let pass=0,fail=0,pid=null,restarts=0;
const event=(data)=>console.log(JSON.stringify({at:new Date().toISOString(),...data}));
event({type:"start",durationSeconds:duration,intervalSeconds:interval,requestTimeoutMs,checkAgent:termux==="yes",requestOrigin:base});
do{
 let stage="agent-status",httpStatus=null;
 const sampleStart=Date.now(),sampleId=pass+fail+1;
 try{
  if(termux==="yes"){
   const state=execFileSync("sv",["status",process.env.PREFIX+"/var/service/mada-commander"],{encoding:"utf8",timeout:5000});
   const worker=/^run: .*?\(pid (\d+)\)/.exec(state)?.[1];assert.ok(worker);
   if(pid!==null&&worker!==pid)restarts++;pid=worker;
  }
  stage="health-http";
  const health=await fetch(base+"/api/health",{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(requestTimeoutMs)});
  httpStatus=health.status;assert.equal(health.status,200);stage="health-readiness";assert.equal((await health.json()).ready,true);
  stage="mcp-http";httpStatus=null;
  const init=await fetch(base+"/mcp",{method:"POST",headers:{"content-type":"application/json",accept:"application/json, text/event-stream"},body:JSON.stringify({jsonrpc:"2.0",id:pass+fail+1,method:"initialize",params:{protocolVersion:"2025-06-18",capabilities:{},clientInfo:{name:"mada-private-soak",version:"1.0"}}}),signal:AbortSignal.timeout(requestTimeoutMs),redirect:"error"});
  httpStatus=init.status;assert.equal(init.status,200);stage="mcp-initialize";assert.equal((await init.json()).result?.serverInfo?.name,"mada-commander-public");
  pass++;event({type:"sample",sampleId,elapsedMs:Date.now()-sampleStart,ok:true,pass,fail,restarts});
 }catch(e){
  fail++;event({type:"sample",sampleId,elapsedMs:Date.now()-sampleStart,ok:false,pass,fail,restarts,stage,httpStatus,...failureDetails(e)});
  // Independent TLS probes add evidence only. Never retry or forgive a failed sample.
  if(termux==="yes"&&(stage==="health-http"||stage==="mcp-http")){
   try{event({type:"transport-diagnostic",sampleId,...await independentTransportProbe(base)});}
   catch{event({type:"transport-diagnostic",sampleId,unavailable:true});}
  }
 }
 const remaining=deadline-Date.now();if(remaining<=0)break;
 await sleep(Math.min(interval*1000,remaining));
}while(true);
event({type:"summary",durationSeconds:Math.round((Date.now()-start)/1000),pass,fail,restarts,ok:fail===0&&restarts===0});
if(fail||restarts)process.exitCode=1;
