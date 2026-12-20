import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {Pool} from "pg";
import {runBrowser} from "../lib/browser-qa.mjs";
import {hashToken} from "../lib/security.mjs";

test("same-origin Preview cloud enforces identity, opt-in, site limits and bounded results",async t=>{
 const old=process.env.VERCEL_ENV,db=process.env.MADA_COMMANDER_DATABASE_URL,origin=process.env.MADA_WEBDRIVER_ORIGIN;
 t.after(()=>{for(const [k,v] of Object.entries({VERCEL_ENV:old,MADA_COMMANDER_DATABASE_URL:db,MADA_WEBDRIVER_ORIGIN:origin})){if(v===undefined)delete process.env[k];else process.env[k]=v}});
 delete process.env.MADA_WEBDRIVER_ORIGIN;
 process.env.MADA_COMMANDER_DATABASE_URL="postgres://fixture.invalid/test";
 const {default:handler}=await import("../api/cloud.mjs");
 const token=randomUUID(),agent=randomUUID();
 let count=0;
 t.mock.method(Pool.prototype,"query",async(sql,args)=>{
  if(sql.includes("FROM mada_public_agents"))return {rows:args[0]===hashToken(token)?[{id:agent}]:[]};
  assert.ok(sql.includes("mada_public_rate_limits"));
  return {rows:[{hit_count:++count}]};
 });
 const call=async(method,body,key=token)=>{
  const res={writeHead(status){this.status=status},end(data){this.data=JSON.parse(data)}};
  await handler({method,headers:{authorization:"Bearer "+key,"content-type":"application/json"},body},res);
  return res;
 };
 process.env.VERCEL_ENV="production";
 assert.equal((await call("GET")).status,404);
 process.env.VERCEL_ENV="preview";
 assert.equal((await call("GET")).data.mode,"one-shot");
 const args={site:"example",confirmed:true};
 assert.equal((await call("POST",args,"wrong")).status,401);
 for(const body of [{...args,confirmed:false},{...args,site:"unknown"},{...args,url:"other"}])assert.equal((await call("POST",body)).status,400);
 assert.equal(count,0);count=3;
 assert.equal((await call("POST",args)).status,429);
 let rendered=0;
 const project={previewCloud:async site=>{rendered++;assert.equal(site,"example");return {title:"Example Domain",oneShot:true,mode:"cloud"}}};
 const start={mode:"cloud",directory:".",entryFile:"@demo",enableLocalJs:false,...args};
 await assert.rejects(runBrowser(project,"a","browser_preview_start",{...start,confirmed:false}));
 assert.equal(rendered,0);
 const s=await runBrowser(project,"a","browser_preview_start",start);
 const sid={sessionId:s.sessionId};
 await assert.rejects(runBrowser(project,"b","browser_preview_status",sid));
 assert.equal((await runBrowser(project,"a","browser_snapshot",sid)).title,"Example Domain");
 assert.equal(rendered,1);
 assert.ok((await runBrowser(project,"a","browser_preview_close",sid)).closed);
});
