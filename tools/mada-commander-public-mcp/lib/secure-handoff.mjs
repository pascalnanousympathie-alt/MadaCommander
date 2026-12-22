import {browserPanel,installBrowserPanel} from "./browser-panel.mjs";
import {terminalPortalHtml,installTerminalPortal,parseTerminalLine} from "./terminal-portal.mjs";
import { PORTAL_COMMANDS, commandPortalHtml, installCommandPortal, parsePortalCommand, parsePortalDirectory } from "./command-portal.mjs";
// Public static UI; never receive or relay a credential.
// Command actions are explicit user interactions using existing authorized MCP tools.
// Keep old saved conversations readable. Advertise only the current template.
export const PREVIOUS_HANDOFF_URI = "ui://mada-commander/secure-interaction-v4.html";
export const V41_URI="ui://mada-commander/secure-interaction-v4-1.html";
export const V42_URI="ui://mada-commander/secure-interaction-v4-2.html";
export const HANDOFF_URI = "ui://mada-commander/secure-interaction-v4-3.html";
export const HANDOFF_MIME = "text/html;profile=mcp-app";
const MADA = "https://mada-commander-public-mcp.vercel.app/";
export const DESTINATIONS = Object.freeze({
  mada: Object.freeze({portal:MADA}),
  google: Object.freeze({portal:"https://accounts.google.com/",recovery:"https://accounts.google.com/signin/recovery"}),
  vercel: Object.freeze({portal:"https://vercel.com/login"}),
  github: Object.freeze({portal:"https://github.com/login",recovery:"https://github.com/password_reset",key:"https://github.com/settings/tokens"}),
  openai: Object.freeze({portal:"https://platform.openai.com/",key:"https://platform.openai.com/api-keys"}),
  cloudflare: Object.freeze({portal:"https://dash.cloudflare.com/"}),
  backblaze: Object.freeze({portal:"https://secure.backblaze.com/"})
});
export function resolveDestination(service,method,table=DESTINATIONS){
  if(!Object.prototype.hasOwnProperty.call(table,service)||!["login","google","otp","key","recovery","alternative","local"].includes(method))return null;
  // OTP and alternative methods must use the existing challenge, not a new login.
  if(method==="otp"||method==="alternative"||method==="local")return null;
  const row=table[service];
  if(method==="key")return row.key||null;
  if(method==="recovery")return row.recovery||row.portal;
  return row.portal;
}
export function handoffTools(tools){
  return tools.map(t=>t.name==="mada_connection_help"?{
    ...t,description:t.description+" Open the secure interaction panel for manual sign-in, Google OAuth, OTP, API-key setup, recovery, retry or another authentication method. Only nonsecret choices are accepted. Actual credentials must stay on the provider's verified page or approved local secret interface. The panel also offers user-confirmed nonsecret commands and locally opted-in interactive POSIX shell sessions via existing authorized tools. The secure center pauses nonsecret input during credential handoff; it does not collect credentials.",
    _meta:{...t._meta,"openai/toolInvocation/invoking":"Ouverture du guide de connexion…","openai/toolInvocation/invoked":"Guide de connexion disponible",ui:{resourceUri:HANDOFF_URI},"openai/outputTemplate":HANDOFF_URI}
  }:t);
}
export function handoffResourceInfo(){
  return {uri:HANDOFF_URI,name:"Mada Commander — Interaction sécurisée",description:"Nonsecret authentication guidance, official/local handoff and user-confirmed terminal sessions; no credential collection.",mimeType:HANDOFF_MIME};
}
function browserMain(standalone,destinations,resolve,installPortal,commands,parse,parseDirectory,installTerminal,parseLine,installBrowser){
  "use strict";
  const el=id=>document.getElementById(id);
  const service=el("service"),method=el("method"),message=el("message"),target=el("target"),open=el("open"),retry=el("retry"),done=el("done"),cancel=el("cancel"),reset=el("reset");
  let parentOrigin=null,closed=false,host=null,next=1,revision=0;
  const guide=el("guide"), verify=el("verify"), session=el("session");
  const devices=el("devices");
  const localPage=standalone && window.parent===window &&
    window.location.origin===new URL(destinations.mada.portal).origin &&
    window.location.protocol==="https:";
  const pending=new Map();
  function tell(s){message.textContent=s;}
  function rpc(name,params){
    return new Promise((ok,fail)=>{
      const id=next++;
      // Tool admission can include host confirmation and a slow connection.
      // A timeout never proves that an operation was not admitted.
      const deadline=name==="tools/call"?120000:name==="ui/initialize"?15000:30000;
      const timer=setTimeout(()=>{pending.delete(id);fail(new Error("timeout"));},deadline);
      pending.set(id,{ok,fail,timer});
      window.parent.postMessage({jsonrpc:"2.0",id,method:name,params},parentOrigin||"*");
    });
  }
  window.addEventListener("message",e=>{
    if(standalone||e.source!==window.parent||!e.data||e.data.jsonrpc!=="2.0"||e.data.method)return;
    if(!Object.prototype.hasOwnProperty.call(e.data,"result")&&!Object.prototype.hasOwnProperty.call(e.data,"error"))return;
    const p=pending.get(e.data.id);
    if(!p)return;
    if(parentOrigin&&e.origin!==parentOrigin)return;
    if(!parentOrigin&&e.origin&&e.origin!=="null"&&e.origin.startsWith("https://"))parentOrigin=e.origin;
    pending.delete(e.data.id);clearTimeout(p.timer);
    if(e.data.error)p.fail(new Error("host denied"));else p.ok(e.data.result);
  });
  const instructions={
    login:"Saisissez votre identifiant et mot de passe uniquement sur la page officielle du service.",
    google:"Choisissez Continuer avec Google sur la page officielle du service. Vérifiez le domaine avant le consentement.",
    otp:"Revenez à l’onglet du défi déjà ouvert. Saisissez le code ou confirmez la notification vous-même. Ne redémarrez pas le défi automatiquement.",
    key:"Créez ou configurez la clé dans le service officiel, puis utilisez son interface de secrets ou le coffre local approuvé. Ne copiez aucune clé dans ce panneau ni dans le chat.",
    recovery:"Utilisez la récupération de compte sur le site officiel. Ne transmettez jamais de code de récupération au chat.",
    alternative:"Dans le défi officiel existant, choisissez une autre méthode (passkey, authenticator, notification ou récupération).",
    local:"Ouvrez vous-même l’interface locale approuvée ou le coffre de secrets de votre appareil. Saisissez la valeur uniquement dans cette interface, jamais dans le shell MCP ni dans ce panneau. Revenez après vérification. Aucun secret n’est transmis par Mada Commander."
  };
  function render(){
    if(closed)return;
    revision++;
    if(session)session.textContent="";
    if(verify){
      verify.hidden=!localPage || service.value!=="mada" || !["login","google"].includes(method.value);
      verify.disabled=verify.hidden;
      if(devices)devices.hidden=devices.disabled=verify.hidden;
    }
    const valid=Object.prototype.hasOwnProperty.call(instructions,method.value);
    const url=resolve(service.value,method.value,destinations);
    tell(valid?instructions[method.value]:"Choisissez une méthode valide.");
    target.textContent=url||(method.value==="local"?"Sur votre appareil uniquement."
      :method.value==="key"?"Utilisez la rubrique des clés du fournisseur. Aucun lien direct disponible."
      :"Revenez dans l’onglet officiel déjà ouvert.");
    if(guide)guide.textContent=method.value==="otp"?"Validation dans le défi en cours"
      :method.value==="key"||method.value==="local"?"Gestion des secrets":"Accès au compte";
    open.disabled=!url;retry.disabled=!url;
  }
  async function visit(){
    if(closed)return;
    const url=resolve(service.value,method.value,destinations);
    if(!url)return;
    const turn=revision;
    try{
      if(standalone){
        const link=document.createElement("a");
        link.href=url;link.target="_blank";link.rel="noopener noreferrer";link.click();
      }
      else if(host && host.openLinks){const r=await rpc("ui/open-link",{url});if(r && r.isError)throw Error("denied");}
      else if(window.openai && window.openai.openExternal){await window.openai.openExternal({href:url,redirectUrl:false});}
      else{tell("Ouverture indisponible. Ouvrez manuellement l’adresse officielle affichée.");return;}
      if(!closed&&turn===revision)tell("Ouverture demandée. Terminez l’étape sur le site officiel, puis revenez ici. La connexion n’est pas encore vérifiée.");
    }catch(err){if(!closed&&turn===revision)tell("Ouverture refusée ou indisponible. Vérifiez l’adresse officielle et ouvrez-la vous-même si souhaité.");}
  }
  const checkBridge=el("checkBridge");
  if(!standalone&&checkBridge)checkBridge.addEventListener("click",async()=>{
    if(closed||checkBridge.disabled)return;
    const turn=revision;
    checkBridge.disabled=true;
    tell("Vérification du connecteur…");
    try{
      const r=host!==null?await rpc("tools/call",{name:"mada_agent_status",arguments:{}}):await window.openai.callTool("mada_agent_status",{});
      const agents=r && r.structuredContent && r.structuredContent.agents;
      if(r && r.isError||!Array.isArray(agents)||agents.some(a=>!a||typeof a.connected!=="boolean"))throw Error();
      if(turn===revision)tell("Session MCP active · "+agents.filter(a=>a.connected).length+" agent(s) en ligne. Les sessions des autres services restent à vérifier.");
    }catch(err){
      if(turn===revision)tell("Session MCP non vérifiée. Vérifiez la connexion de l’application dans ChatGPT.");
    }finally{checkBridge.disabled=false;}
  });
  function readOptions(){
    const opts={credentials:"same-origin",mode:"same-origin",cache:"no-store",redirect:"error"};
    if(typeof AbortSignal!=="undefined" && typeof AbortSignal.timeout==="function")opts.signal=AbortSignal.timeout(10000);
    return opts;
  }
  if(devices)devices.addEventListener("click",async()=>{
    if(!localPage||closed||devices.hidden||devices.disabled)return;
    const turn=revision;
    devices.disabled=verify.disabled=true;
    session.textContent="Lecture des autorisations et appareils…";
    try{
      const results=await Promise.all(["/api/oauth/connections","/api/agent/list"].map(path=>fetch(path,readOptions())));
      if(results.some(r=>r.status===401)){
        if(turn===revision)session.textContent="Connectez-vous à Mada Commander pour consulter vos appareils.";
        return;
      }
      if(results.some(r=>!r.ok))throw Error();
      const [{connections},{agents}]=await Promise.all(results.map(r=>r.json()));
      if(!Array.isArray(connections)||!Array.isArray(agents)||connections.some(c=>!c||c.persistent!==true)||agents.some(a=>!a||typeof a.connected!=="boolean"))throw Error();
      if(turn===revision)session.textContent="Autorisations OAuth persistantes affichées : "+connections.length+
        ". Appareils associés affichés : "+agents.length+". En ligne : "+agents.filter(a=>a.connected).length+
        ". Une autorisation ne confirme pas une session MCP active dans ChatGPT.";
    }catch(err){
      if(turn===revision)session.textContent="Lecture indisponible. Vérifiez votre connexion et réessayez.";
    }finally{if(turn===revision)devices.disabled=verify.disabled=false;}
  });
  if(verify)verify.addEventListener("click",async()=>{
    if(!localPage||closed||verify.hidden||verify.disabled)return;
    const turn=revision;
    verify.disabled=true;
    if(devices)devices.disabled=true;
    session.textContent="Vérification de la session…";
    try{
      const response=await fetch("/api/auth/session",readOptions());
      if(!response.ok)throw Error();
      const {authenticated}=await response.json();
      if(typeof authenticated!=="boolean")throw Error();
      if(turn===revision)session.textContent=authenticated
        ?"Session Mada active dans ce navigateur. Revenez au chat pour vérifier l’action initiale."
        :"Aucune session Mada active dans ce navigateur.";
    }catch(err){
      if(turn===revision)session.textContent="Vérification indisponible. Réessayez plus tard.";
    }finally{if(turn===revision){verify.disabled=false;if(devices)devices.disabled=false;}}
  });
  service.addEventListener("change",render);method.addEventListener("change",render);
  open.addEventListener("click",visit);retry.addEventListener("click",visit);
  reset.addEventListener("click",()=>{closed=false;service.value="current";method.value="login";service.disabled=method.disabled=done.disabled=false;render();});
  cancel.addEventListener("click",()=>{
    closed=true;revision++;
    if(devices)devices.hidden=devices.disabled=true;
    if(verify){verify.disabled=true;verify.hidden=true;}
    if(session)session.textContent="";
    if(guide)guide.textContent="Étape annulée";
    service.disabled=method.disabled=open.disabled=retry.disabled=done.disabled=true;target.textContent="";tell("Étape annulée. Aucun identifiant ni changement de compte envoyé.");});
  done.addEventListener("click",async()=>{
    if(closed)return;
    if(standalone){
      tell("Revenez dans le chat et demandez une vérification. Ne transmettez ni code ni clé. Aucune action ne sera relancée ici.");
      return;
    }
    const turn=revision;
    // This is explicitly the user's assertion, never server-side proof of auth.
    const prompt="J’ai terminé manuellement l’étape d’authentification. Vérifie l’état avec une méthode autorisée, sans lire ni demander de secret, et ne reprends que l’action initialement approuvée.";
    try{
      if(host && (host.message||!(window.openai && window.openai.sendFollowUpMessage))){const r=await rpc("ui/message",{role:"user",content:[{type:"text",text:prompt}]});if(r && r.isError)throw Error("denied");}
      else if((window.openai && window.openai.sendFollowUpMessage)){await window.openai.sendFollowUpMessage({prompt});}
      else{tell("Revenez dans le chat et indiquez seulement que l’étape manuelle est terminée. Ne transmettez aucun secret.");return;}
      if(!closed&&turn===revision)tell("Demande de vérification envoyée. Authentification non encore vérifiée.");
    }catch(err){if(!closed&&turn===revision)tell("Vérification non envoyée. Indiquez dans le chat que l’étape est terminée, sans secret.");}
  });
  if(standalone)service.value="mada";
  render();
  if(standalone)return;
  if(window.parent!==window)rpc("ui/initialize",{protocolVersion:"2026-01-26",appInfo:{name:"Mada Commander secure interaction",version:"4.3.0"},appCapabilities:{availableDisplayModes:["inline"]}}).then(r=>{
    if(!r||r.protocolVersion!=="2026-01-26")return;
    host=r.hostCapabilities||{};
    window.parent.postMessage({jsonrpc:"2.0",method:"ui/notifications/initialized",params:{}},parentOrigin||"*");
    const resize=()=>window.parent.postMessage({jsonrpc:"2.0",method:"ui/notifications/size-changed",params:{height:document.documentElement.scrollHeight}},parentOrigin||"*");
    resize();if(typeof ResizeObserver==="function")new ResizeObserver(resize).observe(document.body);
  }).catch(()=>{});
  try {
  installBrowser(el,async(name,args)=>{
    const r=host!==null?await rpc("tools/call",{name,arguments:args}):await window.openai.callTool(name,args);
    if(!r || !r.structuredContent||r.isError)throw Error("Browser request failed");
    return r.structuredContent;
  });
  } catch (err) { tell("Navigateur indisponible. Le guide reste accessible."); }
  try {
  installPortal(el,rpc,()=>host,commands,parse,parseDirectory,installTerminal,parseLine,()=>{closed=false;service.value="current";method.value="local";service.disabled=method.disabled=done.disabled=false;render();if(typeof method.focus==="function")method.focus();});
  } catch (err) { tell("Terminal indisponible. Le guide reste accessible."); }
}
// A credential-free Vercel preview may inherit a different branch's default.
// Use only the deployment environment, never an incoming Host header.
// Leave the configured OAuth issuer and authenticated deployments untouched.
export function panelOrigin(base,env=process.env){
 if(env.VERCEL_ENV!=="preview"||env.MADA_COMMANDER_DATABASE_URL||env.GOOGLE_OAUTH_CLIENT_ID||env.GOOGLE_OAUTH_CLIENT_SECRET)return base;
 const host=env.VERCEL_BRANCH_URL;
 return typeof host==="string"&&/^[a-z0-9][a-z0-9-]{0,61}[a-z0-9]\.vercel\.app$/.test(host)?"https://"+host:base;
}
export function handoffHtml(){return renderPanel(false,DESTINATIONS);}
export function connectionPage(origin){return renderPanel(true,forOrigin(origin));}
function forOrigin(origin){
  const url=new URL(origin);
  if(url.origin!==origin || !["http:","https:"].includes(url.protocol))throw Error("Invalid origin");
  return {...DESTINATIONS,mada:{portal:origin+"/#connect"}};
}
function renderPanel(standalone,destinations){
  const extra=standalone?"":","+installCommandPortal.toString()+","+JSON.stringify(PORTAL_COMMANDS)+","+parsePortalCommand.toString()+","+parsePortalDirectory.toString()+","+installTerminalPortal.toString()+","+parseTerminalLine.toString()+","+installBrowserPanel.toString();
  const script="("+browserMain.toString()+")("+standalone+","+JSON.stringify(destinations)+","+resolveDestination.toString()+extra+");";
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Mada Commander · ${standalone?"Connexion":"Interaction sécurisée"}</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f3f6fa;color:#152c44;font:15px/1.5 system-ui,sans-serif}
main{max-width:660px;margin:0 auto;background:white;padding:clamp(16px,4vw,30px);border:1px solid #d9e3ed;border-radius:18px}
.brand{display:flex;align-items:center;gap:10px;font-size:12px;font-weight:750;letter-spacing:1.6px;color:#066a63}
.brand svg{padding:6px;background:#086e66;color:white;border-radius:9px}
h2{margin:18px 0 6px;font-size:clamp(21px,4vw,26px);letter-spacing:-.6px;line-height:1.25}
p{margin:7px 0}small{font-size:13px;color:#495f72}label{display:block;font-weight:600;margin:15px 0 5px}
select,button{max-width:100%;font:inherit;border:1px solid #b7c8d7;border-radius:10px;padding:10px 12px;background:white;color:inherit}
select{width:100%;text-overflow:ellipsis}.notice{background:#edf7f6;border-left:3px solid #07877c;padding:13px 16px;margin:18px 0;border-radius:4px 12px 12px 4px}
.actions{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}button{cursor:pointer;font-weight:550;font-size:14px}
button.primary{background:#086e66;color:#fff;border-color:#086e66}button:disabled{opacity:.5;cursor:default}
button:focus-visible,select:focus-visible{outline:3px solid #4087d9;outline-offset:2px}
#target{overflow-wrap:anywhere;font-size:13px;color:#135c5b}#session{font-weight:600}
details{margin-top:18px;border-top:1px solid #c1d0dc;padding-top:15px}summary{cursor:pointer;font-weight:600}
@media(prefers-color-scheme:dark){body{color:#edf4fc;background:#0f1923}main,select,button{background:#172738;border-color:#436077}.notice{background:#153a3b}small{color:#bfcede}#target,.brand{color:#8de2d8}}
</style></head><body><main>
<div class="brand"><svg width="32" height="32" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2 3 6v6q1 7 9 10 8-3 9-10V6Z"/><path d="m8 12 3 3 5-6"/></svg>MADA COMMANDER</div>
<h2>Connexion sécurisée</h2><small>Choisissez le service et l’étape. Saisissez vos codes et mots de passe uniquement chez le fournisseur.</small>
<label for="service">Service</label><select id="service"><option value="current">Service courant / autre</option><option value="mada">Mada Commander</option><option value="google">Google</option><option value="vercel">Vercel</option><option value="github">GitHub</option><option value="openai">OpenAI</option><option value="cloudflare">Cloudflare</option><option value="backblaze">Backblaze</option></select><label for="method">Étape nécessaire</label><select id="method"><option value="login">Connexion — identifiant et mot de passe</option><option value="google">Continuer avec Google</option><option value="otp">OTP / MFA / notification</option><option value="key">API key — configuration externe</option><option value="recovery">Récupération / réinitialisation</option><option value="alternative">Autre méthode / passkey</option><option value="local">Coffre local / saisie secrète sur appareil</option></select><section class="notice"><strong id="guide"></strong><p id="message" role="status" aria-live="polite"></p><p id="target"></p></section><div class="actions"><button type="button" id="open" class="primary" disabled>Ouvrir le site officiel</button><button type="button" id="retry" disabled>Réessayer</button><button type="button" id="done">J’ai terminé · demander la reprise</button><button type="button" id="reset">Réinitialiser</button><button type="button" id="cancel">Annuler</button></div><p><small>Vérifiez le domaine et gardez les secrets dans le service officiel. Le bouton « J’ai terminé » ne prouve pas que la connexion a réussi.</small></p>
${standalone?'<button type="button" id="verify" hidden>Vérifier ma session Mada</button> <button type="button" id="devices" hidden>Vérifier les autorisations et appareils</button><p id="session" role="status"></p>':'<button type="button" id="checkBridge">Vérifier la session MCP</button>'+browserPanel+'<details><summary>Commandes et terminal · sans secrets</summary>'+commandPortalHtml()+terminalPortalHtml()+'</details>'}
</main><script>${script}</script></body></html>`;
}
export function handoffResource(origin=new URL(MADA).origin,uri=HANDOFF_URI){
  if(uri!==HANDOFF_URI && uri!==PREVIOUS_HANDOFF_URI && uri!==V41_URI && uri!==V42_URI)throw new TypeError("Unknown panel URI");
  const destinations=forOrigin(origin);
  return {contents:[{uri,mimeType:HANDOFF_MIME,text:renderPanel(false,destinations),_meta:{
    ui:{domain:origin,prefersBorder:true,csp:{connectDomains:[],resourceDomains:[],frameDomains:[]}},
    "openai/widgetCSP":{connect_domains:[],resource_domains:[],frame_domains:[],redirect_domains:[...new Set(Object.values(destinations).flatMap(row=>Object.values(row).map(v=>new URL(v).origin)))]},
    "openai/widgetDescription":"Choose a nonsecret authentication method or explicitly confirm a nonsecret command in a locally opted-in terminal session. No secrets are accepted; execution status comes from the existing authorized job tools."
  }}]};
}
