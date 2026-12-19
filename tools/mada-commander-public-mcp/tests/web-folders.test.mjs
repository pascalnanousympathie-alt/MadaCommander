import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID,createHash} from "node:crypto";
import {projectFolder} from "../api/router.mjs";
import {routing,routedName} from "../lib/agent-routing.mjs";
import {runExtra} from "../lib/workspace.mjs";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
test("workspace form allows ordinary folder names only",async t=>{
 for(const n of ["..","./a",".ssh","foo/bar","foo\\bar","con","COM1","node_modules","",null,{}, "x".repeat(65)])assert.equal(projectFolder(n),null);
 const root=await fs.mkdtemp(path.join(os.tmpdir(),"mc-folder-"));
 t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const project={path:root,projectId:"workspace",agentId:randomUUID()};
 for(let i=0;i<8;i++){
  const directory=projectFolder("École "+i);
  const request={op:"mkdir",args:{directory},origin:"web-folders"};
  assert.equal((await runExtra(project,request)).created,true);
  await assert.rejects(runExtra(project,request));
 }
 assert.equal((await fs.readdir(root)).length,8);
});
test("consolidation never authorizes a retired identity as its replacement",()=>{
 const digest=s=>createHash("sha256").update(s).digest("hex");
 const a=randomUUID(),b=randomUUID(),rule=digest(a)+":"+digest(b);
 assert.equal(routing(a,rule),"inactive");assert.equal(routing(b,rule),"primary");
 assert.equal(routing(randomUUID(),rule),"normal");assert.equal(routing(a,""),"normal");
 assert.equal(routing(a,digest(a)+":"+digest(a)),"normal");
 assert.equal(routedName({id:randomUUID(),name:"My other device"}),"My other device");
});
