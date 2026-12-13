import fs from "node:fs/promises";
import {constants} from "node:fs";
import os from "node:os";
import path from "node:path";
import {createHash,randomUUID} from "node:crypto";
import {boundedFile,binaryChecksum} from "./developer-tools.mjs";
import {resolveWorkspacePath,partsFor} from "./agent-operations.mjs";
import {redactSensitive} from "./security.mjs";
import {privateDirectory,readPrivate,writePrivate} from "./agent-runtime.mjs";

const MAX=256*1024*1024, MAX_CHUNK=32768, TTL=30*60*1000;
const APPROVED=new Set([".png",".jpg",".jpeg",".webp",".gif",".bmp",".ico",".wav",".mp3",".flac",".ogg",".m4a",".mp4",".mov",".webm",".mkv",".pdf",".apk",".aab",".wasm",".glb"]);
const sessions=new Map(),loadedStores=new Set();
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ext=name=>path.extname(name).toLowerCase();
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
function fail(message){throw Error(message);}
function allowed(file){if(!APPROVED.has(ext(file)))fail("Unsupported binary artifact type");}
function optIn(){if(process.env.MADA_ENABLE_BINARY_TRANSFER!=="1")fail("Binary MCP transfer is disabled on the local agent");}
function prefix(buf,hex){return buf.subarray(0,hex.length/2).toString("hex")===hex;}
function magic(file,b){
 const e=ext(file);
 if(e===".png")return prefix(b,"89504e470d0a1a0a");
 if(e===".jpg"||e===".jpeg")return prefix(b,"ffd8ff");
 if(e===".webp")return b.toString("ascii",0,4)==="RIFF"&&b.toString("ascii",8,12)==="WEBP";
 if(e===".wav")return b.toString("ascii",0,4)==="RIFF"&&b.toString("ascii",8,12)==="WAVE";
 if(e===".gif")return ["GIF87a","GIF89a"].includes(b.toString("ascii",0,6));
 if(e===".bmp")return b.toString("ascii",0,2)==="BM";
 if(e===".ico")return prefix(b,"00000100");
 if(e===".flac")return b.toString("ascii",0,4)==="fLaC";
 if(e===".ogg")return b.toString("ascii",0,4)==="OggS";
 if(e===".mp3")return b.toString("ascii",0,3)==="ID3"||(b.length>=2&&b[0]===255&&(b[1]&224)===224);
 if(e===".mp4"||e===".m4a"||e===".mov")return b.toString("ascii",4,8)==="ftyp";
 if(e===".webm"||e===".mkv")return prefix(b,"1a45dfa3");
 if(e===".pdf")return b.toString("ascii",0,5)==="%PDF-";
 if(e===".apk"||e===".aab")return prefix(b,"504b0304");
 if(e===".wasm")return prefix(b,"0061736d01000000");
 if(e===".glb")return b.toString("ascii",0,4)==="glTF";
 return false;
}
async function checkFormat(file,localFile){
 const h=await fs.open(localFile,"r");
 try{const b=Buffer.alloc(16);const {bytesRead}=await h.read(b,0,b.length,0);if(!magic(file,b.subarray(0,bytesRead)))fail("Artifact signature does not match its extension");}
 finally{await h.close();}
}
async function emptyDestination(project,name){
 allowed(name);
 const {target}=await resolveWorkspacePath(project,name,{allowMissingLeaf:true});
 try{await fs.lstat(target);fail("Destination already exists");}catch(e){if(e.code!=="ENOENT")throw e;}
 return target;
}
async function snapshot(project,name,localFile){
 allowed(name);
 return boundedFile(project,name,MAX,async(handle,st)=>{
  if(st.size===0)fail("Empty binary artifact");
  const out=await fs.open(localFile,"wx",0o600);
  const digest=createHash("sha256"),buf=Buffer.alloc(128*1024);
  let pos=0;
  const deadline=Date.now()+30000;
  try{
   while(pos<st.size){
    if(Date.now()>deadline)fail("Artifact snapshot deadline exceeded");
    const {bytesRead}=await handle.read(buf,0,Math.min(buf.length,st.size-pos),pos);
    if(!bytesRead)fail("Source changed during snapshot");
    if(pos===0&&!magic(name,buf.subarray(0,bytesRead)))fail("Artifact signature does not match its extension");
    digest.update(buf.subarray(0,bytesRead));
    let wrote=0;
    while(wrote<bytesRead){const r=await out.write(buf,wrote,bytesRead-wrote,pos+wrote);if(!r.bytesWritten)fail("Snapshot write incomplete");wrote+=r.bytesWritten;}
    pos+=bytesRead;
   }
   await out.sync();
  }finally{await out.close();}
  return {bytes:pos,sha256:digest.digest("hex")};
 });
}
async function fileHash(file){
 const h=await fs.open(file,"r"),digest=createHash("sha256"),buf=Buffer.alloc(128*1024);
 let pos=0;const deadline=Date.now()+30000;
 try{
  const st=await h.stat();if(!st.isFile()||st.size>MAX)fail("Invalid temporary artifact");
  while(pos<st.size){
   if(Date.now()>deadline)fail("Artifact digest deadline exceeded");
   const {bytesRead}=await h.read(buf,0,Math.min(buf.length,st.size-pos),pos);
   if(!bytesRead)fail("Temporary artifact changed");
   digest.update(buf.subarray(0,bytesRead));pos+=bytesRead;
  }
 }finally{await h.close();}
 return {bytes:pos,sha256:digest.digest("hex")};
}
async function publish(project,name,localFile,expected){
 const target=await emptyDestination(project,name);
 await fs.copyFile(localFile,target,constants.COPYFILE_EXCL);
 const check=await binaryChecksum(project,name);
 if(check.bytes!==expected.bytes||check.sha256!==expected.sha256)fail("Published artifact verification failed");
 return {relativeFile:name,bytes:check.bytes,sha256:check.sha256};
}
async function listArtifacts(project,a){
 const initial=await resolveWorkspacePath(project,a.directory,{allowRoot:true});
 if(!(await fs.lstat(initial.target)).isDirectory())fail("Expected directory");
 const todo=[a.directory==="."?"":a.directory],items=[];let visited=0,truncated=false;
 const deadline=Date.now()+5000;
 outer:while(todo.length){
  if(Date.now()>deadline){truncated=true;break;}
  const rel=todo.shift();
  const resolved=await resolveWorkspacePath(project,rel,{allowRoot:true});
  for await(const ent of await fs.opendir(resolved.target)){
   if(++visited>1500||Date.now()>deadline){truncated=true;break outer;}
   const name=rel?rel+"/"+ent.name:ent.name;
   try{partsFor(name);}catch{continue;}
   if(ent.isSymbolicLink()||redactSensitive(name,1000)!==name)continue;
   if(ent.isDirectory()){if(name.split("/").length<12)todo.push(name);else truncated=true;continue;}
   if(!ent.isFile()||!APPROVED.has(ext(name)))continue;
   try{
    const {target}=await resolveWorkspacePath(project,name);
    const st=await fs.lstat(target);
    if(st.isFile()&&st.nlink===1&&st.size>0&&st.size<=MAX)items.push({relativeFile:name,extension:ext(name),bytes:st.size});
   }catch{truncated=true;}
   if(items.length>=a.limit){truncated=true;break outer;}
  }
 }
 items.sort((a,b)=>a.relativeFile.localeCompare(b.relativeFile));
 return {artifacts:items,visited:Math.min(visited,1500),truncated};
}
// A paired worker is single-instance (agent-runtime worker lock). Only
// its own private state directory is used. A persisted owner is a hash
// of pairing, server origin, project alias and canonical workspace root.
function record(s,phase="ready"){
 return {version:1,phase,owner:s.owner,kind:s.kind,name:s.name,bytes:s.bytes,sha256:s.sha256,offset:s.offset,expiresAt:s.expiresAt};
}
async function syncDirectory(dir){
 if(process.platform==="win32")return;
 const h=await fs.open(dir,"r");try{await h.sync();}finally{await h.close();}
}
async function persist(s,phase="ready"){
 if(s.store){await writePrivate(path.join(s.dir,"meta.json"),record(s,phase));await syncDirectory(s.dir);}
}
async function checkPayload(s){
 const st=await fs.lstat(s.file);
 if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1||
    (process.platform!=="win32"&&(st.uid!==process.getuid()||(st.mode&0o077)!==0)))fail("Unsafe private transfer payload");
 return st;
}
async function release(id,s){
 clearTimeout(s.timer);
 if(s.store){
  // Retire a valid record before removal so interruption cannot resurrect it.
  await persist(s,"retired");
  for(const name of ["payload","meta.json"])await fs.unlink(path.join(s.dir,name)).catch(e=>{if(e.code!=="ENOENT")throw e;});
  await fs.rmdir(s.dir);await syncDirectory(s.store);
 }else if(s.dir)await fs.rm(s.dir,{recursive:true,force:true});
 if(sessions.get(id)===s)sessions.delete(id);
}
function schedule(id,s){
 clearTimeout(s.timer);
 s.timer=setTimeout(()=>{
  if(!s.busy)release(id,s).catch(()=>{});
  else schedule(id,s);
 },Math.max(1000,s.expiresAt-Date.now()));
 s.timer.unref();
}
async function touch(id,s){
 s.expiresAt=Date.now()+TTL;
 await persist(s);
 schedule(id,s);
}
async function transferStore(project){
 if(!project.transferStateDir||process.platform==="win32")return null;
 if(typeof project.transferServer!=="string"||!project.transferServer.startsWith("https://"))fail("Private transfer pairing unavailable");
 await privateDirectory(project.transferStateDir);
 const store=path.join(await fs.realpath(project.transferStateDir),"binary-transfers-v1");
 await privateDirectory(store);
 if(loadedStores.has(store))return store;
 const restored=[];
 // Only known UUID directories may be adopted. Invalid state blocks
 // further transfers rather than deleting user or unrecognized files.
 for(const id of await fs.readdir(store)){
  if(!uuid.test(id))fail("Invalid private transfer state; inspect locally");
  const dir=path.join(store,id);
  const st=await fs.lstat(dir);
  if(!st.isDirectory()||st.isSymbolicLink())fail("Invalid private transfer directory");
  await privateDirectory(dir);
  const names=await fs.readdir(dir);
  // Recover only our atomic metadata temp files, never arbitrary entries.
  for(const n of names){
   if(/^meta\.json\.[0-9a-f-]{36}\.tmp$/.test(n)){
    // An interrupted atomic metadata write can contain partial JSON.
    // Remove only this owned, bounded regular temporary file.
    const temp=path.join(dir,n),st=await fs.lstat(temp);
    if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1||st.size>131072||
      (process.platform!=="win32"&&(st.uid!==process.getuid()||(st.mode&0o077)!==0)))fail("Unsafe transfer checkpoint temporary file");
    await fs.unlink(temp);
   }else if(!["meta.json","payload"].includes(n))fail("Invalid private transfer state; inspect locally");
  }
  const m=await readPrivate(path.join(dir,"meta.json"));
  if(!m){
   if((await fs.readdir(dir)).length)fail("Missing private transfer checkpoint");
   await fs.rmdir(dir);continue;
  }
  if(m.version!==1||!["initializing","ready","retired"].includes(m.phase)||!["upload","download"].includes(m.kind)||
    typeof m.owner!=="string"||!/^[0-9a-f]{64}$/.test(m.owner)||!Number.isSafeInteger(m.expiresAt))fail("Invalid private transfer checkpoint");
  partsFor(m.name);allowed(m.name);
  const s={...m,store,dir,file:path.join(dir,"payload"),busy:false,timer:null};
  if(m.phase!=="ready"||m.expiresAt<=Date.now()){await release(id,s);continue;}
  if(m.expiresAt>Date.now()+TTL||!Number.isSafeInteger(m.bytes)||m.bytes<1||m.bytes>MAX||
    !/^[a-f0-9]{64}$/.test(m.sha256)||!Number.isSafeInteger(m.offset)||m.offset<0||m.offset>m.bytes)fail("Invalid private transfer checkpoint");
  const payload=await checkPayload(s);
  if(s.kind==="upload"){
   if(payload.size<s.offset||payload.size>s.bytes||payload.size-s.offset>MAX_CHUNK)fail("Private upload checkpoint mismatch");
   // A crash after writing but before committing metadata: retain only
   // acknowledged bytes. The caller may resend the unacknowledged chunk.
   if(payload.size>s.offset){
    const h=await fs.open(s.file,"r+");try{await h.truncate(s.offset);await h.sync();}finally{await h.close();}
   }
  }else{
   const actual=await fileHash(s.file);
   if(s.offset!==0||actual.bytes!==s.bytes||actual.sha256!==s.sha256)fail("Private download checkpoint mismatch");
  }
  restored.push([id,s]);
 }
 if(restored.length+sessions.size>2)fail("Local binary transfer capacity reached");
 for(const [id,s] of restored){if(sessions.has(id))fail("Duplicate private transfer");sessions.set(id,s);schedule(id,s);}
 loadedStores.add(store);return store;
}
async function reserve(owner,kind,name,store){
 if(sessions.size>=2)fail("Local binary transfer capacity reached");
 const id=randomUUID(),s={owner,kind,name,busy:true,offset:0,dir:null,store,expiresAt:Date.now()+TTL};
 sessions.set(id,s);
 try{
  if(store){s.dir=path.join(store,id);await fs.mkdir(s.dir,{mode:0o700});}
  else s.dir=await fs.mkdtemp(path.join(os.tmpdir(),"mada-transfer-"));
  s.file=path.join(s.dir,"payload");
  await persist(s,"initializing");
  return {id,s};
 }catch(e){sessions.delete(id);throw e;}
}
function owned(id,owner,kind,store){
 const s=sessions.get(id);
 if(!s||s.owner!==owner||s.kind!==kind||s.store!==store||s.busy||s.expiresAt<=Date.now())fail("Transfer unavailable");
 return s;
}
function status(id,s){return {transferId:id,relativeFile:s.name,bytes:s.bytes,sha256:s.sha256,nextOffset:s.offset,expiresAt:new Date(s.expiresAt).toISOString()};}
function decode(data){
 if(data.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(data))fail("Invalid canonical base64");
 const b=Buffer.from(data,"base64");
 if(b.length<1||b.length>MAX_CHUNK||b.toString("base64")!==data)fail("Invalid binary chunk length or encoding");
 return b;
}
async function matchesCommittedChunk(s,b,offset){
 if(!Number.isSafeInteger(offset)||offset<0||offset+b.length>s.offset)return false;
 const h=await fs.open(s.file,"r");
 try{
  if((await h.stat()).size!==s.offset)fail("Temporary artifact size mismatch");
  const prior=Buffer.alloc(b.length);let pos=0;
  while(pos<prior.length){const r=await h.read(prior,pos,prior.length-pos,offset+pos);if(!r.bytesRead)fail("Temporary artifact read incomplete");pos+=r.bytesRead;}
  return prior.equals(b);
 }finally{await h.close();}
}
async function writeChunk(s,b){
 const h=await fs.open(s.file,"r+");let wrote=0;
 try{
  if((await h.stat()).size!==s.offset)fail("Temporary artifact size mismatch");
  while(wrote<b.length){const r=await h.write(b,wrote,b.length-wrote,s.offset+wrote);if(!r.bytesWritten)fail("Chunk write incomplete");wrote+=r.bytesWritten;}
  if((await h.stat()).size!==s.offset+b.length)fail("Chunk size verification failed");
  if(s.store)await h.sync();
 }finally{await h.close();}
 s.offset+=wrote;
}
export async function runArtifact(project,owner,op,a){
 if(op==="artifact_list")return listArtifacts(project,a);
 if(op==="artifact_copy"){
  await emptyDestination(project,a.destination);allowed(a.relativeFile);
  if(ext(a.relativeFile)!==ext(a.destination))fail("Copy must preserve artifact extension");
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),"mada-copy-"));
  try{const file=path.join(dir,"payload"),meta=await snapshot(project,a.relativeFile,file);return await publish(project,a.destination,file,meta);}
  finally{await fs.rm(dir,{recursive:true,force:true});}
 }
 // Opaque binary content cannot be reliably redacted. The paired device
 // owner must explicitly enable transport; no credentials or private archives.
 optIn();
 const store=await transferStore(project);
 owner=hash(owner);
 if(op==="binary_upload_start"){
  await emptyDestination(project,a.destination);
  const {id,s}=await reserve(owner,"upload",a.destination,store);
  try{await fs.writeFile(s.file,Buffer.alloc(0),{mode:0o600,flag:"wx"});s.bytes=a.bytes;s.sha256=a.sha256;await touch(id,s);s.busy=false;return status(id,s);}
  catch(e){await release(id,s);throw e;}
 }
 if(op==="binary_download_start"){
  const {id,s}=await reserve(owner,"download",a.relativeFile,store);
  try{const meta=await snapshot(project,a.relativeFile,s.file);Object.assign(s,meta);await touch(id,s);s.busy=false;return {...status(id,s),chunkBytes:4096};}
  catch(e){await release(id,s);throw e;}
 }
 const id=a.transferId,kind=op.startsWith("binary_upload_")?"upload":"download",s=owned(id,owner,kind,store);
 s.busy=true;
 try{
  if(s.store){await privateDirectory(s.dir);await checkPayload(s);}
  switch(op){
   case "binary_upload_status":await touch(id,s);return status(id,s);
   case "binary_upload_append":{
    const b=decode(a.base64);
    if(a.offset<s.offset){
     if(!await matchesCommittedChunk(s,b,a.offset))fail("Unexpected upload offset or size");
     await touch(id,s);return status(id,s);
    }
    if(a.offset!==s.offset||s.offset+b.length>s.bytes)fail("Unexpected upload offset or size");
    try{await writeChunk(s,b);await touch(id,s);}catch(e){await release(id,s);throw e;}
    return status(id,s);
   }
   case "binary_upload_finish":{
    if(s.offset!==s.bytes)fail("Upload incomplete");
    const actual=await fileHash(s.file);
    if(actual.bytes!==s.bytes||actual.sha256!==s.sha256){await release(id,s);fail("Artifact digest mismatch");}
    try{await checkFormat(s.name,s.file);}catch(e){await release(id,s);throw e;}
    const result=await publish(project,s.name,s.file,actual);
    await release(id,s);return result;
   }
   case "binary_upload_cancel":case "binary_download_close":
    await release(id,s);return {transferId:id,released:true};
   case "binary_download_chunk":{
    if(a.offset>=s.bytes)fail("Download offset out of range");
    const buf=Buffer.alloc(Math.min(a.length,s.bytes-a.offset)),h=await fs.open(s.file,"r");let pos=0;
    try{while(pos<buf.length){const r=await h.read(buf,pos,buf.length-pos,a.offset+pos);if(!r.bytesRead)fail("Snapshot changed");pos+=r.bytesRead;}}finally{await h.close();}
    await touch(id,s);
    return {transferId:id,offset:a.offset,base64:buf.toString("base64"),chunkSha256:hash(buf),nextOffset:a.offset+pos<s.bytes?a.offset+pos:null};
   }
   default:fail("Unknown artifact operation");
  }
 }finally{s.busy=false;}
}
