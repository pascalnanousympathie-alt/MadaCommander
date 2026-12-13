import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import {createHash,randomUUID} from "node:crypto";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
const run=promisify(execFile),sha=b=>createHash("sha256").update(b).digest("hex");
const workspaceUrl=new URL("../lib/workspace.mjs",import.meta.url).href;
const child=`
import {runExtra} from ${JSON.stringify(workspaceUrl)};
const input=JSON.parse(process.argv[1]);const out=[];
for(const call of input.calls){
 try{out.push({ok:true,value:await runExtra({...input.project,...call.project},{op:call.op,args:call.args})});}
 catch(e){out.push({ok:false,error:String(e.message)});}
}
console.log(JSON.stringify(out));`;
test("durable binary checkpoints survive process restart, replay, crash tail and owner changes", {skip:process.platform==="win32",timeout:180000}, async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"mada-transfer-restart-"));
 t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const state=path.join(dir,"state"),root=path.join(dir,"project");
 await fs.mkdir(state,{mode:0o700});await fs.mkdir(root,{mode:0o700});
 const project={agentId:"fixture-agent",projectId:"fixture",path:root,transferStateDir:state,transferServer:"https://fixture.invalid"};
 async function calls(...items){
  const {stdout}=await run(process.execPath,["--input-type=module","-e",child,JSON.stringify({project,calls:items})],{env:{...process.env,MADA_ENABLE_BINARY_TRANSFER:"1"},timeout:40000,maxBuffer:131072});
  return JSON.parse(stdout.trim());
 }
 const data=Buffer.concat([Buffer.from("RIFF"),Buffer.alloc(4),Buffer.from("WAVE"),Buffer.alloc(60,9)]);
 const chunk=data.subarray(0,32),rest=data.subarray(32);
 const [started]=await calls({op:"binary_upload_start",args:{destination:"upload.wav",bytes:data.length,sha256:sha(data)}});
 assert.equal(started.ok,true,started.error);
 const transferId=started.value.transferId,args={transferId};
 const [appended]=await calls({op:"binary_upload_append",args:{...args,offset:0,base64:chunk.toString("base64")}});
 assert.equal(appended.ok,true,appended.error);assert.equal(appended.value.nextOffset,32);
 const session=path.join(state,"binary-transfers-v1",transferId),payload=path.join(session,"payload");
 // Simulate an interrupted next write before the metadata commit.
 await fs.appendFile(payload,rest.subarray(0,5));
 await fs.writeFile(path.join(session,"meta.json."+randomUUID()+".tmp"),"{partial",{mode:0o600});
 const r=await calls(
  {op:"binary_upload_status",args,project:{projectId:"foreign"}},
  {op:"binary_upload_status",args,project:{transferServer:"https://other.invalid"}},
  {op:"binary_upload_status",args},
  {op:"binary_upload_append",args:{...args,offset:0,base64:chunk.toString("base64")}},
  {op:"binary_upload_append",args:{...args,offset:32,base64:rest.toString("base64")}}
 );
 assert.equal(r[0].ok,false);assert.equal(r[1].ok,false);assert.equal(r[2].value?.nextOffset,32);
 assert.equal(r[3].value?.nextOffset,32);assert.equal(r[4].value?.nextOffset,data.length);
 assert.equal((await fs.stat(payload)).size,data.length);
 const [finish]=await calls({op:"binary_upload_finish",args});
 assert.equal(finish.ok,true,finish.error);assert.equal(finish.value.sha256,sha(data));
 assert.deepEqual(await fs.readFile(path.join(root,"upload.wav")),data);
 await assert.rejects(fs.stat(session));
 const [download]=await calls({op:"binary_download_start",args:{relativeFile:"upload.wav"}});
 assert.equal(download.ok,true,download.error);
 await fs.writeFile(path.join(root,"upload.wav"),Buffer.from("modified"));
 const downloadId=download.value.transferId;
 const result=await calls({op:"binary_download_chunk",args:{transferId:downloadId,offset:0,length:4096}},
 {op:"binary_download_close",args:{transferId:downloadId}});
 assert.equal(result[0].ok,true,result[0].error);assert.deepEqual(Buffer.from(result[0].value.base64,"base64"),data);
 assert.equal(result[1].value?.released,true);
 // Expired records are retired on next use; they cannot be resumed.
 const [expire]=await calls({op:"binary_upload_start",args:{destination:"expired.wav",bytes:data.length,sha256:sha(data)}});
 assert.equal(expire.ok,true,expire.error);
 const expireDir=path.join(state,"binary-transfers-v1",expire.value.transferId),meta=path.join(expireDir,"meta.json");
 const m=JSON.parse(await fs.readFile(meta));m.expiresAt=Date.now()-1;await fs.writeFile(meta,JSON.stringify(m),{mode:0o600});
 const [denied]=await calls({op:"binary_upload_status",args:{transferId:expire.value.transferId}});
 assert.equal(denied.ok,false);await assert.rejects(fs.stat(expireDir));
});
