import test from "node:test";
import assert from "node:assert/strict";
import {setImmediate as nextTurn} from "node:timers/promises";
import {randomUUID} from "node:crypto";
import {createServer} from "node:http";
import {once} from "node:events";
import {mkdtemp, rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import * as connection from "../lib/agent-connection.mjs";
import {jobJournal} from "../lib/agent-runtime.mjs";
import {workspaceList,workspaceRead,workspaceWrite,runCommand} from "../lib/agent-operations.mjs";

const {AgentRequestError,runAgentConnection,reconcileExactJob}=connection;

function fixture(overrides){
  const stop=new AbortController(), waits=[], messages=[];
  let tick;
  const run=()=>runAgentConnection({
    signal:stop.signal,log(){},warn:x=>messages.push(x),random:()=>0.5,
    startInterval:fn=>{tick=fn;},stopInterval(){},
    heartbeat:async()=>{},poll:async()=>{throw new AgentRequestError("remote detail",503,86400000);},
    sleep:async ms=>{waits.push(ms);stop.abort();},...overrides
  });
  return {run,tick:()=>tick(),stop,waits,messages};
}

test("shutdown while reconnecting does not start a day-long sleep",async()=>{
  const f=fixture({onState:async s=>{if(s==="reconnecting")f.stop.abort();}});
  await f.run();
  assert.deepEqual(f.waits,[]);
  assert.deepEqual(f.messages,[]);
});

test("a late heartbeat rejection prevents a new wait and poll",async()=>{
  let count=0, rejectHeartbeat, polls=0;
  const f=fixture({
    heartbeat:async()=>{if(++count===2)await new Promise((_,reject)=>{rejectHeartbeat=reject;});},
    poll:async()=>{
      polls++;f.tick();await nextTurn();
      setImmediate(()=>rejectHeartbeat(new AgentRequestError("denied",403)));
      throw new AgentRequestError("connection dropped",0,86400000);
    },
    onState:async s=>{if(s==="reconnecting")await nextTurn();}
  });
  await assert.rejects(f.run,e=>e.status===403);
  assert.deepEqual(f.waits,[]);
  assert.equal(polls,1);
});

test("concurrent failures honor the longer retry hint and omit upstream diagnostics",async()=>{
  for(const [pollDelay,beatDelay] of [[60000,4000],[4000,60000]]){
    let beats=0;
    const f=fixture({
      heartbeat:async()=>{if(++beats===2)throw new AgentRequestError("remote detail",429,beatDelay);},
      poll:async()=>{f.tick();await nextTurn();throw new AgentRequestError("remote detail",503,pollDelay);}
    });
    await f.run();
    assert.deepEqual(f.waits,[60000]);
    assert.equal(f.messages.length,1);
    assert.doesNotMatch(f.messages[0],/remote detail/);
  }
});

test("backoff never starts an extra heartbeat during asynchronous state persistence",async()=>{
  let beats=0;
  const f=fixture({
    heartbeat:async()=>{beats++;},
    onState:async s=>{if(s==="reconnecting"){f.tick();await nextTurn();}}
  });
  await f.run();
  assert.equal(beats,1);
  assert.doesNotMatch(f.messages[0],/remote detail/);
});

test("contradictory recovery responses preserve the local guard against replay",async()=>{
  for(const ack of [{ok:true,status:"running"},{ok:true,alreadySettled:true,status:"queued"},
                    {ok:true,alreadySettled:"false"},{ok:true,alreadySettled:true}]){
    let calls=0;
    await assert.rejects(()=>reconcileExactJob({
      jobId:randomUUID(),warn(){},sleep:async()=>assert.fail("no retries on conflicts"),
      request:async b=>{calls++;return b.recoveryProbe?{ok:true,alreadySettled:false,status:"running"}:ack;}
    }),e=>e.status===409);
    assert.equal(calls,2);
  }
});

test("strict journal clearing accepts only consistent probes and completion responses",()=>{
  const {isSettledProbe,validateCompletion}=connection;
  for(const status of ["succeeded","failed","cancelled"]){
    assert.equal(isSettledProbe({ok:true,status,alreadySettled:true}),true);
    assert.equal(validateCompletion({ok:true,status,alreadySettled:true}),true);
  }
  assert.equal(isSettledProbe({ok:true,status:"running",alreadySettled:false}),false);
  for(const r of [{ok:false,alreadySettled:true,status:"succeeded"},{ok:true,alreadySettled:true,status:"running"},{ok:true,status:"running"}]){
    assert.throws(()=>isSettledProbe(r),e=>e.status===409);
  }
  assert.equal(validateCompletion({ok:true},"succeeded"),false);
  assert.throws(()=>validateCompletion({ok:true,status:"failed",alreadySettled:true},"succeeded"),e=>e.status===409);
  assert.throws(()=>validateCompletion({ok:true,status:"succeeded"}),e=>e.status===409);
});

// The HTTP peer is a local fixture. Use an actual socket closure (after
// settlement), real project I/O and a new journal handle on reconnection.
test("lost acknowledgement over HTTP resumes one job without a second write",{timeout:15000},async t=>{
  const root=await mkdtemp(join(tmpdir(),"mada-resume-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const project={path:root},jobId=randomUUID();
  let mutations=0,probes=0,settled=false,effects=0;
  const server=createServer(async(req,res)=>{
    const chunks=[];
    for await(const chunk of req)chunks.push(chunk);
    const body=JSON.parse(Buffer.concat(chunks).toString());
    if(req.method!=="POST"||req.url!=="/complete"||body.jobId!==jobId){
      res.writeHead(400);res.end();return;
    }
    if(body.recoveryProbe){
      probes++;
      res.end(JSON.stringify({ok:true,status:settled?"succeeded":"running",alreadySettled:settled}));
    }else{
      mutations++;
      settled=true;
      res.destroy();
    }
  });
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  t.after(()=>{server.closeAllConnections();server.close();});
  const serverBaseUrl="http://127.0.0.1:"+server.address().port;
  const identity={agentId:randomUUID(),serverBaseUrl};
  const journal=()=>jobJournal(root,identity);
  async function send(body){
    try{
      const r=await fetch(serverBaseUrl+"/complete",{
        method:"POST",body:JSON.stringify(body),signal:AbortSignal.timeout(3000)
      });
      return await r.json();
    }catch{throw new AgentRequestError("disconnected");}
  }
  const stop=new AbortController(),waits=[];
  let beats=0,polls=0;
  await runAgentConnection({
    signal:stop.signal,log(){},warn(){},random:()=>0.5,
    heartbeat:async()=>{assert.ok(++beats<=2);},
    sleep:async ms=>{waits.push(ms);},
    poll:async()=>{
      assert.ok(++polls<=2);
      const j=journal(),prior=await j.read();
      if(prior){
        assert.equal(prior.phase,"finished");
        const probe=await send({jobId:prior.jobId,recoveryProbe:true,status:"failed"});
        assert.equal(connection.isSettledProbe(probe),true);
        await j.clear(prior.jobId);
        stop.abort();
        return;
      }
      await j.start(jobId);
      effects++;
      assert.equal((await workspaceWrite(project,"result.txt","done")).created,true);
      await j.finish(jobId);
      await send({jobId,status:"succeeded"});
      assert.fail("the acknowledgement should be lost");
    }
  });
  assert.deepEqual([effects,mutations,probes,beats,polls],[1,1,1,2,2]);
  assert.deepEqual(waits,[3000]);
  assert.equal(await journal().read(),null);
  assert.equal((await workspaceRead(project,"result.txt")).content,"done");
});

test("parallel project fixtures retain independent contents after retries",async t=>{
  await Promise.all(["A","B"].map(async label=>{
    const root=await mkdtemp(join(tmpdir(),"mada-project-"));
    t.after(()=>rm(root,{recursive:true,force:true}));
    const project={path:root};
    const stop=new AbortController();
    let calls=0,edits=0,retries=0;
    await runAgentConnection({
      signal:stop.signal,log(){},warn(){},random:()=>0.5,heartbeat:async()=>{},
      sleep:async ms=>{if(ms===3000)retries++;else assert.equal(ms,15000);},
      poll:async()=>{
        if(++calls%5===0)throw new AgentRequestError("temporary",503);
        const value=label+" "+edits;
        assert.equal((await workspaceWrite(project,"note.txt",value)).created,edits===0);
        assert.equal((await workspaceRead(project,"note.txt")).content,value);
        if(++edits===40)stop.abort();
      }
    });
    assert.deepEqual([calls,edits,retries],[49,40,9]);
    assert.equal((await workspaceList(project)).totalCount,1);
    assert.equal((await workspaceRead(project,"note.txt")).content,label+" 39");
    await assert.rejects(()=>workspaceRead(project,"../note.txt"));
    const version=await runCommand(project,"node",["--version"]);
    assert.equal(version.exitCode,0);
    assert.equal(version.stdout.trim(),process.version);
  }));
});
