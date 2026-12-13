import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {installTermuxArchive} from "../lib/agent-release.mjs";
let python=null;
for(const candidate of [process.env.PREFIX?process.env.PREFIX+"/bin/python":null,"python3","python"]){
 if(!candidate)continue;
 try{execFileSync(candidate,["-I","-c","import tarfile"],{stdio:"ignore",timeout:10000});python=candidate;break;}catch{}
}
const name="mada-commander-agent",version="0.1.6";
async function archive(dir,kind){
 const file=path.join(dir,kind+".tgz");
 const script=`import tarfile,io,json,sys,os
def add(t,name,data):
 b=data.encode(); m=tarfile.TarInfo(name);m.size=len(b);m.mode=0o600;t.addfile(m,io.BytesIO(b))
with tarfile.open(sys.argv[1],'w:gz',format=tarfile.USTAR_FORMAT) as t:
 add(t,'package/package.json',json.dumps({'name':'mada-commander-agent','version':'0.1.6','bin':{'mada-commander':'agent.mjs'}}))
 add(t,'package/tool-catalog.json',json.dumps({'version':'0.1.6','tools':[{'name':'tool'+str(i)} for i in range(190)]}))
 add(t,'package/agent.mjs',"console.log('"+('wrong' if sys.argv[2]=='wrong' else '0.1.6')+"')")
 if sys.argv[2]=='traversal': add(t,'package/../escaped','bad')
 if sys.argv[2]=='link':
  m=tarfile.TarInfo('package/link');m.type=tarfile.SYMTYPE;m.linkname='../old';t.addfile(m)
os.chmod(sys.argv[1],0o600)`;
 execFileSync(python,["-I","-c",script,file,kind],{timeout:20000});
 const b=await fs.readFile(file);
 return {file,manifest:{name,version,filename:name+"-"+version+".tgz",bytes:b.length,sha256:createHash("sha256").update(b).digest("hex"),catalogueCount:190}};
}
test("offline Termux archive activation rejects traversal, links and invalid CLI; retains previous install", {skip:!python||process.platform==="win32"}, async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"mada-unpack-fixture-"));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const expected=path.join(dir,name);await fs.mkdir(expected);await fs.writeFile(path.join(expected,"marker"),"previous");
 for(const kind of ["traversal","link","wrong"]){
  await assert.rejects(installTermuxArchive({release:await archive(dir,kind),expected,python}),/Offline installation rejected/);
  assert.equal(await fs.readFile(path.join(expected,"marker"),"utf8"),"previous");
  await assert.rejects(fs.stat(path.join(dir,"escaped")));
 }
 const result=await installTermuxArchive({release:await archive(dir,"valid"),expected,python});
 assert.equal(result.retainedPrevious,true);
 assert.equal(execFileSync(process.execPath,[path.join(expected,"agent.mjs"),"version"],{encoding:"utf8"}).trim(),version);
 const retained=(await fs.readdir(dir)).filter(n=>n.startsWith(".mada-release-"));assert.equal(retained.length,1);
 assert.equal(await fs.readFile(path.join(dir,retained[0],"previous","marker"),"utf8"),"previous");
});
