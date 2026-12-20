import {setTimeout as delay} from "node:timers/promises";

export class AgentRequestError extends Error {
  constructor(message,status=0,retryAfterMs=0){
    super(message);this.name="AgentRequestError";this.status=status;this.retryAfterMs=retryAfterMs;
  }
}
export function retryable(error){
  return error instanceof AgentRequestError &&
    (error.status===0||error.status===408||error.status===425||error.status===429||
      (error.status>=500&&error.status<=599));
}
export function retryAfter(value,now=Date.now()){
  if(typeof value!=="string"||value.length>100)return 0;
  const ms=/^\d+$/.test(value)?Number(value)*1000:Date.parse(value)-now;
  return Number.isFinite(ms)&&ms>0?Math.min(ms,86400000):0;
}
export function reconnectDelay(attempt,error,random=Math.random){
  const base=Math.min(60000,3000*2**Math.min(5,Math.max(0,attempt-1)));
  const jitter=Math.min(60000,Math.max(2500,Math.round(base*(0.85+0.3*random()))));
  return Math.max(jitter,error?.retryAfterMs||0);
}

export async function runAgentConnection({
  heartbeat,poll,once=false,log=console.log,warn=console.error,
  sleep=(ms,signal)=>delay(ms,undefined,{signal}),random=Math.random,
  now=Date.now,startInterval=setInterval,stopInterval=clearInterval,
  signal,onState=async()=>{},pollIntervalMs=15000
}){
  if(![15000,30000].includes(pollIntervalMs))throw Error("Unsupported polling interval.");
  // --once is deliberately bounded. Failures are nonzero exit status,
  // not an apparently successful execution or an unbounded background retry.
  if(once){if(signal?.aborted)return;await heartbeat();await onState("connected");if(!signal?.aborted)await poll();log("One polling cycle finished.");return;}
  let connected=false,heartbeatHealthy=false,failures=0,lastHeartbeat=-Infinity;
  let pendingHeartbeat=null,backgroundError=null,sleepController=null,stopping=false;
  function sendHeartbeat(){
    if(!pendingHeartbeat){
      pendingHeartbeat=Promise.resolve().then(heartbeat).then(()=>{lastHeartbeat=now();})
        .finally(()=>{pendingHeartbeat=null;});
    }
    return pendingHeartbeat;
  }
  async function wait(ms){
    if(stopping||backgroundError)return;
    const controller=new AbortController();
    sleepController=controller;
    try{await sleep(ms,controller.signal);}
    catch(error){if(!controller.signal.aborted)throw error;}
    finally{if(sleepController===controller)sleepController=null;}
  }
  const onAbort=()=>{stopping=true;sleepController?.abort();};
  signal?.addEventListener("abort",onAbort,{once:true});
  if(signal?.aborted)onAbort();
  const takeBackgroundError=()=>{const e=backgroundError;backgroundError=null;return e;};
  // An independent heartbeat keeps long-running jobs visible, but does not
  // create a second network retry loop while the service is unreachable.
  const timer=startInterval(()=>{
    if(stopping||!heartbeatHealthy||pendingHeartbeat||backgroundError)return;
    void sendHeartbeat().catch(error=>{
      if(stopping)return;
      backgroundError=error;heartbeatHealthy=false;connected=false;
      sleepController?.abort();
    });
  },30000);
  try{
    while(!stopping){
      try{
        if(backgroundError)throw takeBackgroundError();
        if(!connected||now()-lastHeartbeat>=30000){await sendHeartbeat();heartbeatHealthy=true;await onState("connected");}
        if(backgroundError)throw takeBackgroundError();
        if(stopping)break;
        await poll();
        if(backgroundError)throw takeBackgroundError();
        if(!connected){
          log(failures?"Connection restored. Resuming with saved pairing.":"Connected. Saved pairing verified.");
          connected=true;
        }
        failures=0;
        if(!stopping)await wait(pollIntervalMs);
      }catch(error){
        // Close the heartbeat gate before the first await. The bounded
        // in-flight request may carry a revocation or a longer Retry-After.
        connected=false;heartbeatHealthy=false;
        if(pendingHeartbeat)await pendingHeartbeat.catch(()=>{});
        const concurrent=takeBackgroundError();
        if(!retryable(error))throw error;
        if(concurrent&&!retryable(concurrent))throw concurrent;
        if(stopping)break;
        await onState("reconnecting");
        if(stopping)break;
        failures=Math.min(failures+1,6);
        const ms=Math.max(reconnectDelay(failures,error,random),concurrent?.retryAfterMs||0);
        warn("Connection interrupted. Retrying automatically in "+Math.ceil(ms/1000)+"s.");
        await wait(ms);
      }
    }
  }finally{
    stopping=true;
    stopInterval(timer);
    signal?.removeEventListener("abort",onAbort);
    sleepController?.abort();
    // No new jobs or heartbeat are started after shutdown. Let an already
    // submitted heartbeat settle; the transport has a bounded timeout.
    if(pendingHeartbeat)await pendingHeartbeat.catch(()=>{});
  }
}

const terminal=new Set(["succeeded","failed","cancelled"]);

// Never clear the durable journal on a partial or contradictory response.
// An undecided job must remain inspectable, even across worker restarts.
export function isSettledProbe(probe){
  if(probe?.ok===true){
    if(probe.alreadySettled===true&&terminal.has(probe.status))return true;
    if(probe.alreadySettled===false&&probe.status==="running")return false;
  }
  throw new AgentRequestError("Recovery probe returned an unexpected job state.",409);
}

// New completion returns {ok:true}. A duplicate must include the terminal
// server status. Only recovery may accept an outcome different from the one sent.
export function validateCompletion(ack,expectedStatus){
  if(ack?.ok!==true)throw new AgentRequestError("Job result acknowledgement incomplete.");
  if(ack.alreadySettled===true&&terminal.has(ack.status)&&
     (expectedStatus===undefined||ack.status===expectedStatus))return true;
  if((ack.alreadySettled===undefined||ack.alreadySettled===false)&&
     (ack.status===undefined||ack.status===(expectedStatus??"failed")))return false;
  throw new AgentRequestError("Conflicting job result acknowledgement.",409);
}

// Only the explicit, inspected recovery operation uses this bounded retry.
// The server scopes completion to agent+owner+job and treats a settled recovery
// as idempotent. Probe before each mutation; never poll or execute a job here.
// A transport failure can be ambiguous (the previous recovery may have settled).
export async function reconcileExactJob({
  jobId,request,sleep=ms=>delay(ms),random=Math.random,warn=console.error
}){
  if(typeof jobId!=="string"||! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(jobId))throw Error("Invalid recovery job ID.");
  for(let attempt=1;attempt<=3;attempt++){
    let phase="probe";
    try{
      const probe=await request({jobId,status:"failed",recoveryProbe:true});
      if(isSettledProbe(probe))return {alreadySettled:true};
      phase="complete";
      const ack=await request({jobId,status:"failed",recovery:true});
      return {alreadySettled:validateCompletion(ack)};
    }catch(error){
      // Do not include response bodies, URLs, tokens, or arbitrary remote error
      // messages in the diagnostic. Keep the original exception for the CLI.
      const status=error instanceof AgentRequestError&&Number.isInteger(error.status)?error.status:0;
      warn("Recovery attempt "+attempt+"/3; phase="+phase+"; status="+status+".");
      if(!retryable(error)||attempt===3)throw error;
      const wait=reconnectDelay(attempt,error,random);
      // Honor Retry-After without turning a manual recovery into a long-running
      // command. Do not retry early when the server requires a longer wait.
      if(wait>30000)throw error;
      await sleep(wait);
    }
  }
}
