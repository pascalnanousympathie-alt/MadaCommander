// User-triggered command composer. This is NOT a credential relay or shell.
// Existing MCP authorization, job ownership, quota, approvals and agent validation apply.
export const PORTAL_COMMANDS = Object.freeze({
 "node --version": ["node", ["--version"]],
 "npm --version": ["npm", ["--version"]],
 "git --version": ["git", ["--version"]],
 "python3 --version": ["python3", ["--version"]],
 "java -version": ["java", ["-version"]],
 "git rev-parse --short HEAD": ["git", ["rev-parse","--short","HEAD"]],
 "git status --short --branch": ["git", ["status","--short","--branch"]],
 "git status --porcelain": ["git", ["status","--porcelain"]],
 "git diff --stat": ["git", ["diff","--stat"]],
 "git diff --check": ["git", ["diff","--check"]],
 "npm test": ["npm", ["test"]],
 "npm run test:unit": ["npm", ["run","test:unit"]],
 "npm run lint": ["npm", ["run","lint"]],
 "npm run typecheck": ["npm", ["run","typecheck"]],
 "npm run check": ["npm", ["run","check"]],
 "npm run verify": ["npm", ["run","verify"]],
 "npm run build": ["npm", ["run","build"]],
 "./gradlew assembleDebug --offline": ["./gradlew", ["assembleDebug","--offline"]],
 "./gradlew testDebugUnitTest --offline": ["./gradlew", ["testDebugUnitTest","--offline"]]
});

// Deliberately a closed grammar, not a shell tokenizer or secret detector.
// Never relay unrecognized text, credentials, arbitrary flags, URLs or multiline input.
// The path variant is syntax-only, with project-relative JS source paths.
export function parsePortalCommand(value,commands){
 if(typeof value!=="string"||value.length>180||/[\x00-\x1f\x7f]/.test(value))return null;
 const line=value.trim();
 if(Object.hasOwn(commands,line)){
  const [program,args]=commands[line];
  return {program,args:[...args]};
 }
 const log=line.match(/^git log -n ([1-9]|1[0-9]|20) --oneline$/);
 if(log)return {program:"git",args:["log","-n",log[1],"--oneline"]};
 const syntax=line.match(/^node --check ([A-Za-z0-9][A-Za-z0-9._\/-]{0,139}\.(?:js|mjs|cjs))$/);
 if(!syntax)return null;
 const path=syntax[1],parts=path.split("/");
 if(parts.length>12||parts.some(p=>! /^[A-Za-z0-9][A-Za-z0-9_-]*(?:\.[A-Za-z0-9][A-Za-z0-9_-]*)*$/.test(p)||
   p.length>64||/(?:secret|token|password|passwd|credential|private|api[-_]?key|oauth|auth[-_]?key|node_modules|dotenv)/i.test(p)))return null;
 return {program:"node",args:["--check",path]};
}
// Conservative UI-only directory grammar. The agent still enforces ownership,
// blocked paths, realpath and symlink checks; cwd is not an OS sandbox.
export function parsePortalDirectory(value){
 if(value===".")return ".";
 if(typeof value!=="string"||value.length===0||value.length>240)return null;
 const parts=value.split("/");
 const blocked=new Set(["node_modules","vendor","build","dist","coverage"]);
 if(parts.some(p=>p.length>120||! /^[\p{L}\p{N}_](?:[\p{L}\p{N}_. -]*[\p{L}\p{N}_-])?$/u.test(p)||
   blocked.has(p.toLowerCase())||/^(?:credentials?|secrets?)(?:\.|$)/i.test(p)||
   /(?:^|[-_. ])(?:secret|token|password|passwd|credential|private[-_ ]?key|api[-_ ]?key|oauth|dotenv)(?:[-_. ]|$)/i.test(p)||
   /\.(?:pem|key|p12|pfx|jks|keystore)$/i.test(p)))return null;
 return value;
}

export function commandPortalHtml(){
 return '<section aria-label="Terminal interactif" style="border-top:1px solid #777;margin-top:16px;padding-top:12px"><h2>Terminal interactif</h2><small>Commandes sans secret uniquement. Ne saisissez aucun OTP, mot de passe, token, clé API ni valeur confidentielle. Ce panneau ne contourne pas les autorisations du client.</small><div class="actions"><button type="button" id="portal-load">Charger mes projets connectés</button></div><label for="portal-target">Agent et projet autorisés</label><select id="portal-target" disabled><option value="">Sélectionner un projet</option></select><label for="portal-cwd">Répertoire de travail (relatif au projet)</label><input id="portal-cwd" type="text" value="." maxlength="240" autocomplete="off" autocapitalize="off" spellcheck="false" disabled style="box-sizing:border-box;width:100%;font:inherit;padding:9px;border:1px solid #777;border-radius:8px;color:inherit;background:transparent"><small>Le point (.) désigne la racine. Exemple : mon-projet/src. Aucun chemin absolu, dossier sensible ni secret.</small><div class="actions"><button type="button" id="portal-up" disabled>Dossier parent</button><button type="button" id="portal-browse" disabled>Lister les sous-dossiers</button><button type="button" id="portal-browse-check" disabled>Vérifier la liste</button></div><label for="portal-folder">Sous-dossiers disponibles</label><select id="portal-folder" disabled><option value="">Lister les sous-dossiers</option></select><p id="portal-browse-status" role="status" aria-live="polite"></p><label for="portal-command">Commande</label><select id="portal-command"><option value="">Choisir une commande</option>'+
 Object.keys(PORTAL_COMMANDS).map(c=>'<option value="'+c+'">'+c+'</option>').join("")+
 '<option value="__manual__">Saisir une commande compatible</option></select><div id="portal-manual-row" hidden><label for="portal-manual">Commande manuelle (sans secret)</label><input id="portal-manual" type="text" maxlength="180" autocomplete="off" autocapitalize="off" spellcheck="false" disabled style="box-sizing:border-box;width:100%;font:inherit;padding:9px;border:1px solid #777;border-radius:8px;color:inherit;background:transparent" placeholder="node --check src/main.js"><small>Formats acceptés : modèles du menu, git log -n 1…20 --oneline, node --check chemin/relatif.js. Aucun shell, URL, chemin absolu, secret ni commande multiligne.</small></div><label for="portal-timeout">Délai maximal</label><select id="portal-timeout"><option value="120000">2 minutes</option><option value="300000">5 minutes</option><option value="900000">15 minutes</option></select><p><small>Les scripts npm et Gradle exécutent le code du projet : choisissez uniquement un projet de confiance. Le répertoire de travail n’est pas un bac à sable. Pour les secrets, utilisez l’interface officielle du fournisseur ou l’interface locale approuvée.</small></p><label>Aperçu exact (agent, projet, répertoire, commande, délai)</label><pre id="portal-preview" aria-live="polite" style="white-space:pre-wrap;overflow-wrap:anywhere"></pre><label style="display:flex;align-items:start;gap:8px"><input id="portal-approve" type="checkbox" autocomplete="off" disabled> J’autorise cette commande exacte sur l’agent, le projet et le répertoire sélectionnés.</label><div class="actions"><button type="button" id="portal-send" class="primary" disabled>Exécuter la commande</button><button type="button" id="portal-check" disabled>Vérifier le résultat</button><button type="button" id="portal-new" disabled>Nouveau cycle</button></div><label id="portal-reconcile-row" hidden><input id="portal-reconciled" type="checkbox" autocomplete="off" disabled> J’ai vérifié l’historique du service et je confirme qu’une nouvelle action est sûre.</label><p id="portal-status" role="status" aria-live="polite">Chargez les projets, puis choisissez une commande.</p><pre id="portal-result" style="white-space:pre-wrap;overflow-wrap:anywhere"></pre></section>';
}

// Serialized into the existing MCP App resource. No external fetch, local storage,
// secret bridge or automatic submission/retry. Unknown manual text stays in the field.
export function installCommandPortal(el,rpc,getHost,commands,parse,parseDirectory,installTerminal,parseLine,openSecure){
 const load=el("portal-load");
 if(!load)return;
 const target=el("portal-target"),cwd=el("portal-cwd"),up=el("portal-up"),browse=el("portal-browse"),browseCheck=el("portal-browse-check"),folder=el("portal-folder"),browseStatus=el("portal-browse-status"),command=el("portal-command"),manual=el("portal-manual"),manualRow=el("portal-manual-row"),timeout=el("portal-timeout"),preview=el("portal-preview"),approve=el("portal-approve"),send=el("portal-send"),check=el("portal-check"),fresh=el("portal-new"),reconciled=el("portal-reconciled"),reconcileRow=el("portal-reconcile-row"),status=el("portal-status"),result=el("portal-result");
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,alias=/^[a-z][a-z0-9_-]{0,39}$/;
 let projects=[],busy=false,job=null,uncertain=false,finished=false,approval=null;
 let browseJob=null,folderContext=null,folders=[],terminalController=null;
 const tell=s=>{status.textContent=s;};
 const chosen=()=>projects.find(p=>p.key===target.value);
 const selected=()=>parse(command.value==="__manual__"?manual.value:command.value,commands);
 function payload(){
  const p=chosen(),c=selected(),dir=parseDirectory(cwd.value),ms=Number(timeout.value);
  if(!p||!c||dir===null||![120000,300000,900000].includes(ms))return null;
  return {projectId:p.projectId,agentId:p.agentId,program:c.program,args:c.args,cwd:dir,timeoutMs:ms};
 }
 function signature(a){return a?JSON.stringify(a):null;}
 function directoryContext(){const p=chosen(),dir=parseDirectory(cwd.value);return p&&dir!==null?{key:p.key,agentId:p.agentId,projectId:p.projectId,dir}:null;}
 function sameContext(a,b){return Boolean(a&&b&&a.key===b.key&&a.dir===b.dir);}
 function browseTell(s){browseStatus.textContent=s;}
 function clearFolders(){browseJob=null;folderContext=null;folders=[];folder.replaceChildren();const o=document.createElement("option");o.value="";o.textContent="Lister les sous-dossiers";folder.appendChild(o);folder.value="";browseTell("");}
 function sync(){
  const locked=busy||Boolean(job)||uncertain;
  const args=payload(),p=chosen(),ctx=directoryContext();
  load.disabled=locked;target.disabled=locked||projects.length===0;command.disabled=locked;timeout.disabled=locked;
  cwd.disabled=locked||!p;up.disabled=locked||!ctx||ctx.dir===".";
  browse.disabled=locked||!ctx||Boolean(browseJob);browseCheck.disabled=locked||!sameContext(browseJob,ctx);
  folder.disabled=locked||!sameContext(folderContext,ctx)||folders.length===0;
  manualRow.hidden=command.value!=="__manual__";manual.disabled=locked||manualRow.hidden;
  preview.textContent=args?(p.projectId+" · agent "+p.agentId.slice(-8)+"\nRépertoire : "+args.cwd+"\n"+[args.program,...args.args].join(" ")+"\nDélai : "+args.timeoutMs/60000+" min"):p&&parseDirectory(cwd.value)===null?"Répertoire invalide. Aucun texte envoyé.":command.value==="__manual__"&&manual.value?"Commande non compatible ou projet non sélectionné. Aucun texte envoyé.":"Choisissez un projet, un répertoire et une commande.";
  approve.disabled=locked||!args;
  send.disabled=approve.disabled||!approve.checked||approval!==signature(args);
  check.disabled=busy||!job||finished;
  reconcileRow.hidden=!uncertain;
  reconciled.disabled=busy||!uncertain;
  fresh.disabled=busy||(!finished&&!(uncertain&&reconciled.checked));
  terminalController?.sync();
 }
 function resetApproval(){approval=null;approve.checked=false;sync();}
 function resetOptions(){
  projects=[];target.replaceChildren();cwd.value=".";clearFolders();
  const opt=document.createElement("option");opt.value="";opt.textContent="Sélectionner un projet";target.appendChild(opt);target.value="";
 }
 async function call(name,args){
  let r;
  // Use the host bridge. Do not route around a rejected host request.
  if(getHost()!==null)r=await rpc("tools/call",{name,arguments:args});
  else if(typeof window!=="undefined"&&typeof window.openai?.callTool==="function")r=await window.openai.callTool(name,args);
  else throw Error("host unavailable");
  if(!r||r.isError===true||!r.structuredContent||typeof r.structuredContent!=="object")throw Error("tool rejected or missing result");
  return r.structuredContent;
 }
 target.addEventListener("change",()=>{cwd.value=".";clearFolders();resetApproval();});
 cwd.addEventListener("input",()=>{clearFolders();resetApproval();});
 up.addEventListener("click",()=>{
  const ctx=directoryContext();
  if(busy||job||uncertain||!ctx||ctx.dir===".")return;
  cwd.value=ctx.dir.split("/").slice(0,-1).join("/")||".";clearFolders();resetApproval();
 });
 folder.addEventListener("change",()=>{
  const ctx=directoryContext();
  if(busy||job||uncertain||!sameContext(folderContext,ctx)||!folders.includes(folder.value))return;
  cwd.value=folder.value;clearFolders();resetApproval();
 });
 browse.addEventListener("click",async()=>{
  const ctx=directoryContext();
  if(busy||job||uncertain||!ctx||browseJob)return;
  busy=true;clearFolders();resetApproval();browseTell("Demande de liste en cours…");
  try{
   const r=await call("mada_workspace_list",{projectId:ctx.projectId,agentId:ctx.agentId,relativeDirectory:ctx.dir==="."?"":ctx.dir});
   if(!sameContext(ctx,directoryContext()))return;
   if(!uuid.test(r.jobId)||r.status!=="queued"||r.operation!=="workspace_list"||r.projectId!==ctx.projectId)throw Error("unexpected list job");
   browseJob={...ctx,id:r.jobId};browseTell("Liste en file d’attente. Cliquez sur Vérifier la liste.");
  }catch{browseTell("Liste indisponible. Aucune commande d’exécution envoyée.");}
  finally{busy=false;sync();}
 });
 browseCheck.addEventListener("click",async()=>{
  const pending=browseJob;
  if(busy||job||uncertain||!sameContext(pending,directoryContext()))return;
  busy=true;sync();
  try{
   const r=await call("mada_job_status",{jobId:pending.id});
   if(browseJob!==pending||!sameContext(pending,directoryContext()))return;
   if(r.jobId!==pending.id||r.projectId!==pending.projectId||r.profile!=="workspace_list"||!["queued","running","succeeded","failed","cancelled"].includes(r.status))throw Error("unexpected list status");
   if(r.status==="queued"||r.status==="running"){browseTell("Liste "+r.status+". Vérifiez à nouveau manuellement.");return;}
   browseJob=null;
   if(r.status!=="succeeded"){browseTell("Liste non disponible pour ce répertoire. Vérifiez le chemin ou la connexion.");return;}
   const data=r.result,expected=pending.dir==="."?"":pending.dir;
   if(!data||data.relativeDirectory!==expected||!Array.isArray(data.entries)||data.entries.length>100||typeof data.truncated!=="boolean")throw Error("invalid list result");
   folderContext=pending;folders=[];
   for(const item of data.entries){
    if(!item||item.type!=="directory"||typeof item.name!=="string"||item.name==="."||item.name.includes("/")||parseDirectory(item.name)===null)continue;
    const child=pending.dir==="."?item.name:pending.dir+"/"+item.name;
    if(parseDirectory(child)===null||folders.includes(child))continue;
    folders.push(child);const o=document.createElement("option");o.value=child;o.textContent=item.name;folder.appendChild(o);
   }
   browseTell(folders.length+" sous-dossier(s) compatible(s)."+(data.truncated?" Liste limitée; saisissez le chemin relatif d’un dossier connu si nécessaire.":""));
  }catch{browseTell("Réponse de liste indisponible ou non valide. Ne relancez pas une commande sur cette base.");}
  finally{busy=false;sync();}
 });
 command.addEventListener("change",()=>{manual.value="";resetApproval();});
 manual.addEventListener("input",resetApproval);
 timeout.addEventListener("change",resetApproval);
 approve.addEventListener("change",()=>{approval=approve.checked?signature(payload()):null;sync();});
 reconciled.addEventListener("change",sync);
 load.addEventListener("click",async()=>{
  if(busy||job||uncertain)return;
  busy=true;resetOptions();result.textContent="";resetApproval();
  try{
   const data=await call("mada_list_projects",{});
   if(!Array.isArray(data.projects))throw Error("invalid projects");
   const seen=new Set();
   for(const p of data.projects.slice(0,100)){
    if(!p||p.agentConnected!==true||!uuid.test(p.agentId)||!alias.test(p.projectId)||typeof p.name!=="string")continue;
    const key=p.agentId+"/"+p.projectId;if(seen.has(key))continue;seen.add(key);
    projects.push({key,agentId:p.agentId,projectId:p.projectId});
    const o=document.createElement("option");o.value=key;o.textContent=p.name.slice(0,80)+" · "+p.projectId+" · agent "+p.agentId.slice(-8);target.appendChild(o);
   }
   tell(projects.length?projects.length+" projet(s) connecté(s). Sélectionnez explicitement l’agent et le projet.":"Aucun projet connecté. Rétablissez la connexion de l’agent.");
  }catch{resetOptions();tell("Liste indisponible ou non autorisée. Aucun ordre envoyé.");}
  finally{busy=false;resetApproval();}
 });
 send.addEventListener("click",async()=>{
  const args=payload();
  if(busy||job||uncertain||!args||!approve.checked||approval!==signature(args))return;
  // A missing bridge is distinguishable from an ambiguous submission: no call is made.
  if(getHost()===null&&(typeof window==="undefined"||typeof window.openai?.callTool!=="function")){
   resetApproval();tell("Client interactif non connecté. Aucun ordre envoyé. Ouvrez le panneau dans un client MCP Apps compatible, puis confirmez de nouveau.");return;
  }
  busy=true;clearFolders();resetApproval();result.textContent="";tell("Demande d’exécution envoyée au client MCP. Respectez toute confirmation du client.");
  try{
   const r=await call("mada_run_command",args);
   if(!uuid.test(r.jobId)||r.status!=="queued"||r.operation!=="run_command"||r.projectId!==args.projectId)throw Error("unexpected job result");
   job={id:r.jobId,projectId:args.projectId,program:args.program,args:[...args.args],cwd:args.cwd};tell("En file d’attente. Travail "+job.id+". Vérifiez le résultat ; ne renvoyez pas la commande.");
  }catch{
   uncertain=true;reconciled.checked=false;tell("Exécution non confirmée (refus ou réponse interrompue). Vérifiez l’historique avant tout nouvel envoi. Aucun renvoi automatique.");
  }finally{manual.value="";busy=false;sync();}
 });
 check.addEventListener("click",async()=>{
  if(busy||!job||finished)return;
  busy=true;sync();
  try{
   const r=await call("mada_job_status",{jobId:job.id});
   if(r.jobId!==job.id||r.projectId!==job.projectId||r.profile!=="run_command"||!["queued","running","succeeded","failed","cancelled"].includes(r.status))throw Error("unexpected status");
   finished=["succeeded","failed","cancelled"].includes(r.status);
   tell("Travail "+job.id+" · "+r.status+(finished?" · terminé":" · vérifiez à nouveau manuellement"));
   const code=r.result?.exitCode,timedOut=r.result?.timedOut;
   const cwdMatches=r.result?.cwd===job.cwd;
   let details=(Number.isInteger(code)?"Code de sortie : "+code+"\n":"")+(typeof timedOut==="boolean"?"Délai dépassé : "+(timedOut?"oui":"non"):"");
   // Display a recognized version string only; no arbitrary stdout/stderr.
   if(cwdMatches&&code===0&&timedOut===false&&job.args.length===1&&job.args[0]==="--version"){
    const v=typeof r.result?.stdout==="string"&&r.result.stdout.length<=100?r.result.stdout.trim():"";
    const patterns={node:/^v[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}$/,npm:/^[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}$/,git:/^git version [0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}(?:\.[0-9]{1,3})?$/,python3:/^Python [0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}$/};
    if(Object.hasOwn(patterns,job.program)&&patterns[job.program].test(v))details+="\nVersion : "+v;
   }
   result.textContent=details;
   if(finished&&r.status==="succeeded"&&(!cwdMatches||!Number.isInteger(code)||code!==0||timedOut!==false))tell("Travail terminé, succès de la commande non établi. Vérifiez le répertoire et le code de sortie.");
  }catch{tell("Résultat indisponible. Ne renvoyez pas la commande ; réessayez uniquement la vérification.");}
  finally{busy=false;sync();}
 });
 fresh.addEventListener("click",()=>{
  if(busy||(!finished&&!(uncertain&&reconciled.checked)))return;
  job=null;uncertain=false;finished=false;command.value="";manual.value="";timeout.value="120000";reconciled.checked=false;result.textContent="";
  resetOptions();resetApproval();tell("Nouveau cycle : rechargez les projets et confirmez la nouvelle commande.");
 });
 resetOptions();resetApproval();
 if(typeof installTerminal==="function")terminalController=installTerminal(el,call,directoryContext,parseLine,openSecure);
}
