import test from "node:test";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {once} from "node:events";
import {operaStatus,operaTabs} from "../lib/agent-operations.mjs";
import {operaFailureSummary} from "../lib/security.mjs";

test("Opera CDP is loopback-only, reports failures, and never follows redirects", async t => {
  const prior = process.env.MADA_OPERA_CDP_PORT;
  t.after(()=>{if(prior===undefined)delete process.env.MADA_OPERA_CDP_PORT;else process.env.MADA_OPERA_CDP_PORT=prior;});
  let mode="ok", redirected=0;
  const server=createServer((req,res)=>{
    if(req.url==="/redirect-target"){redirected++;res.end("must not be reached");return;}
    if(mode==="redirect"){res.writeHead(302,{Location:"/redirect-target"});res.end();return;}
    if(mode==="http"){res.writeHead(503);res.end();return;}
    if(mode==="bad-json"){res.end("not json");return;}
    if(mode==="bad-list"&&req.url==="/json/list"){res.end("{}");return;}
    res.setHeader("Content-Type","application/json");
    res.end(JSON.stringify(req.url==="/json/version"?{Browser:"Opera/test","Protocol-Version":"1.3"}:[{type:"page",id:"tab1",title:"Fixture",url:"https://example.test/fixture?secret=not-for-output"}]));
  });
  server.listen(0,"127.0.0.1");await once(server,"listening");
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  process.env.MADA_OPERA_CDP_PORT=String(server.address().port);
  assert.deepEqual(await operaStatus(),{connected:true,browser:"Opera/test",protocolVersion:"1.3",tabsCount:1});
  const tabs=await operaTabs();assert.equal(tabs.tabs[0].address,"https://example.test/fixture");
  mode="bad-list";await assert.rejects(operaStatus,{code:"OPERA_PROTOCOL"});
  mode="bad-json";await assert.rejects(operaTabs,{code:"OPERA_PROTOCOL"});
  mode="http";await assert.rejects(operaTabs,{code:"OPERA_HTTP"});
  mode="redirect";await assert.rejects(operaTabs,{code:"OPERA_REDIRECT"});assert.equal(redirected,0);
  process.env.MADA_OPERA_CDP_PORT="invalid";await assert.rejects(operaStatus,{code:"OPERA_CONFIG"});
});
test("Only fixed Opera error codes for Opera operations reach job status",()=>{
  assert.match(operaFailureSummary("opera_tabs","OPERA_UNAVAILABLE"),/unreachable/);
  assert.equal(operaFailureSummary("workspace_read","OPERA_UNAVAILABLE"),null);
  for(const value of ["constructor","__proto__","raw secret",{},null])assert.equal(operaFailureSummary("opera_tabs",value),null);
});
