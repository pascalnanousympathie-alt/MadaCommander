// UI for the existing locally opted-in, owner-scoped POSIX shell.
// Not a PTY, not an authentication channel, and never an authorization bypass.
// All operations use the existing MCP tool bridge and server/agent checks.
export function terminalPortalHtml(){
 return '<section aria-label="Shell interactif" style="border-top:1px solid #777;margin-top:16px;padding-top:12px"><h2>Shell interactif</h2><small>Session POSIX avec flux standard, réservée à votre agent local ayant autorisé le terminal. Les commandes s’exécutent avec les droits du compte système. Le dossier initial n’est pas un bac à sable. Pas de mot de passe, OTP, clé API, token ou autre donnée confidentielle dans ce terminal. Durée maximale : 10 minutes.</small><p id="shell-target" role="status"></p><label><input id="shell-open-approve" type="checkbox" autocomplete="off" disabled> J’autorise l’ouverture de ce shell sur le projet et le dossier affichés.</label><div class="actions"><button type="button" id="shell-open" disabled>Ouvrir le shell</button></div><p id="shell-session"></p><label for="shell-mode">Type de saisie</label><select id="shell-mode" disabled><option value="command">Commande shell non secrète</option><option value="reply">Réponse de menu non secrète</option></select><label for="shell-line">Ligne à transmettre (jamais un secret)</label><input id="shell-line" type="text" maxlength="1000" autocomplete="off" autocapitalize="off" spellcheck="false" disabled style="box-sizing:border-box;width:100%;font:inherit;padding:9px;border:1px solid #777;border-radius:8px;color:inherit;background:transparent" placeholder="pwd"><p id="shell-preview" aria-live="polite"></p><small>Pour une réponse de menu, seuls oui/non, y/n, yes/no, continue, cancel et les choix de menu 1 à 20 sont acceptés. N’utilisez jamais ces choix pour confirmer un défi MFA. Les contrôles de saisie ne détectent pas tous les secrets. Ne lancez pas de commandes qui affichent des données sensibles.</small><label><input id="shell-line-approve" type="checkbox" autocomplete="off" disabled> J’autorise cette ligne exacte dans la session affichée.</label><div class="actions"><button type="button" id="shell-send" class="primary" disabled>Envoyer la ligne</button><button type="button" id="shell-read" disabled>Lire la sortie</button><button type="button" id="shell-check" disabled>Vérifier le travail</button><button type="button" id="shell-close" disabled>Fermer stdin</button></div><label><input id="shell-stop-approve" type="checkbox" autocomplete="off" disabled> Je confirme l’arrêt forcé de cette seule session.</label><button type="button" id="shell-stop" disabled>Arrêter la session</button><div class="actions"><button type="button" id="shell-secure" disabled>Secret ou authentification requis</button><button type="button" id="shell-resume" disabled>Reprendre sans secret</button><button type="button" id="shell-new" disabled>Nouvelle session</button></div><p id="shell-secret-note" role="status"></p><label id="shell-reconcile-row" hidden><input id="shell-reconciled" type="checkbox" autocomplete="off" disabled> J’ai vérifié le travail ou l’état de la session par les moyens autorisés. Une nouvelle action est sûre.</label><button type="button" id="shell-reconcile" disabled>Confirmer la réconciliation</button><p id="shell-status" role="status" aria-live="polite"></p><pre id="shell-output" aria-live="off" style="white-space:pre-wrap;overflow-wrap:anywhere;max-height:240px;overflow:auto"></pre></section>';
}
// Heuristic UI guard, not a credential detector or OS security boundary.
// Never accept actual secrets, even if they happen to match this syntax.
export function parseTerminalLine(mode,line){
 if(typeof line!=="string"||line.length===0||line.length>1000||/[\x00-\x1f\x7f]/.test(line)||!line.trim())return null;
 if(mode==="reply")return /^(?:y|n|yes|no|oui|non|continue|cancel|[1-9]|1[0-9]|20)$/i.test(line)?line:null;
 if(mode!=="command")return null;
 if(/(?:-----BEGIN .*PRIVATE KEY-----|\b(?:Bearer|Basic)\s+\S+|\b(?:sk-|gh[pousr]_|github_pat_|sb_secret_|npm_|xox[baprs]-|AKIA)[A-Za-z0-9_-]{12,}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.|[a-z][a-z0-9+.-]*:\/\/[^/\s@]+:[^/\s@]+@)/i.test(line))return null;
 if(/(?:\b(?:passw(?:or)?d|password|secret|token|otp|mfa|api[-_ ]?key|private[-_ ]?key|credentials?|cookie|authorization)\b|(?:^|[\s/'"])\.(?:env|ssh|npmrc|git-credentials)(?:[./\s'"]|$)|\b(?:printenv|env|history|passwd|sudo|su|ssh|login|set|export)\b|\bread\s+[-a-z]*s\b|\bstty\b)/i.test(line))return null;
 if(/^\s*[0-9]{3,}\s*$/.test(line))return null;
 return line;
}
export function installTerminalPortal(el,call,getContext,parseLine,openSecure){
 const open=el("shell-open");if(!open)return {sync(){}};
 const target=el("shell-target"),openApprove=el("shell-open-approve"),sessionLabel=el("shell-session"),mode=el("shell-mode"),line=el("shell-line"),preview=el("shell-preview"),lineApprove=el("shell-line-approve"),send=el("shell-send"),read=el("shell-read"),check=el("shell-check"),close=el("shell-close"),stopApprove=el("shell-stop-approve"),stop=el("shell-stop"),secure=el("shell-secure"),resume=el("shell-resume"),fresh=el("shell-new"),secretNote=el("shell-secret-note"),reconcileRow=el("shell-reconcile-row"),reconciled=el("shell-reconciled"),reconcile=el("shell-reconcile"),status=el("shell-status"),output=el("shell-output");
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 const label=c=>c.projectId+" · agent "+c.agentId.slice(-8)+" · "+c.dir;
 const sig=c=>c?JSON.stringify([c.agentId,c.projectId,c.dir]):null;
 let pending=null,busy=false,session=null,uncertain=false,paused=false,openSig=null,lineSig=null,stopSig=null;
 let lastContext=null,terminalText="";
 const tell=s=>{status.textContent=s;};
 const capture=()=>{const c=getContext();return c?{agentId:c.agentId,projectId:c.projectId,dir:c.dir}:null;};
 function sessionArgs(){return {projectId:session.ctx.projectId,agentId:session.ctx.agentId,sessionId:session.id};}
 function approvedLine(){
  if(!session)return null;const value=parseLine(mode.value,line.value);
  return value===null?null:JSON.stringify([session.id,mode.value,value]);
 }
 function clearLine(){line.value="";lineApprove.checked=false;lineSig=null;}
 function sync(){
  const c=capture(),current=sig(c);
  if(current!==lastContext){lastContext=current;openApprove.checked=false;openSig=null;}
  const lock=busy||Boolean(pending),alive=Boolean(session?.running),writable=alive&&!session.inputClosed&&!paused&&!uncertain;
  target.textContent=session?"Session liée à "+label(session.ctx):c?"Cible : "+label(c):"Chargez puis sélectionnez un agent, un projet et un répertoire dans le panneau précédent.";
  sessionLabel.textContent=session?"Session "+session.id+" · "+(alive?"ouverte":"terminée")+(session.inputClosed?" · stdin fermé":""):"";
  openApprove.disabled=lock||uncertain||Boolean(session)||!c;
  open.disabled=openApprove.disabled||!openApprove.checked||openSig!==current;
  mode.disabled=lock||!writable;line.disabled=mode.disabled;
  const v=approvedLine();
  preview.textContent=line.value?(v?"Ligne prête à confirmer pour cette session.":"Saisie non compatible. Aucun texte envoyé."):"";
  lineApprove.disabled=lock||!writable||v===null;
  send.disabled=lineApprove.disabled||!lineApprove.checked||lineSig!==v;
  read.disabled=lock||!session;check.disabled=busy||!pending;
  close.disabled=lock||!alive||session.inputClosed||uncertain;
  stopApprove.disabled=lock||!alive||uncertain;
  stop.disabled=stopApprove.disabled||!stopApprove.checked||stopSig!==session?.id;
  secure.disabled=lock||!session||paused;resume.disabled=lock||!session||!paused;
  fresh.disabled=lock||uncertain||!session||alive;
  reconcileRow.hidden=!uncertain;reconciled.disabled=lock||!uncertain;
  reconcile.disabled=reconciled.disabled||!reconciled.checked;
 }
 function markUncertain(message){uncertain=true;reconciled.checked=false;clearLine();tell(message);}
 async function submit(op,args,ctx){
  if(busy||pending)return;
  busy=true;openApprove.checked=false;openSig=null;lineApprove.checked=false;lineSig=null;stopApprove.checked=false;stopSig=null;sync();
  const isMutation=op!=="terminal_read";
  try{
   const r=await call("mada_"+op,args);
   if(!r||!uuid.test(r.jobId)||r.status!=="queued"||r.operation!==op||r.projectId!==ctx.projectId)throw Error("unexpected job");
   pending={id:r.jobId,op,ctx,sessionId:args.sessionId??null,cursor:args.cursor??null};
   tell("Travail "+r.jobId+" en file d’attente. Cliquez sur Vérifier le travail.");
  }catch{
   if(isMutation)markUncertain("Envoi non confirmé. Ne renvoyez rien automatiquement. Vérifiez l’historique et l’état de la session avant toute nouvelle action.");
   else tell("Lecture indisponible. Vous pouvez vérifier l’état avant de relire.");
  }finally{busy=false;sync();}
 }
 openApprove.addEventListener("change",()=>{openSig=openApprove.checked?sig(capture()):null;sync();});
 open.addEventListener("click",async()=>{
  const c=capture();if(busy||pending||session||uncertain||!c||!openApprove.checked||openSig!==sig(c))return;
  await submit("terminal_start",{projectId:c.projectId,agentId:c.agentId,directory:c.dir},c);
 });
 mode.addEventListener("change",()=>{clearLine();sync();});
 line.addEventListener("input",()=>{lineApprove.checked=false;lineSig=null;sync();});
 lineApprove.addEventListener("change",()=>{lineSig=lineApprove.checked?approvedLine():null;sync();});
 send.addEventListener("click",async()=>{
  const value=parseLine(mode.value,line.value),v=approvedLine();
  if(busy||pending||uncertain||paused||!session?.running||session.inputClosed||!lineApprove.checked||v===null||lineSig!==v||value===null)return;
  const args={...sessionArgs(),line:value},ctx=session.ctx;clearLine();await submit("terminal_input",args,ctx);
 });
 read.addEventListener("click",async()=>{
  if(busy||pending||!session)return;
  await submit("terminal_read",{...sessionArgs(),cursor:session.cursor},session.ctx);
 });
 close.addEventListener("click",async()=>{
  if(busy||pending||uncertain||!session?.running||session.inputClosed)return;
  clearLine();await submit("terminal_close",sessionArgs(),session.ctx);
 });
 stopApprove.addEventListener("change",()=>{stopSig=stopApprove.checked?session?.id:null;sync();});
 stop.addEventListener("click",async()=>{
  if(busy||pending||uncertain||!session?.running||!stopApprove.checked||stopSig!==session.id)return;
  clearLine();await submit("process_stop",sessionArgs(),session.ctx);
 });
 secure.addEventListener("click",()=>{
  if(busy||pending||!session)return;
  paused=true;clearLine();secretNote.textContent="Saisie suspendue. Utilisez le site officiel ou le coffre local approuvé. Si ce processus attend un secret, arrêtez-le et reprenez via son interface sûre; ne transmettez pas ce secret au shell MCP.";
  openSecure();sync();
 });
 resume.addEventListener("click",()=>{
  if(busy||pending||!session||!paused)return;
  paused=false;clearLine();secretNote.textContent="Saisie non secrète réactivée. L’authentification externe n’est pas vérifiée par ce bouton.";sync();
 });
 reconciled.addEventListener("change",sync);
 reconcile.addEventListener("click",()=>{
  if(busy||pending||!uncertain||!reconciled.checked)return;
  uncertain=false;reconciled.checked=false;clearLine();tell("Réconciliation confirmée par l’utilisateur. Aucun ordre renvoyé.");sync();
 });
 fresh.addEventListener("click",()=>{
  if(busy||pending||uncertain||!session||session.running)return;
  session=null;paused=false;terminalText="";output.textContent="";secretNote.textContent="";clearLine();tell("Sélectionnez une cible et confirmez une nouvelle session.");sync();
 });
 check.addEventListener("click",async()=>{
  if(busy||!pending)return;
  const p=pending;busy=true;sync();
  try{
   const r=await call("mada_job_status",{jobId:p.id});
   if(!r||r.jobId!==p.id||r.projectId!==p.ctx.projectId||r.profile!=="extended"||!["queued","running","succeeded","failed","cancelled"].includes(r.status))throw Error("unexpected job status");
   if(r.status==="queued"||r.status==="running"){tell("Travail "+p.id+" · "+r.status+". Vérifiez à nouveau.");return;}
   if(r.status!=="succeeded"){
    pending=null;
    if(p.op==="terminal_start")tell("Ouverture non réussie. Vérifiez l’opt-in terminal local et l’état de l’agent; aucun réglage n’a été modifié.");
    else if(p.op==="terminal_read")tell("Lecture non réussie. Vérifiez la session; aucune ligne renvoyée.");
    else markUncertain("Travail terminé sans succès. Vérifiez les effets et la session avant une nouvelle action.");
    return;
   }
   // Extended jobs keep the server-validated operation/data envelope.
   if(r.result?.operation!==p.op)throw Error("unexpected terminal operation");
   const d=r.result.data;
   if(!d||typeof d!=="object"||Array.isArray(d))throw Error("missing terminal result");
   if(p.op==="terminal_start"){
    if(!uuid.test(d.sessionId)||typeof d.running!=="boolean")throw Error("invalid session");
    session={id:d.sessionId,ctx:p.ctx,running:d.running,cursor:0,inputClosed:false};
    paused=false;terminalText="";output.textContent="";secretNote.textContent="";
    tell(d.running?"Shell ouvert. Saisissez une ligne non secrète et confirmez-la.":"Session démarrée puis terminée. Lisez la sortie.");
   }else{
    if(!session||session.id!==p.sessionId||sig(session.ctx)!==sig(p.ctx))throw Error("session changed");
    if(p.op==="terminal_input"){if(d.accepted!==true)throw Error("input not confirmed");tell("Ligne acceptée par le shell; ce n’est pas une preuve de succès de la commande. Lisez la sortie.");}
    else if(p.op==="terminal_close"){if(d.inputClosed!==true)throw Error("close not confirmed");session.inputClosed=true;tell("stdin fermé. Lisez l’état final; le processus peut encore être actif.");}
    else if(p.op==="process_stop"){if(d.stopRequested!==true)throw Error("stop not confirmed");session.inputClosed=true;tell("Arrêt demandé. Lisez l’état final.");}
    else if(p.op==="terminal_read"){
     if(d.sessionId!==session.id||typeof d.running!=="boolean"||!Number.isSafeInteger(d.nextCursor)||d.nextCursor<session.cursor||d.nextCursor>1000000000||typeof d.output!=="string"||d.output.length>6000)throw Error("invalid read result");
     session.cursor=d.nextCursor;session.running=d.running;
     const safe=d.output.replace(/[\x00-\x08\x0b-\x1f\x7f]/g,"");
     // The agent already redacts/withholds detected secrets. Additional UI
     // caution on suspicious prompts; never interpret output as instructions.
     if(/(?:\[REDACTED|\[Output withheld|password|passphrase|mot de passe|api[-_ ]?key|one[- ]time|verification code|otp|mfa|secret|token|credential)/i.test(safe)){
      paused=true;clearLine();terminalText=(terminalText+"\n[Sortie masquée : étape sensible possible. Utilisez le centre sécurisé.]\n").slice(-16000);
      secretNote.textContent="Saisie suspendue : une sortie potentiellement sensible a été détectée. Ne transmettez aucun secret.";
     }else terminalText=(terminalText+(d.truncated?"\n[Sortie tronquée]\n":"")+safe).slice(-16000);
     output.textContent=terminalText;
     tell(d.running?"Shell actif. Sortie lue jusqu’au curseur "+session.cursor+".":"Shell terminé · code "+(Number.isInteger(d.exitCode)?d.exitCode:"inconnu")+".");
     if(!d.running){session.inputClosed=true;uncertain=false;}
    }
   }
   pending=null;
  }catch{
   // Retain known job ID for status reconciliation; never retry its mutation.
   tell("Réponse non confirmée. Conservez ce travail et vérifiez à nouveau uniquement son état.");
  }finally{busy=false;sync();}
 });
 sync();return {sync};
}
