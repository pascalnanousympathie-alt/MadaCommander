// Only fixed, public destinations may leave the private snapshot browser.
// Operator supplies an isolated, zero-cost HTTPS WebDriver gateway locally.
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {randomUUID} from "node:crypto";
import os from "node:os";
import fs from "node:fs/promises";
const run=promisify(execFile);
const sites=new Map([["example","https://example.org/"],["mada","https://mada-commander-public-mcp.vercel.app/"]]);
const packages=new Set(["com.android.chrome","org.mozilla.firefox","com.opera.browser"]);
const android=process.platform==="android"||!!process.env.ANDROID_ROOT;
const app=()=>process.env.MADA_VISIBLE_PACKAGE;
export async function deviceReady(command){
 if(os.freemem()<400*1024**2)throw Error("Low free memory");
 const stat=await fs.statfs(os.tmpdir());
 if(stat.bavail*stat.bsize<256*1024**2)throw Error("Low temporary storage");
 if(android){
  const h=await fs.open(command,"r");
  try{
   const b=Buffer.alloc(4);await h.read(b,0,4,0);
   if(b.toString("hex")!=="7f454c46")throw Error("Configure the sandboxed native Chromium executable");
  }finally{await h.close();}
 }
}
function gateway(){
 const e=process.env;
 if(e.MADA_WEBDRIVER_FREE!=="1"||!e.MADA_WEBDRIVER_TOKEN||!e.MADA_WEBDRIVER_ORIGIN)return;
 const u=new URL(e.MADA_WEBDRIVER_ORIGIN);
 if(u.protocol!=="https:"||u.origin!==e.MADA_WEBDRIVER_ORIGIN)return;
 return u.origin;
}
export async function diagnose(executable){
 let headless="configure";
 if(process.env.MADA_ENABLE_BROWSER_QA==="1"){
  try{await deviceReady(await executable());headless="untested";}catch{headless="unavailable";}
 }
 return {mode:"probe",headless,visible:android?(packages.has(app())?"untested":"configure"):"unavailable",
  cloud:gateway()?"untested":"configure",freeMiB:Math.floor(os.freemem()/1048576)};
}
export function visibleArgs(site,pkg){
 if(!packages.has(pkg)||!sites.has(site))throw Error("Browser or site not approved");
 return ["start","--user","current","-a","android.intent.action.VIEW","-d",sites.get(site),"-p",pkg];
}
export async function visible(site){
 if(!android)throw Error("Android required");
 const args=visibleArgs(site,app());
 const {stdout,stderr}=await run("/system/bin/am",args,{timeout:7000,maxBuffer:8192,shell:false});
 if(/error|denial|exception|unable to resolve/i.test(stdout+stderr)||!/Starting: Intent/i.test(stdout))throw Error("Android launch not confirmed");
 return {mode:"visible",intentAccepted:true,renderVerified:false};
}
// Opaque handles never leave the worker as WebDriver credentials.
export function remotePool(request=globalThis.fetch){
 let active=null,used=0;
 async function send(s,method,path,body){
  const r=await request(s.origin+path,{method,redirect:"error",signal:AbortSignal.timeout(8000),
   headers:{"Content-Type":"application/json",Authorization:"Bearer "+process.env.MADA_WEBDRIVER_TOKEN},
   body:body?JSON.stringify(body):undefined});
  if(!r.ok){await r.body?.cancel();throw Error("Remote request denied");}
  let size=0;const chunks=[];
  for await(const part of r.body){size+=part.length;if(size>65536)throw Error("Response too large");chunks.push(part);}
  const v=JSON.parse(Buffer.concat(chunks).toString()).value;
  if(v?.error||v===undefined)throw Error("Remote operation failed");
  return v;
 }
 async function close(s){
  if(s.path)await send(s,"DELETE",s.path);
  clearTimeout(s.timer);if(active===s)active=null;
 }
 function expire(s){
  s.timer=setTimeout(()=>close(s).catch(()=>{}),120000);s.timer.unref();
 }
 async function start(owner,site){
  const origin=gateway();
  if(!origin||!sites.has(site)||active||used>=3)throw Error("Cloud unavailable or budget exhausted");
  const s=active={owner,origin,id:randomUUID(),busy:true};used++;
  try{
   const v=await send(s,"POST","/session",{capabilities:{alwaysMatch:{browserName:"chrome",acceptInsecureCerts:false,timeouts:{pageLoad:6000,script:3000,implicit:0}}}});
   if(!/^[a-zA-Z0-9_-]{8,128}$/.test(v?.sessionId||""))throw Error();
   s.path="/session/"+v.sessionId;expire(s);
   await send(s,"POST",s.path+"/url",{url:sites.get(site)});
   const result=await inspect(s);s.busy=false;return result;
  }catch{
   // No retry of ambiguous session creation. Gateway must enforce expiry too.
   try{await close(s);}catch{s.busy=false;}
   throw Error("Cloud start failed. Verify gateway cleanup before retrying.");
  }
 }
 async function inspect(s){
  const title=await send(s,"GET",s.path+"/title");
  if(typeof title!=="string")throw Error("Remote title unavailable");
  return {sessionId:s.id,mode:"cloud",title:title==="Example Domain"?title:/^Mada Commander/.test(title)?"Mada Commander":"Other page",remaining:3-used};
 }
 async function operation(owner,id,op){
  const s=active;
  if(!s||s.id!==id)return null;
  if(s.owner!==owner||s.busy||gateway()!==s.origin)throw Error("Browser session unavailable");
  s.busy=true;
  try{
   if(op==="browser_preview_close"){await close(s);return {closed:true,mode:"cloud"};}
   if(["browser_preview_status","browser_snapshot"].includes(op))return await inspect(s);
   throw Error("Read-only cloud QA");
  }finally{s.busy=false;}
 }
 return {start,operation};
}
export const cloud=remotePool();
