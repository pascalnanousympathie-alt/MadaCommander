import test from "node:test";
import assert from "node:assert/strict";
import { AgentRequestError, reconcileExactJob } from "../lib/agent-connection.mjs";
const jobId="11111111-1111-4111-8111-111111111111";
const running={ok:true,status:"running",alreadySettled:false};
const settled={ok:true,status:"succeeded",alreadySettled:true};
const opts=(request,extra={})=>({jobId,request,sleep:async()=>{},warn:()=>{},random:()=>0.5,...extra});
test("already settled recovery makes no completion mutation",async()=>{
 const calls=[];assert.deepEqual(await reconcileExactJob(opts(async b=>{calls.push(b);return settled})),{alreadySettled:true});
 assert.deepEqual(calls,[{jobId,status:"failed",recoveryProbe:true}]);
});
test("lost completion response probes again without repeating a settled mutation",async()=>{
 const calls=[],waits=[];let committed=false;const logs=[];
 const r=await reconcileExactJob(opts(async b=>{
  calls.push(b);if(b.recoveryProbe)return committed?settled:running;
  assert.equal(b.recovery,true);committed=true;throw new AgentRequestError("connection timeout");
 },{sleep:async ms=>waits.push(ms),warn:x=>logs.push(x)}));
 assert.deepEqual(r,{alreadySettled:true});assert.equal(calls.filter(b=>b.recovery).length,1);
 assert.equal(calls.filter(b=>b.recoveryProbe).length,2);assert.deepEqual(waits,[3000]);assert.equal(logs[0],"Recovery attempt 1/3; phase=complete; status=0.");
 assert.ok(calls.every(b=>b.jobId===jobId&&b.status==="failed"));
});
test("retryable failure before settlement can recover exact inspected job",async()=>{
 let probes=0,mutations=0;
 const r=await reconcileExactJob(opts(async b=>{
  if(b.recoveryProbe){if(++probes===1)throw new AgentRequestError("unavailable",503);return running;}
  mutations++;return {ok:true};
 }));
 assert.deepEqual(r,{alreadySettled:false});assert.equal(probes,2);assert.equal(mutations,1);
});
test("permanent authentication error and conflicts never retry or mutate",async()=>{
 for(const status of [400,401,403,404,409]){
  let calls=0;await assert.rejects(()=>reconcileExactJob(opts(async()=>{calls++;throw new AgentRequestError("fixture",status)},{sleep:async()=>assert.fail("must not retry")})),e=>e.status===status);assert.equal(calls,1);
 }
});
test("bounded retry exhaustion preserves unresolved state and sanitizes logs",async()=>{
 let n=0;const logs=[],waits=[];
 await assert.rejects(()=>reconcileExactJob(opts(async b=>{n++;assert.equal(b.recoveryProbe,true);throw new AgentRequestError("SECRET_FIXTURE_NEVER_LOG")},{warn:x=>logs.push(x),sleep:async ms=>waits.push(ms)})),/SECRET_FIXTURE_NEVER_LOG/);
 assert.equal(n,3);assert.deepEqual(waits,[3000,6000]);assert.equal(logs.length,3);assert.ok(!JSON.stringify(logs).includes("SECRET_FIXTURE"));
});
test("long retry-after is respected by stopping manual recovery",async()=>{
 let n=0;await assert.rejects(()=>reconcileExactJob(opts(async()=>{n++;throw new AgentRequestError("rate limit",429,60000)},{sleep:async()=>assert.fail("cannot retry early")})),e=>e.status===429);assert.equal(n,1);
});
test("unknown state and invalid job ID fail closed without completion",async()=>{
 for(const probe of [{ok:false},{ok:true,status:"queued",alreadySettled:false},{ok:true,status:"running",alreadySettled:true}]){
  let n=0;await assert.rejects(()=>reconcileExactJob(opts(async b=>{n++;assert.equal(b.recoveryProbe,true);return probe})),e=>e.status===409);assert.equal(n,1);
 }
 await assert.rejects(()=>reconcileExactJob(opts(async()=>assert.fail("no request"),{jobId:"invalid"})),/Invalid recovery job ID/);
});
