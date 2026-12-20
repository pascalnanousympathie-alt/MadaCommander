import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {runInNewContext} from "node:vm";
import test from "node:test";

const html=await readFile(new URL("../index.html",import.meta.url),"utf8");
const source=html.slice(html.indexOf("async function refreshAgents()"),html.indexOf('$("refreshJobs").onclick='));
function dashboard(api){
  const nodes=new Map();
  const element=()=>({append(){},replaceChildren(){},hidden:false});
  function $(id){
    if(!nodes.has(id))nodes.set(id,element());
    return nodes.get(id);
  }
  const scope={api,$,document:{hidden:false,createElement:element},signedIn:true,jobSessionEpoch:1,
    dashboardAgents:[],dashboardJobs:[],dashboardAgentsReady:false,dashboardJobsReady:false,
    dashboardRefreshing:false,agentsRefreshing:false,dashboardLastUpdated:0};
  runInNewContext(source,scope);
  return scope;
}

test("a complete dashboard refresh timestamps the sample, even with an empty history",async()=>{
  const d=dashboard(async()=>({agents:[{connected:false}],jobs:[]}));
  assert.equal(await d.refreshDashboard(true),true);
  assert.ok(d.dashboardLastUpdated>0);
  assert.equal(d.$("metricOffline").textContent,"1");
  assert.equal(d.$("dashboardState").textContent,"LIVE");
  assert.doesNotMatch(d.$("dashboardRefreshStatus").textContent,/not yet/);
});

test("a partial response cannot be mistaken for an empty healthy account",async()=>{
  let missing="";
  const d=dashboard(async url=>url===missing?{}:{agents:[],jobs:[]});
  for(const path of ["/api/jobs","/api/agent/list"]){
    missing="";
    assert.equal(await d.refreshDashboard(true),true);
    d.dashboardLastUpdated=1;
    missing=path;
    assert.equal(await d.refreshDashboard(true),false);
    assert.equal(d.dashboardLastUpdated,1);
    assert.equal(d.$("dashboardState").textContent,"PARTIAL");
    assert.equal(d.$(path==="/api/jobs"?"metricRunning":"metricConnected").textContent,"—");
  }
});

test("hidden pages do not poll and an old session cannot stamp a new dashboard",async()=>{
  let calls=0;
  const d=dashboard(async()=>{calls++;return {agents:[{connected:true}],jobs:[]};});
  d.document.hidden=true;
  assert.equal(await d.refreshDashboard(),false);
  assert.equal(calls,0);
  const pending=d.refreshDashboard(true);
  d.jobSessionEpoch++;
  assert.equal(await pending,false);
  assert.equal(d.dashboardLastUpdated,0);
  assert.equal(d.dashboardAgents.length,0);
});
