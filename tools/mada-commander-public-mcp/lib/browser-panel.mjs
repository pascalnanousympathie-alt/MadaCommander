export const browserPanel=`<details id="b-panel"><summary id="b-title">Navigateur</summary>
<label for="b-lang">Français · Malagasy · English</label>
<select id="b-lang"><option value="fr">Français</option><option value="mg">Malagasy</option><option value="en">English</option></select>
<label id="b-mode-label" for="b-mode">Mode</label><select id="b-mode"><option value="auto">Auto</option><option value="visible">Local visible</option><option value="headless">Local Headless</option><option value="cloud">Cloud Browser</option></select>
<label id="b-project-label" for="b-project">Projet</label><select id="b-project"></select>
<label id="b-site-label" for="b-site">Page</label><select id="b-site"></select>
<div class="actions"><button type="button" id="b-connect"></button><button type="button" id="b-reconnect"></button><button type="button" id="b-test"></button><button type="button" class="primary" id="b-start"></button><button type="button" id="b-poll"></button><button type="button" id="b-stop"></button><button type="button" id="b-close"></button></div>
<p role="status" id="b-result" aria-live="polite"></p></details>`;
export function installBrowserPanel(el,invoke){
 const get=k=>el("b-"+k);
 if(!get("panel"))return;
 const words={
 fr:["Navigateur","Projet","Page","Connecter","Reconnecter","Tester","Démarrer","Résultat","Arrêter","Fermer la session","Choisir un projet","Démo locale","Confirmer le démarrage","En attente. Vérifiez le résultat.","Ouverture demandée, affichage non vérifié","Session fermée","Hors ligne ou indisponible","État incertain. Consultez l’historique avant toute nouvelle demande.","Configuration requise","Prêt à tester","Arrêt en attente","Test terminé","Choisissez un navigateur","Projet local"],
 mg:["Navigateur","Tetikasa","Pejy","Ampifandraiso","Avereno ny fifandraisana","Andramo","Atombohy","Valiny","Ajanony","Akatona","Misafidiana tetikasa","Pejy fitsapana","Hamafiso ny fanombohana","Miandry. Zahao ny valiny.","Nalefa ny fangatahana, mbola tsy hita ny pejy","Nakatona ny session","Offline na tsy azo ampiasaina","Tsy fantatra ny valiny. Zahao aloha ny historique.","Mila fikirakirana","Azo andramana","Miandry fijanonana","Vita ny test","Misafidiana navigateur","Tetikasa eto an-toerana"],
 en:["Browser","Project","Page","Connect","Reconnect","Test","Start","Result","Stop","Close session","Select a project","Local demo","Confirm start","Pending. Check result.","Open requested, rendering unverified","Session closed","Offline or unavailable","Unknown outcome. Check history before retrying.","Setup needed","Ready to test","Stop pending","Test complete","Select a browser","Local project"]};
 const keys=["title","project-label","site-label","connect","reconnect","test","start","poll","stop","close"];
 const project=get("project"),mode=get("mode"),site=get("site"),lang=get("lang"),result=get("result");
 let projects=[],job=null,session=null,busy=false,uncertain=false,armed=false,stop=false;
 const t=i=>words[lang.value||"fr"][i],say=(i,s="")=>{result.textContent=t(i)+" "+s;};
 const option=(sel,value,text)=>{const o=document.createElement("option");o.value=value;o.textContent=text;sel.appendChild(o);};
 const external=()=>["cloud","visible"].includes(mode.value);
 const target=()=>projects[Number(project.value)-1];
 function refresh(){
  keys.forEach((k,i)=>get(k).textContent=t(i));
  get("start").textContent=armed?t(12):t(6);
  const locked=!!(busy||job||session||uncertain);
  project.disabled=mode.disabled=site.disabled=get("connect").disabled=locked;
  get("reconnect").disabled=busy||!!job||uncertain;
  get("test").disabled=get("start").disabled=locked||!target();
  get("poll").disabled=busy||!job;
  get("stop").disabled=busy||(!session&&!job)||job?.op==="preview_close"||stop||uncertain;
  get("close").disabled=busy||!!job||!session||uncertain;
 }
 function sites(){
  site.replaceChildren();
  if(external()){option(site,"example","https://example.org/");option(site,"mada","Mada Commander (production)");}
  else{option(site,"demo",t(11));option(site,"index",t(23)+" · index.html");}
 }
 function reset(){armed=false;result.textContent="";refresh();}
 async function queue(op,args){
  const p=target();
  const r=await invoke("mada_browser_"+op,{agentId:p.agentId,projectId:p.projectId,...args});
  if(!r?.jobId||r.status!=="queued"||r.operation!=="browser_"+op||r.projectId!==p.projectId)throw Error();
  job={id:r.jobId,op};say(13);
 }
 async function load(){
  const data=await invoke("mada_list_projects",{});
  projects=data.projects.filter(p=>p.agentConnected===true&&p.agentId&&p.projectId).slice(0,100);
  project.replaceChildren();option(project,"",t(10));
  projects.forEach((p,i)=>option(project,String(i+1),(i+1)+" · "+p.name));
  say(projects.length?10:16,String(projects.length));
 }
 async function poll(){
  const r=await invoke("mada_job_status",{jobId:job.id});
  if(r.jobId!==job.id||r.profile!=="extended"||r.projectId!==target().projectId)throw Error();
  if(["running","queued"].includes(r.status)){say(stop?20:13);return;}
  if(!["succeeded","cancelled","failed"].includes(r.status))throw Error();
  const op=job.op;job=null;
  if(r.status!=="succeeded"){stop=false;say(16,r.status);return;}
  const data=r.result?.data;
  if(!data||r.result.operation!=="browser_"+op){uncertain=true;throw Error();}
  if(op==="preview_close"&&data.closed!==true){uncertain=true;throw Error();}
  if(data.closed===true){
   if(op!=="preview_close"||data.sessionId&&data.sessionId!==session){uncertain=true;throw Error();}session=null;stop=false;say(15);return;}
  if(data.mode==="probe"){
   const v=data[mode.value==="auto"?"headless":mode.value];
   say(v==="configure"?18:v==="untested"?19:16,(v==="unavailable"?"⚪":"🟠")+" "+data.freeMiB+" MiB");stop=false;return;
  }
  if(data.intentAccepted){say(14);stop=false;return;}
  if(!data.sessionId||session&&session!==data.sessionId){uncertain=true;throw Error();}
  session=data.sessionId;
  if(stop){uncertain=true;await queue("preview_close",{sessionId:session});uncertain=false;return;}
  say(21,["🟢 "+data.mode,data.title||data.browser,data.oneShot?({mg:"Valiny voatahiry · 2 min",en:"Saved result · 2 min",fr:"Résultat conservé · 2 min"})[lang.value]:null].filter(Boolean).join(" · "));
 }
 async function action(k){
  if(busy||get(k).disabled)return;
  busy=true;refresh();
  try{
   if(k!=="start")armed=false;
   if(k==="connect"||k==="reconnect"&&!session)return await load();
   if(k==="poll")return await poll();
   if(k==="stop"&&job){stop=true;say(20);return;}
   if(k==="close"||k==="stop")return await queue("preview_close",{sessionId:session});
   if(k==="reconnect")return await queue("preview_status",{sessionId:session});
   if(k==="start"&&!armed){armed=true;say(12,mode.value+" · "+site.value);return;}
   armed=false;
   const args={directory:".",entryFile:site.value==="index"?"index.html":"@demo",width:390,height:844,enableLocalJs:!external()&&site.value==="demo",mode:k==="test"?"probe":mode.value};
   if(external()&&k==="start")Object.assign(args,{confirmed:true,site:site.value});
   await queue("preview_start",args);
  }catch{
   if(!["poll","connect","reconnect"].includes(k))uncertain=true;
   say(uncertain?17:16);
  }finally{busy=false;refresh();}
 }
 for(const k of keys.slice(3))get(k).addEventListener("click",()=>action(k));
 mode.addEventListener("change",()=>{sites();reset();});
 for(const n of [site,project])n.addEventListener("change",reset);
 lang.addEventListener("change",()=>{
  if(project.options?.length)project.options[0].textContent=t(10);
  if(!external()&&site.options?.length===2){
   site.options[0].textContent=t(11);
   site.options[1].textContent=t(23)+" · index.html";
  }
  if(!session&&!job&&!busy&&!uncertain){reset();if(!target())say(10);}else refresh();
 });
 option(project,"",t(10));sites();refresh();say(10);
}
