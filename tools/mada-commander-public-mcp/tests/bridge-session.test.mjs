import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {handoffHtml} from "../lib/secure-handoff.mjs";
test("manual connector check uses only status, pins initialized host and rejects a late result",async()=>{
 const nodes={},sent=[];
 for(const id of ["service","method","message","target","open","retry","done","cancel","reset","checkBridge"]){
  nodes[id]={value:id==="service"?"current":"login",addEventListener(k,f){this[k]=f;}};
 }
 const parent={postMessage(m,origin){sent.push({m,origin});}};
 let listener;
 vm.runInNewContext(handoffHtml().split("<script>")[1].split("</script>")[0],{window:{parent,addEventListener(k,f){listener=f;}},document:{getElementById:id=>nodes[id],documentElement:{scrollHeight:100}},setTimeout:()=>1,clearTimeout:()=>{}});
 const reply=(id,result,origin="https://host.invalid")=>listener({source:parent,origin,data:{jsonrpc:"2.0",id,result}});
 reply(1,{protocolVersion:"2026-01-26",hostCapabilities:{}});
 await Promise.resolve();await Promise.resolve();
 const wait=nodes.checkBridge.click();
 const {m,origin}=sent.at(-1);assert.equal(origin,"https://host.invalid");
 assert.equal(m.params.name,"mada_agent_status");assert.equal(JSON.stringify(m.params.arguments),"{}");
 reply(m.id,{structuredContent:{agents:[]}},"https://other.invalid");
 reply(m.id,{structuredContent:{agents:[{connected:true}]}});
 await wait;assert.match(nodes.message.textContent,/1 agent/);
 const late=nodes.checkBridge.click();nodes.cancel.click();const text=nodes.message.textContent;
 reply(sent.at(-1).m.id,{structuredContent:{agents:[]}});await late;assert.equal(nodes.message.textContent,text);
});
