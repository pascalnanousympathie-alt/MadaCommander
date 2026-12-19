import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {acquireLock,createRuntime,runtimeInfo,writePrivate} from "../lib/agent-runtime.mjs";
import vm from "node:vm";
const html=await fs.readFile(new URL("../index.html",import.meta.url),"utf8");
const js=html.split("<script>")[1].split("</script>")[0];
test("a live worker with a stale clock cannot claim a fresh contact",async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"contact-")),lock=await acquireLock(dir);
 t.after(async()=>{await lock.release();await fs.rm(dir,{recursive:true,force:true});});
 const rt=await createRuntime(dir,lock.owner);
 await rt.set("connected");
 for(const delta of [-95000,90000]){
  await writePrivate(path.join(dir,"runtime.json"),{state:"connected",nonce:lock.owner.nonce,updatedAt:new Date(Date.now()+delta).toISOString()});
  assert.equal((await runtimeInfo(dir)).state,"reconnecting");
  await rt.set("connected",true);
  const snapshot=await runtimeInfo(dir);
  assert.equal(snapshot.state,"connected");assert.equal(snapshot.events.length,1);
 }
});
test("dashboard ignores future, stale, invalid and disconnected samples",()=>{
 new vm.Script(js);
 const fresh=vm.runInNewContext("("+js.slice(js.indexOf("function freshContact"),js.indexOf("function expireContacts"))+")");
 for(const age of [-1,0,89999,90000,100000]){
  const a={connected:true,lastSeenAt:new Date(100000-age).toISOString()};
  assert.equal(fresh(a,100000),age>=0&&age<90000);
  assert.equal(fresh({...a,connected:false},100000),false);
 }
 assert.equal(fresh({connected:true,lastSeenAt:"bad"},100000),false);
 assert.match(js,/actions.append\(reconnect,revoke\)/);
});
test("manual retry requires a newer contact for the same pairing and respects cancellation",async()=>{
 const a={agentId:"a",name:"Test",connected:true,lastSeenAt:new Date(2000).toISOString()};
 for(const mode of ["other","fresh","stale","cancel"]){
  const el={value:"en",append(){}},env={document:{createElement:()=>({})},attempt:0,signedIn:true,jobSessionEpoch:1,words:()=>["","","timeout","new"],$:()=>el,
   setTimeout:f=>f(),stopCheck:m=>{el.result=m;},refreshAgents:async()=>{
    if(mode==="cancel")env.attempt++;
    env.dashboardAgents=[{...a,lastSeenAt:mode==="fresh"?new Date(3000).toISOString():a.lastSeenAt},{...a,agentId:"b",lastSeenAt:new Date(4000).toISOString()}];return true;
   }};
  await vm.runInNewContext("("+js.slice(js.indexOf("async function reconnectDevice"),js.indexOf('$("stopCheck").onclick'))+")",env)(a);
  assert.equal(el.result,mode==="cancel"?undefined:mode==="fresh"?"Test · new":"timeout");
 }
});
test("local assistant and connect use a complete launcher path on both systems",()=>{
 const launch=vm.runInNewContext("("+js.slice(js.indexOf("function launchCommand"),js.indexOf("function showOS"))+")");
 assert.equal(launch("projects",true),'& "$env:LOCALAPPDATA\\MadaCommander\\mada-commander.cmd" projects');
 assert.equal(launch("projects",false),'"$HOME/.local/bin/mada-commander" projects');
 assert.match(launch("run",false),/ connect$/);
});
