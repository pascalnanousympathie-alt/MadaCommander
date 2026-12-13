import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import {prepareGeneralWorkspace} from "../lib/general-workspace.mjs";
import {workspaceList,workspaceRead,workspaceWrite} from "../lib/agent-operations.mjs";

test("general workspace accepts unrelated non-Git tasks without changing existing project mappings",async t=>{
 const home=await fs.mkdtemp(path.join(os.tmpdir(),"mada-general-workspace-"));
 t.after(()=>fs.rm(home,{recursive:true,force:true}));
 const original=[{projectId:"existing",label:"Existing",path:path.join(home,"other")}];
 const expected=JSON.stringify(original);
 const first=await prepareGeneralWorkspace(home,original);
 assert.equal(first.created,true);assert.equal(first.projects.length,2);
 assert.equal(JSON.stringify(original),expected);
 const workspace=first.projects[1];assert.equal(workspace.projectId,"workspace");
 for(const name of ["web-app","notes"]){await fs.mkdir(path.join(workspace.path,name));}
 await workspaceWrite(workspace,"web-app/index.html","<title>Workspace fixture</title>");
 await workspaceWrite(workspace,"notes/plan.txt","General non-Git task");
 assert.equal((await workspaceRead(workspace,"notes/plan.txt")).content,"General non-Git task");
 assert.equal((await workspaceList(workspace,"")).totalCount,2);
 assert.equal((await prepareGeneralWorkspace(home,first.projects)).created,false);
 await assert.rejects(prepareGeneralWorkspace(home,[{projectId:"workspace",path:home}]),/alias already exists/);
 await assert.rejects(prepareGeneralWorkspace(home,Array.from({length:40},(_,i)=>({projectId:"p"+i,path:home}))),/capacity/);
 await assert.rejects(workspaceRead(workspace,"../outside.txt"),/invalid|blocked/);
 await assert.rejects(workspaceWrite(workspace,"notes/.env","private fixture"),/invalid|blocked/);
});
test("general workspace rejects an existing symlink", {skip:process.platform==="win32"}, async t=>{
 const home=await fs.mkdtemp(path.join(os.tmpdir(),"mada-general-link-"));t.after(()=>fs.rm(home,{recursive:true,force:true}));
 await fs.mkdir(path.join(home,"other"),{mode:0o700});
 await fs.symlink(path.join(home,"other"),path.join(home,"MadaWorkspace"));
 await assert.rejects(prepareGeneralWorkspace(home,[]),/Unsafe local state directory/);
});
