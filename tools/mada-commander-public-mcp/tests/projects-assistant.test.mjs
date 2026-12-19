import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import {execFileSync} from "node:child_process";
import {prepareGeneralWorkspace,newProject,findProject,selectLocal,acceptFolder,detectProjects} from "../lib/general-workspace.mjs";
import {matchProjectNames} from "../lib/tools.mjs";
async function fixture(t){
 const home=await fs.mkdtemp(path.join(os.tmpdir(),"assistant-"));
 t.after(()=>fs.rm(home,{recursive:true,force:true}));
 const config=await prepareGeneralWorkspace(home,[]);
 return {home,config,root:config.projects[0].path};
}
test("conflict-safe aliases, discovery, recent names and reversible archive",async t=>{
 const {home,config,root}=await fixture(t);
 const a=await newProject(config,root,"École"),b=await newProject(config,root,"Ecole");
 assert.equal(a.projectId,"ecole");assert.equal(b.projectId,"ecole-2");
 assert.deepEqual(await detectProjects(root),["ecole","ecole-2"]);
 assert.equal(b.label,"Ecole-2");assert.equal(findProject(config.projects,"Ouvre Ecole"),a);
 selectLocal(config,b,"rename","Photos");
 assert.equal(findProject(config.projects,"Ouvre Photos"),b);
 selectLocal(config,b,"archive");assert.equal(b.archived,true);
 assert.equal(config.projects.length,3);assert.deepEqual(config.recentProjects,[]);
 selectLocal(config,b,"restore");assert.deepEqual(config.recentProjects,["ecole-2"]);
 await assert.rejects(acceptFolder(home,config,home,()=>true));
 const other=path.join(home,"Notes");await fs.mkdir(other);
 await assert.rejects(acceptFolder(home,config,other,()=>false));
 assert.equal((await acceptFolder(home,config,other,dir=>dir===other)).projectId,"notes");
});
test("natural selection keeps ambiguous matches and never defaults on a miss",()=>{
 const rows=["École","Photos","Photos"].map((label,i)=>({label,project_id:"alias-"+i}));
 assert.deepEqual(matchProjectNames(rows,"Safidio Ecole"),[rows[0]]);
 assert.equal(matchProjectNames(rows,"Switch to Photos").length,2);
 assert.deepEqual(matchProjectNames(rows,"new"),[]);
});
test("snapshot extraction stays local, rejects unsafe names and cleans failed imports",async t=>{
 const {config,root,home}=await fixture(t);
 const file=path.join(home,"input.zip");
 for(const name of ["../escape","/absolute","x/.git/config","test/.env","docs/note.txt"]){
  execFileSync(process.platform==="win32"?"python":"python3",["-I","-c","import zipfile,sys; z=zipfile.ZipFile(sys.argv[1],'w'); z.writestr(sys.argv[2],'ok'); z.close()",file,name]);
  const run=newProject(config,root,"Snapshot",file);
  if(name.startsWith("docs"))assert.equal(await fs.readFile(path.join((await run).path,"snapshot",name),"utf8"),"ok");
  else{await assert.rejects(run);assert.deepEqual(await fs.readdir(root),[]);}
 }
 await assert.rejects(newProject(config,root,"Bad","https://invalid.test/user/repo",true));
 assert.equal(config.projects.length,2);
});
test("failed file jobs give safe guidance without passing through raw local errors",async()=>{
 const {workspaceHint}=await import("../api/router.mjs");
 assert.match(workspaceHint("workspace_write"),/mada_mkdir only when authorized/);
 assert.match(workspaceHint("workspace_read"),/mada_workspace_list/);
 assert.equal(workspaceHint("run_task"),null);
});
