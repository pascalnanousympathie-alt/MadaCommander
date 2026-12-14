import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import {spawnSync} from "node:child_process";
import {parse} from "parse5";

const html=await fs.readFile(new URL("../index.html",import.meta.url),"utf8");
const script=html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
function walk(node,visit){
 visit(node);
 for(const child of node.childNodes||[])walk(child,visit);
}
function attributes(node){
 return Object.fromEntries((node.attrs||[]).map(a=>[a.name,a.value]));
}
test("live dashboard contains unique, accessible account metrics",()=>{
 const ids=new Map();
 walk(parse(html),node=>{
  const id=attributes(node).id;
  if(id){ids.set(id,(ids.get(id)||0)+1);}
 });
 for(const id of ["liveOverview","dashboardState","dashboardRefreshStatus","metricConnected","metricOffline","metricQueued","metricRunning","metricSucceeded","metricFailed"])
  assert.equal(ids.get(id),1,"expected exactly one #"+id);
 assert.match(html,/<section[^>]*id="liveOverview"[^>]*aria-live="polite"/);
});
test("dashboard refresh pauses while hidden and polls at a bounded 30-second cadence",()=>{
 assert.ok(script);
 assert.match(script,/setInterval\(\(\)=>\{void refreshDashboard\(\);\},30000\)/);
 assert.match(script,/document\.hidden/);
 assert.match(script,/\$\("devices"\)\.hidden/);
 assert.match(script,/if\(!signedIn\|\|dashboardRefreshing/);
 assert.match(script,/credentials:"same-origin"/);
});
test("dashboard summaries render text nodes rather than HTML from account data",()=>{
 const start=script.indexOf("function renderDashboardSummary()");
 const end=script.indexOf("async function refreshDashboard",start);
 assert.ok(start>=0&&end>start);
 const summary=script.slice(start,end);
 assert.match(summary,/\.textContent=/);
 assert.doesNotMatch(summary,/\.innerHTML\s*=/);
});
test("inline browser script has valid JavaScript syntax",()=>{
 const result=spawnSync(process.execPath,["--check","-"],{input:script,encoding:"utf8"});
 assert.equal(result.status,0,result.stderr||result.stdout);
});
test("dashboard ignores late account responses after logout or session change",()=>{
 const agents=script.slice(script.indexOf("async function refreshAgents"),script.indexOf("let jobsRefreshing"));
 const dashboard=script.slice(script.indexOf("async function refreshDashboard"),script.indexOf('$("refreshJobs").onclick'));
 assert.match(agents,/const epoch=jobSessionEpoch/);
 assert.match(agents,/if\(!signedIn\|\|epoch!==jobSessionEpoch\)return false/);
 assert.match(dashboard,/const epoch=jobSessionEpoch/);
 assert.match(dashboard,/if\(!signedIn\|\|epoch!==jobSessionEpoch\)return false/);
});

test("homepage exposes separate install, reconnect and authorized ChatGPT setup",()=>{
 const nodes=new Map();
 walk(parse(html),node=>{
  const id=attributes(node).id;
  if(id){assert.ok(!nodes.has(id),"duplicate #"+id);nodes.set(id,node);}
 });
 for(const id of ["installAgent","linkAgent","chatgptLink","mcpEndpoint","copyMcpEndpoint","openChatGPT"])
  assert.ok(nodes.has(id),"missing #"+id);
 const link=attributes(nodes.get("openChatGPT"));
 assert.equal(link.href,"https://chatgpt.com/");
 assert.equal(link.target,"_blank");
 assert.ok(link.rel.split(" ").includes("noopener"));
 assert.equal(nodes.get("mcpEndpoint").childNodes.map(n=>n.value||"").join(""),"https://mada-commander-public-mcp.vercel.app/mcp");
 assert.match(script,/\["copyMcpEndpoint","mcpEndpoint"\]/);
 const home=nodes.get("home");
 const ids=[];walk(home,node=>{const id=attributes(node).id;if(id)ids.push(id);});
 assert.ok(ids.indexOf("installAgent")>=0&&ids.indexOf("installAgent")<ids.indexOf("linkAgent")&&ids.indexOf("linkAgent")<ids.indexOf("chatgptLink"));
 assert.match(html,/Authorization required · private app, not publicly listed/);
});

test("multi-AI onboarding has unique local logos, setup instructions and honest activation labels",()=>{
 const nodes=new Map();
 walk(parse(html),node=>{
  const id=attributes(node).id;
  if(id){assert.ok(!nodes.has(id),"duplicate #"+id);nodes.set(id,node);}
 });
 const ids=["claude","claudeCode","codex","cursor","vscode","gemini","windsurf","custom"];
 assert.ok(nodes.has("aiClients"));
 for(const id of ids){
  const card=nodes.get("ai-"+id),config=nodes.get("aiConfig-"+id);
  assert.ok(card&&config,"missing "+id);
  assert.equal(card.tagName,"details");
  let logos=0,copies=0;
  walk(card,node=>{const a=attributes(node);
   if(node.tagName==="svg"){logos++;assert.equal(a["aria-hidden"],"true");}
   if(a["data-copy-ai"]==="aiConfig-"+id)copies++;
   if(a.href&&a.target==="_blank")assert.ok(a.rel.split(" ").includes("noopener"));
  });
  assert.equal(logos,1);assert.equal(copies,1);
  const textContent=config.childNodes.map(x=>x.value||"").join("");
  assert.match(textContent,/https:\/\/mada-commander-public-mcp\.vercel\.app\/mcp/);
  assert.doesNotMatch(textContent,/Bearer |api[_-]?key|client_secret|--trust/);
 }
 assert.match(html,/New clients require private OAuth approval and a successful live test/);
 assert.match(script,/button\.dataset\.copyAi/);
 assert.doesNotMatch(html,/<(?:img|script)[^>]+src=["']https?:/i);
});
