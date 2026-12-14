// A bounded, user-triggered command panel. No secret or arbitrary shell input.
// The UI cannot grant access: existing MCP OAuth, ownership, quota, approvals,
// agent opt-ins and server validation still apply to every invocation.
export const PORTAL_COMMANDS = Object.freeze({
 "node --version": ["node", ["--version"]],
 "npm --version": ["npm", ["--version"]],
 "git --version": ["git", ["--version"]],
 "git rev-parse --short HEAD": ["git", ["rev-parse","--short","HEAD"]],
 "git status --short --branch": ["git", ["status","--short","--branch"]],
 "npm test": ["npm", ["test"]],
 "npm run lint": ["npm", ["run","lint"]],
 "npm run typecheck": ["npm", ["run","typecheck"]],
 "npm run build": ["npm", ["run","build"]]
});
export function commandPortalHtml(){
 return '<section aria-label="Terminal interactif" style="border-top:1px solid #777;margin-top:16px;padding-top:12px"><h2>Terminal interactif</h2><small>Commandes sans secret uniquement. Ne saisissez aucun OTP, mot de passe, token, clé API ni valeur confidentielle. Seuls les modèles ci-dessous peuvent être transmis.</small><div class="actions"><button type="button" id="portal-load">Charger mes projets connectés</button></div><label for="portal-target">Agent et projet autorisés</label><select id="portal-target" disabled><option value="">Sélectionner un projet</option></select><label for="portal-command">Commande (modèle exact, sans secret)</label><select id="portal-command"><option value="">Choisir une commande</option>'+
 Object.keys(PORTAL_COMMANDS).map(c=>'<option value="'+c+'">'+c+'</option>').join("")+
 '</select><p><small>Les scripts npm exécutent le code du projet : choisissez uniquement un projet de confiance. Pour toute autre commande, demandez une préparation dans le chat et utilisez les outils existants avec leur confirmation. Les secrets restent sur le service officiel ou l’interface locale approuvée.</small></p><label style="display:flex;align-items:start;gap:8px"><input id="portal-approve" type="checkbox" autocomplete="off" disabled> J’autorise cette commande exacte sur l’agent et le projet sélectionnés.</label><div class="actions"><button type="button" id="portal-send" class="primary" disabled>Exécuter la commande</button><button type="button" id="portal-check" disabled>Vérifier le résultat</button><button type="button" id="portal-new" disabled>Nouveau cycle</button></div><p id="portal-status" role="status" aria-live="polite">Chargez les projets, puis choisissez une commande.</p><pre id="portal-result" style="white-space:pre-wrap;overflow-wrap:anywhere"></pre></section>';
}
// Serialized into the existing MCP App resource; dependencies are passed
// explicitly so no imports, network fetch, local storage or secret bridge exist.
export function installCommandPortal(el,rpc,getHost,commands){
 const load=el("portal-load");
 if(!load)return;
 const target=el("portal-target"),command=el("portal-command"),approve=el("portal-approve"),send=el("portal-send"),check=el("portal-check"),fresh=el("portal-new"),status=el("portal-status"),result=el("portal-result");
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,alias=/^[a-z][a-z0-9_-]{0,39}$/;
 let projects=[],busy=false,job=null,uncertain=false,finished=false;
 const tell=s=>{status.textContent=s;};
 const chosen=()=>projects.find(p=>p.key===target.value);
 const selected=()=>Object.hasOwn(commands,command.value)?commands[command.value]:null;
 function sync(){
  const locked=busy||Boolean(job)||uncertain;
  load.disabled=locked;target.disabled=locked||projects.length===0;command.disabled=locked;
  approve.disabled=locked||!chosen()||!selected();
  send.disabled=approve.disabled||!approve.checked;
  check.disabled=busy||!job||finished;
  fresh.disabled=busy||(!finished&&!uncertain);
 }
 function resetApproval(){approve.checked=false;sync();}
 function resetOptions(){
  projects=[];target.replaceChildren();
  const opt=document.createElement("option");opt.value="";opt.textContent="Sélectionner un projet";target.appendChild(opt);target.value="";
 }
 async function call(name,args){
  let r;
  // Prefer the standards bridge, fall back only before any request is sent.
  if(getHost()!==null)r=await rpc("tools/call",{name,arguments:args});
  else if(typeof window.openai?.callTool==="function")r=await window.openai.callTool(name,args);
  else throw Error("host unavailable");
  if(!r||r.isError===true||!r.structuredContent||typeof r.structuredContent!=="object")throw Error("tool rejected or missing result");
  return r.structuredContent;
 }
 target.addEventListener("change",resetApproval);
 command.addEventListener("change",resetApproval);
 approve.addEventListener("change",sync);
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
  const p=chosen(),c=selected();
  if(busy||job||uncertain||!p||!c||!approve.checked)return;
  const args={projectId:p.projectId,agentId:p.agentId,program:c[0],args:[...c[1]],cwd:".",timeoutMs:120000};
  busy=true;resetApproval();result.textContent="";tell("Demande d’exécution envoyée au client MCP. Respectez toute confirmation du client.");
  try{
   const r=await call("mada_run_command",args);
   if(!uuid.test(r.jobId)||r.status!=="queued"||r.operation!=="run_command"||r.projectId!==p.projectId)throw Error("unexpected job result");
   job={id:r.jobId,projectId:p.projectId,program:c[0],args:[...c[1]]};tell("En file d’attente. Travail "+job.id+". Vérifiez le résultat ; ne renvoyez pas la commande.");
  }catch{
   // An interrupted response is not proof of non-execution. Never auto-retry.
   uncertain=true;tell("Exécution non confirmée (refus ou réponse interrompue). Vérifiez l’historique avant tout nouvel envoi. Aucun renvoi automatique.");
  }finally{busy=false;sync();}
 });
 check.addEventListener("click",async()=>{
  if(busy||!job||finished)return;
  busy=true;sync();
  try{
   const r=await call("mada_job_status",{jobId:job.id});
   if(r.jobId!==job.id||r.projectId!==job.projectId||r.profile!=="run_command"||!["queued","running","succeeded","failed","cancelled"].includes(r.status))throw Error("unexpected status");
   finished=["succeeded","failed","cancelled"].includes(r.status);
   tell("Travail "+job.id+" · "+r.status+(finished?" · terminé":" · vérifiez à nouveau manuellement"));
   // Only allow bounded numeric execution evidence. Raw output can include secrets.
   const code=r.result?.exitCode, timedOut=r.result?.timedOut;
   result.textContent=(Number.isInteger(code)?"Code de sortie : "+code+"\n":"")+(typeof timedOut==="boolean"?"Délai dépassé : "+(timedOut?"oui":"non"):"");
   if(finished&&r.status==="succeeded"&&(!Number.isInteger(code)||code!==0||timedOut!==false))tell("Travail terminé, succès de la commande non établi. Vérifiez le code de sortie.");
  }catch{tell("Résultat indisponible. Ne renvoyez pas la commande ; réessayez uniquement la vérification.");}
  finally{busy=false;sync();}
 });
 fresh.addEventListener("click",()=>{
  if(busy||(!finished&&!uncertain))return;
  job=null;uncertain=false;finished=false;command.value="";result.textContent="";
  resetOptions();resetApproval();tell("Nouveau cycle : rechargez les projets et confirmez la nouvelle commande.");
 });
 resetOptions();resetApproval();
}
