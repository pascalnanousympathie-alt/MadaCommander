import fs from "node:fs/promises";
import path from "node:path";
import {privateDirectory,RuntimeBlocked} from "./agent-runtime.mjs";

// One locally authorized general-purpose workspace can contain any number
// of unrelated projects and non-repository files. It is not the home folder.
// Never silently remap an existing alias or publish local absolute paths.
export async function prepareGeneralWorkspace(home,projects){
 if(typeof home!=="string"||!path.isAbsolute(home)||!Array.isArray(projects))throw new RuntimeBlocked("Invalid local workspace configuration.");
 const parent=await fs.realpath(home),root=path.join(parent,"MadaWorkspace");
 const matching=projects.filter(p=>p.projectId==="workspace");
 if(matching.length>1||matching.length===1&&path.resolve(matching[0].path)!==root)throw new RuntimeBlocked("Workspace alias already exists for another location. Preserve its mapping.");
 if(!matching.length&&projects.length>=40)throw new RuntimeBlocked("Agent alias capacity reached. Use an existing authorized workspace.");
 await privateDirectory(root);
 if(await fs.realpath(root)!==root)throw new RuntimeBlocked("General workspace must be an owned regular directory.");
 const project={projectId:"workspace",label:"General workspace",path:root};
 return {projects:matching.length?projects:[...projects,project],created:matching.length===0};
}


import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {createInterface} from "node:readline/promises";
import {isSafeProjectLabel} from "./security.mjs";
const execute=promisify(execFile);
const slug=s=>s.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
export function findProject(projects,input){
 const q=slug(input);
 if(!q)return null;
 const direct=projects.filter(p=>[slug(p.label),p.projectId].includes(q));
 const matches=direct.length?direct:projects.filter(p=>[slug(p.label),p.projectId].some(k=>k&&("-"+q+"-").includes("-"+k+"-")));
 return matches.length===1?matches[0]:null;
}
function projectLabel(label){
 if(!isSafeProjectLabel(label)||label.trim().startsWith("[Archived] ")||/[\u202a-\u202e\u2066-\u2069]/.test(label))throw Error("Invalid project name.");
 return label.trim();
}
async function register(config,label,folder){
 const projects=config.projects;
 if(projects.length>=40)throw Error("Project limit reached.");
 label=projectLabel(label);
 let prefix=slug(label).slice(0,30);
 if(!/^[a-z]/.test(prefix))prefix="project-"+prefix;
 if(/^(con|prn|aux|nul|com\d|lpt\d)$/.test(prefix))prefix="project-"+prefix;
 for(let i=1;i<1000;i++){
  const suffix=i===1?"":"-"+i,projectId=prefix+suffix;
  const title=label.slice(0,80-suffix.length)+suffix;
  if(projects.some(p=>p.projectId===projectId||p.label.toLowerCase()===title.toLowerCase()))continue;
  const dir=await folder(projectId);
  if(!dir)continue;
  const project={projectId,label:title,path:dir};
  projects.push(project);return project;
 }
 throw Error("Choose a different name.");
}
export async function acceptFolder(home,config,dir,confirm){
 if(!path.isAbsolute(dir))throw Error("Choose a local folder.");
 const real=await fs.realpath(dir),h=await fs.realpath(home);
 if(real!==path.resolve(dir)||!(await fs.stat(real)).isDirectory()||real===path.parse(real).root||
  h===real||h.startsWith(real+path.sep)||/^\/(?:sdcard|storage(?:\/emulated(?:\/\d+)?)?|mnt|data|Users|home)$/i.test(real)||
  real.split(path.sep).some(x=>x.startsWith("."))||/\p{Cc}/u.test(real))throw Error("Select a specific regular folder, never a drive, home or private folder.");
 const prior=config.projects.find(p=>p.path===real);
 if(prior)return prior;
 if(!await confirm(real))throw Error("Folder access cancelled.");
 return register(config,path.basename(real),()=>real);
}
export async function detectProjects(root){
 const out=[];
 if(await fs.realpath(root)!==root)throw Error("Workspace moved.");
 const dir=await fs.opendir(root);
 let count=0;
 for await(const entry of dir){
  if(++count>500)break;
  if(entry.isDirectory()&&!entry.name.startsWith(".")&&entry.name!=="node_modules"&&isSafeProjectLabel(entry.name))out.push(entry.name);
 }
 return out.sort();
}
const extract=String.raw`
import os,sys,stat,zipfile,shutil,re
with zipfile.ZipFile(sys.argv[1]) as z:
 items=z.infolist()
 if not 0<len(items)<=2000: raise ValueError()
 size=0
 seen=set()
 for f in items:
  name=f.orig_filename.rstrip('/')
  parts=name.split('/')
  kind=stat.S_IFMT(f.external_attr>>16)
  if kind not in (0,stat.S_IFREG,stat.S_IFDIR) or f.flag_bits&1 or len(parts)>24 or len(name)>240: raise ValueError()
  if re.search(r'[\\:\x00-\x1f<>|?*"]',name) or name.casefold() in seen: raise ValueError()
  if any(not p or p.endswith((' ','.')) or p.lower() in ('.git','.ssh','.config','.gnupg','.npmrc','.env') or p.lower().endswith(('.pem','.key','.p12')) or re.fullmatch(r'(con|prn|aux|nul|com\d|lpt\d)(\..*)?',p,re.I) for p in parts): raise ValueError()
  size+=f.file_size
  if size>64*1024*1024 or f.file_size>16*1024*1024 or f.file_size>max(1048576,150*f.compress_size): raise ValueError()
  seen.add(name.casefold())
 for f in items:
  target=os.path.join(sys.argv[2],*f.filename.rstrip('/').split('/'))
  if f.is_dir(): os.makedirs(target,exist_ok=True)
  else:
   os.makedirs(os.path.dirname(target),exist_ok=True)
   with z.open(f) as src,open(target,'xb') as dst: shutil.copyfileobj(src,dst,65536)
`;
export async function importSnapshot(source,root,github){
 const max=16*1024*1024;
 const temp=await fs.mkdtemp(path.join(root,".import-"));
 try{
  const archive=path.join(temp,"archive.zip"),out=path.join(temp,"files");
  await fs.mkdir(out,{mode:0o700});
  if(github){
   const m=/^(?:https:\/\/github\.com\/)?([a-z0-9][a-z0-9-]{0,38})\/([a-z0-9_-][a-z0-9_.-]{0,99})$/i.exec(source);
   if(!m)throw Error("Use owner/repository.");
   const r=await fetch("https://codeload.github.com/"+m[1]+"/"+m[2]+"/zip/HEAD",{redirect:"error",signal:AbortSignal.timeout(30000)});
   if(!r.ok)throw Error("Public repository unavailable.");
   let size=0;
   for await(const chunk of r.body){
    if((size+=chunk.length)>max)throw Error("Archive too large.");
    await fs.appendFile(archive,chunk,{mode:0o600});
   }
  }else{
   const st=await fs.lstat(source);
   if(!st.isFile()||st.size>max||!source.toLowerCase().endsWith(".zip"))throw Error("Select a ZIP up to 16 MiB.");
   await fs.copyFile(source,archive);
  }
  try{await execute(process.platform==="win32"?"python":"python3",["-I","-c",extract,archive,out],{timeout:30000});}
  catch{throw Error("Import refused. Check Python 3, archive size and paths.");}
  await fs.rename(out,path.join(root,"snapshot"));
 }finally{await fs.rm(temp,{recursive:true,force:true});}
}
export async function newProject(config,root,label,source,github=false){
 if(await fs.realpath(root)!==root)throw Error("Workspace moved.");
 return register(config,label,async id=>{
  const dir=path.join(root,id);
  try{await fs.mkdir(dir,{mode:0o700});}catch(e){if(e.code==="EEXIST")return null;throw e;}
  try{if(source!==undefined)await importSnapshot(source,dir,github);return dir;}
  catch(e){await fs.rmdir(dir).catch(()=>{});throw e;}
 });
}
export function selectLocal(config,p,action,label){
 if(!p)throw Error("Choose one unambiguous project.");
 if(action==="rename"){
  const title=projectLabel(label);
  if(config.projects.some(row=>row!==p&&row.label.toLowerCase()===title.toLowerCase()))throw Error("Name already used.");
  p.label=title;
 }
 if(action==="archive"||action==="restore"){
  if(p.projectId==="workspace")throw Error("Keep the general workspace available.");
  p.archived=action==="archive";
 }
 const others=(config.recentProjects||[]).filter(id=>id!==p.projectId);
 config.recentProjects=(p.archived?others:[p.projectId,...others]).slice(0,10);
}
export async function manageProjects(home,config,save){
 if(!process.stdin.isTTY||!process.stdout.isTTY)throw Error("Use the local interactive terminal.");
 const rl=createInterface({input:process.stdin,output:process.stdout});
 const ask=async text=>(await rl.question(text+" ")).trim();
 try{
  if(!config.projects.some(p=>p.projectId==="workspace")){
   const existing=await fs.lstat(path.join(home,"MadaWorkspace")).catch(e=>{if(e.code!=="ENOENT")throw e;});
   if(existing&&(await ask("Autoriser le dossier MadaWorkspace existant et ses sous-dossiers pour cet agent ? [oui/N]"))!=="oui")return;
  }
  const result=await prepareGeneralWorkspace(home,config.projects);
  config.projects=result.projects;
  if(result.created)await save(config);
  const root=config.projects.find(p=>p.projectId==="workspace").path;
  const sorted=[...config.projects].sort((a,b)=>((config.recentProjects||[]).indexOf(a.projectId)+11)%11-((config.recentProjects||[]).indexOf(b.projectId)+11)%11);
  sorted.forEach((p,i)=>console.log(i+1,p.label,p.archived?"(archivé)":""));
  const action=await ask("1 Créer · 2 Ouvrir un dossier · 3 Détecter · 4 ZIP · 5 GitHub public · 6 Sélectionner · 7 Renommer · 8 Archiver · 9 Restaurer · Entrée pour quitter");
  let project;
  const confirm=async dir=>(await ask("Autoriser l’agent à lire, écrire et exécuter les opérations permises dans "+dir+" et ses sous-dossiers ? [oui/N]"))==="oui";
  if(action==="1"||action==="4"||action==="5"){
   const name=await ask("Nom du projet ?");
   const source=action==="1"?undefined:await ask(action==="4"?"Fichier ZIP local ?":"Dépôt public (organisation/projet) ?");
   project=await newProject(config,root,name,source,action==="5");
  }else if(action==="2"||action==="3"){
   const base=action==="3"?root:await fs.realpath(home);
   const list=await detectProjects(base);
   list.forEach((name,i)=>console.log(i+1,name));
   const choice=await ask("Numéro du dossier"+(action==="2"?" ou chemin complet":"")+" ?");
   const folder=list[Number(choice)-1];
   if(!folder&&action==="3")throw Error("Select a listed folder.");
   project=await acceptFolder(home,config,folder?path.join(base,folder):choice,confirm);
  }else if(/^[6789]$/.test(action)){
   const choice=await ask("Numéro ou nom du projet ?");
   project=sorted[Number(choice)-1]||findProject(sorted,choice);
  }else return;
  selectLocal(config,project,({7:"rename",8:"archive",9:"restore"})[action]||"use",action==="7"?await ask("Nouveau nom ?"):undefined);
  await save(config);
  console.log(project.label,project.archived?"Archivé localement. Les accès via un dossier parent restent possibles.":"Disponible au prochain signal. Utilisez son nom dans le chat.");
 }finally{rl.close();}
}
