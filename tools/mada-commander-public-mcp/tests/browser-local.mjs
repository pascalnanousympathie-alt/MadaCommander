import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {runExtra} from "../lib/workspace.mjs";
import {browserOperations} from "../lib/browser-catalog.mjs";
test("private Chromium session implements all 14 operations on a real local preview",async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),"mada-browser-local-"));
 const previous=process.env.MADA_ENABLE_BROWSER_QA;
 const p={agentId:"fixture",projectId:"browser-fixture",path:root},seen=new Set();
 const call=async(op,args,project=p)=>{const result=await runExtra(project,{op,args});seen.add(op);return result;};
 let sessionId;
 t.after(async()=>{if(sessionId)await call("browser_preview_close",{sessionId}).catch(()=>{});if(previous===undefined)delete process.env.MADA_ENABLE_BROWSER_QA;else process.env.MADA_ENABLE_BROWSER_QA=previous;await fs.rm(root,{recursive:true,force:true});});
 await fs.mkdir(path.join(root,"site"));
 await fs.writeFile(path.join(root,"site","index.html"),'<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Mada QA</title><link rel="stylesheet" href="style.css"></head><body><h1>Local preview</h1><button id="action" type="button">Change message</button><p id="message">Before click</p><label for="search">Search</label><input type="text" id="search"><p id="echo"></p><label for="color">Color</label><select id="color"><option value="red">Red</option><option value="blue">Blue</option></select><p id="selection"></p><input id="private-field" type="password" aria-label="Password"><a id="external" href="https://example.invalid/">External link</a><a id="local" href="second.html">Next local page</a><script src="app.js"></script></body></html>');
 await fs.writeFile(path.join(root,"site","style.css"),"body{font-family:sans-serif;min-height:1500px;margin:20px}button,input,select,a{display:block;margin:12px 0;}@media(max-width:500px){body{margin:10px}}");
 await fs.writeFile(path.join(root,"site","app.js"),'document.querySelector("#action").addEventListener("click",()=>{document.querySelector("#message").textContent="After click";console.warn("fixture warning")});document.querySelector("#search").addEventListener("input",e=>{document.querySelector("#echo").textContent=e.target.value});document.querySelector("#color").addEventListener("change",e=>{document.querySelector("#selection").textContent=e.target.value});');
 await fs.writeFile(path.join(root,"site","second.html"),'<html lang="en"><head><title>Second local page</title></head><body><h1>Next page</h1></body></html>');
 await fs.writeFile(path.join(root,"site",".env"),"PRIVATE_FIXTURE=excluded");
 delete process.env.MADA_ENABLE_BROWSER_QA;
 const start={directory:"site",entryFile:"site/index.html",width:800,height:600,enableLocalJs:true};
 await assert.rejects(()=>call("browser_preview_start",start),/opt-in/);
 process.env.MADA_ENABLE_BROWSER_QA="1";
 const s=await call("browser_preview_start",start);sessionId=s.sessionId;
 console.log("BROWSER_STARTED",JSON.stringify({browser:s.browser,files:s.files,excluded:s.excluded}));
 assert.equal(s.files,4);assert.ok(s.excluded>=1);assert.equal(s.privateProfile,true);
 const args={sessionId};
 assert.equal((await call("browser_preview_status",args)).viewport.width,800);
 await assert.rejects(()=>call("browser_preview_status",args,{...p,projectId:"other"}),/unavailable/);
 const before=await call("browser_snapshot",args);assert.equal(before.title,"Mada QA");assert.match(before.text,/Before click/);assert.ok(before.controls.some(c=>c.label==="Change message"));
 assert.equal((await call("browser_click",{...args,selector:"#action"})).ok,true);
 assert.match((await call("browser_snapshot",args)).text,/After click/);
 assert.equal((await call("browser_fill",{...args,selector:"#search",value:"Sample text"})).updated,true);
 assert.match((await call("browser_snapshot",args)).text,/Sample text/);
 assert.equal((await call("browser_select",{...args,selector:"#color",value:"blue"})).updated,true);
 assert.match((await call("browser_snapshot",args)).text,/blue/);
 assert.equal((await call("browser_fill",{...args,selector:"#private-field",value:"fixture"})).ok,false);
 assert.equal((await call("browser_click",{...args,selector:"#external"})).ok,false);
 assert.equal((await call("browser_click",{...args,selector:"a"})).ok,false);
 const scroll=await call("browser_scroll",{...args,dx:0,dy:700});assert.ok(scroll.scrollY>0);
 const viewport=await call("browser_viewport",{...args,width:640,height:480});assert.equal(viewport.width,640);
 const responsive=await call("browser_responsive_test",args);assert.equal(responsive.results.length,3);assert.ok(responsive.results.every(r=>r.overflowX===false));assert.deepEqual(responsive.restored,{width:640,height:480});
 const ax=await call("browser_accessibility",args);assert.ok(ax.nodes.some(n=>n.name==="Local preview"));
 const network=await call("browser_network",args);assert.ok(network.requests.some(r=>r.path==="/index.html"&&r.status===200));assert.ok(network.requests.some(r=>r.path==="/app.js"&&r.status===200));assert.ok(!network.requests.some(r=>r.path.includes(".env")));
 const consoleInfo=await call("browser_console",args);assert.ok(consoleInfo.levels.warning>=1);
 const shot=await call("browser_screenshot",{...args,destination:"preview.png"});assert.ok(shot.bytes>100);const png=await fs.readFile(path.join(root,"preview.png"));assert.equal(png.readUInt32BE(16),640);assert.equal(png.readUInt32BE(20),480);
 await assert.rejects(()=>call("browser_screenshot",{...args,destination:"preview.png"}));
 await assert.rejects(()=>call("browser_screenshot",{...args,destination:"../outside.png"}));
 assert.equal((await call("browser_click",{...args,selector:"#local"})).ok,true);
 assert.equal((await call("browser_snapshot",args)).title,"Second local page");
 assert.equal((await call("browser_preview_close",args)).closed,true);sessionId=null;
 await assert.rejects(()=>call("browser_preview_status",args));
 assert.deepEqual([...seen].sort(),Object.keys(browserOperations).sort());
 console.log("BROWSER_OPERATIONS_VERIFIED",seen.size,JSON.stringify({screenshotBytes:shot.bytes,sha256:shot.sha256}));
});

test("mobile dashboard in real Chromium with isolated account and heartbeat fixtures",async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),"mada-contact-ui-"));
 const before=process.env.MADA_ENABLE_BROWSER_QA;
 const p={agentId:"fixture",projectId:"contact",path:root};
 const call=(op,args)=>runExtra(p,{op,args});
 let sessionId;
 t.after(async()=>{
  if(sessionId)await call("browser_preview_close",{sessionId}).catch(()=>{});
  if(before===undefined)delete process.env.MADA_ENABLE_BROWSER_QA;else process.env.MADA_ENABLE_BROWSER_QA=before;
  await fs.rm(root,{recursive:true,force:true});
 });
 // Keep the dashboard logic. Replace the network client and omit unrelated setup help.
 const html=(await fs.readFile(new URL("../index.html",import.meta.url),"utf8"))
  .replace(/<h2>Installation help<\/h2>.*?<footer/,"</section><footer")
  .replace(/async function api\(url,.*?\n}/s,"async function api(url){return (await fetch(url)).json();}");
 const fixture=`<script>
 location.hash="devices";
 let tick=0;
 window.fetch=async url=>{
  const stamp=Date.now()+(++tick);
  const agent=(id,age)=>({name:id,agentId:id,connected:true,lastSeenAt:new Date(stamp-age).toISOString()});
  const data={
   "/api/health":{ready:true},"/api/auth/session":{authenticated:true,email:"fixture@example.invalid"},
   "/api/plan":{remaining:null,used:0},"/api/jobs":{jobs:[]},"/api/oauth/connections":{connections:[]},
   "/api/agent/list":{serverTime:stamp,agents:[agent("Current",0),agent("Expired",120000)]}
  };
  return new Response(JSON.stringify(data[url]||{}));
 };
 </script>`;
 await fs.mkdir(path.join(root,"site"));
 await fs.writeFile(path.join(root,"site","index.html"),html.replace("<script>",()=>fixture+"<script>"));
 process.env.MADA_ENABLE_BROWSER_QA="1";
 ({sessionId}=await call("browser_preview_start",{directory:"site",entryFile:"site/index.html",width:390,height:844,enableLocalJs:true}));
 const screen=async()=> (await call("browser_snapshot",{sessionId})).text;
 const first=await screen();
 assert.match(first,/Current\s*Connected/);assert.match(first,/Offline devices/);assert.doesNotMatch(first,/Expired\s*Offline/);
 assert.match(first,/Browse folders/);
 assert.match(first,/Reconnect\s*Revoke/);
 await call("browser_click",{sessionId,selector:"#agents .agent:first-child .deviceActions button:first-child"});
 assert.match(await screen(),/New signal received/);
 console.log("CONTACT_UI_CHROMIUM_FIXTURE_VERIFIED");
});

test("AUTO runs a synthetic mobile page in private Chromium and releases capacity",async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),"mada-mode-"));
 const p={agentId:"qa-device",projectId:"qa",path:root};
 const prev=process.env.MADA_ENABLE_BROWSER_QA;process.env.MADA_ENABLE_BROWSER_QA="1";
 const call=(op,args)=>runExtra(p,{op,args});
 let sessionId;
 t.after(async()=>{if(sessionId)await call("browser_preview_close",{sessionId}).catch(()=>{});if(prev===undefined)delete process.env.MADA_ENABLE_BROWSER_QA;else process.env.MADA_ENABLE_BROWSER_QA=prev;await fs.rm(root,{recursive:true,force:true});});
 const a={mode:"auto",entryFile:"@demo",directory:".",width:390,height:844,enableLocalJs:true};
 const started=Date.now();
 for(let i=0;i<2;i++){
  const s=await call("browser_preview_start",a);sessionId=s.sessionId;
  assert.equal(s.mode,"headless");
  assert.equal((await call("browser_snapshot",{sessionId})).title,"Mada QA");
  assert.ok((await call("browser_click",{sessionId,selector:"#test"})).ok);
  assert.match((await call("browser_snapshot",{sessionId})).text,/1/);
  assert.ok((await call("browser_preview_close",{sessionId})).closed);sessionId=null;
 }
 console.log("MADA_AUTO_METRICS",JSON.stringify({twoSessionsMs:Date.now()-started,nodePeakKiB:process.resourceUsage().maxRSS}));
});

// Exercise the worker against a real driver on the disposable Linux runner.
// Only the transport and ChatGPT host are fixtures. No provider or account is used.
test("WebDriver and v4.2 panel on isolated Chrome", {timeout:45000,skip:process.env.GITHUB_ACTIONS!=="true"&&process.env.MADA_TEST_WEBDRIVER!=="1"}, async t=>{
 const {spawn}=await import("node:child_process");
 const {remotePool}=await import("../lib/browser-modes.mjs");
 const {handoffHtml}=await import("../lib/secure-handoff.mjs");
 const {randomUUID}=await import("node:crypto");
 const driver=spawn("chromedriver",["--port=0"],{stdio:["ignore","pipe","pipe"]});
 const settings={MADA_WEBDRIVER_FREE:"1",MADA_WEBDRIVER_ORIGIN:"https://fixture.invalid",MADA_WEBDRIVER_TOKEN:randomUUID()};
 const saved=Object.fromEntries(Object.keys(settings).map(k=>[k,process.env[k]]));
 let endpoint,sessionPath;
 t.after(async()=>{
  for(const [k,v] of Object.entries(saved))if(v===undefined)delete process.env[k];else process.env[k]=v;
  try{if(sessionPath)await fetch(endpoint+sessionPath,{method:"DELETE",signal:AbortSignal.timeout(3000)});}
  finally{driver.kill();}
 });
 const port=await new Promise((resolve,reject)=>{
  const timeout=setTimeout(()=>reject(Error("driver startup timeout")),6000);
  timeout.unref();
  driver.once("error",reject);
  driver.once("exit",()=>reject(Error("driver stopped")));
  let output="";
  driver.stdout.on("data",chunk=>{
   output+=chunk;
   const match=/started successfully on port (\d+)/i.exec(output);
   if(match){clearTimeout(timeout);resolve(Number(match[1]));}
  });
 });
 endpoint="http://127.0.0.1:"+port;
 Object.assign(process.env,settings);
 const page="data:text/html;charset=utf-8,"+encodeURIComponent(handoffHtml());
 let deleted=false;
 const pool=remotePool(async(url,init)=>{
  const u=new URL(url);
  assert.equal(u.origin,settings.MADA_WEBDRIVER_ORIGIN);
  assert.equal(init.headers.Authorization,"Bearer "+settings.MADA_WEBDRIVER_TOKEN);
  let body=init.body&&JSON.parse(init.body);
  if(u.pathname==="/session"){
   body.capabilities.alwaysMatch["goog:chromeOptions"]={
    binary:process.env.MADA_CHROMIUM_EXECUTABLE,
    args:["--remote-debugging-pipe","--headless=new","--disable-background-networking","--disable-sync","--disable-extensions","--host-resolver-rules=MAP * ~NOTFOUND","--window-size=500,850"]
   };
  }else if(u.pathname.endsWith("/url")){
   assert.equal(body.url,"https://example.org/");
   body.url=page;
  }
  const r=await fetch(endpoint+u.pathname,{...init,headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  if(r.ok&&u.pathname==="/session"){
   const id=(await r.clone().json()).value.sessionId;
   assert.match(id,/^[a-zA-Z0-9_-]+$/);sessionPath="/session/"+id;
  }
  if(r.ok&&init.method==="DELETE")deleted=true;
  return r;
 });
 const s=await pool.start("fixture","example");
 assert.equal(s.title,"Mada Commander");
 const op=name=>pool.operation("fixture",s.sessionId,name);
 assert.equal((await op("browser_preview_status")).title,s.title);
 async function command(path,body){
  const r=await fetch(endpoint+sessionPath+path,{method:body?"POST":"GET",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(7000)});
  const {value}=await r.json();
  assert.ok(r.ok,value?.error||"driver command failed");
  return value;
 }
 const outcome=await command("/execute/async",{args:[],script:`
 const done=arguments[arguments.length-1];
 const b=k=>document.getElementById("b-"+k);
 const change=(k,v)=>{b(k).value=v;b(k).dispatchEvent(new Event("change"))};
 const log=[];
 let op,mode;
 window.openai={callTool:async(name,a)=>{
  log.push(name);
  const job={jobId:"job",projectId:"demo"};
  if(name==="mada_list_projects")return {structuredContent:{projects:[{agentConnected:true,agentId:"device",projectId:"demo",name:"Demo"}]}};
  if(name==="mada_job_status"){
   const data=op==="browser_preview_close"?{closed:true}:mode==="visible"?{intentAccepted:true}:{sessionId:"test",mode:mode==="auto"?"headless":mode};
   return {structuredContent:{...job,status:"succeeded",profile:"extended",result:{operation:op,data}}};
  }
  op=name.slice(5);if(a.mode)mode=a.mode;
  return {structuredContent:{...job,operation:op,status:"queued"}};
 }};
 const hit=async k=>{if(b(k).disabled)throw Error(k);b(k).click();await new Promise(r=>setTimeout(r,0))};
 (async()=>{
  b("panel").open=true;
  change("lang","mg");await hit("connect");change("project","1");
  const results=[];
  for(const m of ["auto","headless","cloud","visible"]){
   change("mode",m);
   const n=log.length;await hit("start");
   if(n!==log.length)throw Error("early start");
   await hit("start");await hit("poll");results.push(b("result").textContent);
   if(m!=="visible"){
    await hit("reconnect");await hit("poll");await hit("stop");await hit("poll");
    if(b("start").disabled)throw Error("locked");
   }
  }
  done(results);
 })().catch(e=>done([e.message]));
 `});
 assert.deepEqual(outcome.map(x=>x.trim()),["Vita ny test 🟢 headless","Vita ny test 🟢 headless","Vita ny test 🟢 cloud","Nalefa ny fangatahana, mbola tsy hita ny pejy"]);
 const png=Buffer.from(await command("/screenshot"),"base64");
 assert.equal(png.subarray(0,8).toString("hex"),"89504e470d0a1a0a");
 assert.ok((await op("browser_preview_close")).closed);
 assert.ok(deleted);
 const gone=await fetch(endpoint+sessionPath+"/title",{signal:AbortSignal.timeout(3000)});
 assert.equal((await gone.json()).value.error,"invalid session id");
 sessionPath=null;
 console.log("MADA_WEBDRIVER_FIXTURE",JSON.stringify({pngBytes:png.length,deleted,choices:outcome.length}));
});
