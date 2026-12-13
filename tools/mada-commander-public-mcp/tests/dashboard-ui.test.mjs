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
