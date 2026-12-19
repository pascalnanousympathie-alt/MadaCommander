import test from "node:test";
import assert from "node:assert/strict";
import {validateExtra} from "../lib/catalog.mjs";
import {runBrowser} from "../lib/browser-qa.mjs";
import {visibleArgs,remotePool} from "../lib/browser-modes.mjs";
import {installBrowserPanel} from "../lib/browser-panel.mjs";
import {handoffHtml} from "../lib/secure-handoff.mjs";
const args={directory:".",entryFile:"@demo",enableLocalJs:false,width:390,height:844};
test("backwards compatible browser capability checks and explicit opt-in",async()=>{
 const valid=a=>validateExtra("mada_browser_preview_start",a,true);
 assert.ok(valid(args));assert.ok(valid({...args,mode:"auto"}));
 for(const v of [{mode:"remote"},{site:"localhost"},{url:"https://example.org/"},{width:undefined},{confirmed:"yes"}])assert.ok(!valid({...args,...v}));
 const run=options=>runBrowser({},"a","browser_preview_start",{...args,...options});
 assert.equal((await run({mode:"probe"})).mode,"probe");
 for(const mode of ["visible","cloud"])await assert.rejects(run({mode,site:"example"}),/Confirm/);
 await assert.rejects(run({mode:"auto",site:"mada"}),/Local QA/);
 assert.throws(()=>visibleArgs("example","com.fake"));
 assert.throws(()=>visibleArgs("file:///","com.android.chrome"));
 assert.ok(visibleArgs("example","com.android.chrome").includes("https://example.org/"));
});
test("synthetic WebDriver transport limits payload, budget, ownership and retries",async t=>{
 const before={...process.env};t.after(()=>{for(const k of Object.keys(process.env))if(k.startsWith("MADA_WEBDRIVER_"))delete process.env[k];Object.assign(process.env,before);});
 Object.assign(process.env,{MADA_WEBDRIVER_FREE:"1",MADA_WEBDRIVER_TOKEN:"fixture",MADA_WEBDRIVER_ORIGIN:"https://grid.invalid"});
 const sent=[];
 const pool=remotePool(async(url,init)=>{
  assert.equal(init.redirect,"error");sent.push([url,init.method,init.body]);
  const value=url.endsWith("/session")?{sessionId:"private-id"}:url.endsWith("/title")?"Example Domain":null;
  return Response.json({value});
 });
 const s=await pool.start("account/project","example");
 assert.equal(s.title,"Example Domain");assert.ok(!JSON.stringify(s).includes("private-id"));
 assert.ok(!JSON.stringify(sent).includes("account/project"));
 await assert.rejects(pool.start("other","example"));
 await assert.rejects(pool.operation("other",s.sessionId,"browser_snapshot"));
 await assert.rejects(pool.operation("account/project",s.sessionId,"browser_fill"));
 assert.equal((await pool.operation("account/project",s.sessionId,"browser_preview_status")).title,s.title);
 assert.ok((await pool.operation("account/project",s.sessionId,"browser_preview_close")).closed);
 assert.equal(sent.at(-1)[1],"DELETE");
 assert.equal(await pool.operation("other",s.sessionId,"browser_snapshot"),null);
 let calls=0;const offline=remotePool(async()=>{calls++;throw Error("network");});
 for(let i=0;i<4;i++)await assert.rejects(offline.start("a","example"));
 assert.equal(calls,3);
});
test("panel binds an exact project, confirms start, waits and closes without replay",async()=>{
 assert.match(handoffHtml(),/id="b-panel"/);
 const controls={};const el=id=>controls[id]??={value:"",addEventListener(k,f){this[k]=f},replaceChildren(){},appendChild(){}};
 const b=id=>el("b-"+id);
 const original=globalThis.document;
 globalThis.document={createElement:()=>({})};
 try{
 b("lang").value="mg";b("mode").value="auto";b("site").value="demo";
 const calls=[];let op,checks=0;
 installBrowserPanel(el,async(name,a)=>{
  calls.push(name);
  if(name==="mada_list_projects")return {projects:[{agentConnected:true,agentId:"device",projectId:"demo",name:"Demo"}]};
  const result={projectId:"demo",jobId:"job"};
  if(name==="mada_job_status")return {...result,profile:"extended",status:checks++?"succeeded":"queued",result:{operation:op,data:op==="browser_preview_close"?{closed:true}:{sessionId:"session",mode:"headless"}}};
  op=name.slice(5);return {...result,operation:op,status:"queued"};
 });
 await b("connect").click();b("project").value="1";b("project").change();
 await b("start").click();assert.equal(calls.length,1);
 await b("start").click();await b("start").click();
 await b("poll").click();assert.equal(b("start").disabled,true);
 await b("stop").click();await b("poll").click();await b("poll").click();
 assert.equal(calls.filter(x=>x==="mada_browser_preview_start").length,1);
 assert.equal(calls.filter(x=>x==="mada_browser_preview_close").length,1);
 assert.match(b("result").textContent,/Nakatona/);
 }finally{if(original===undefined)delete globalThis.document;else globalThis.document=original;}
});
