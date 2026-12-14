import {terminalPortalHtml,installTerminalPortal,parseTerminalLine} from "./terminal-portal.mjs";
import { PORTAL_COMMANDS, commandPortalHtml, installCommandPortal, parsePortalCommand, parsePortalDirectory } from "./command-portal.mjs";
// Public static UI; never receive or relay a credential.
// Command actions are explicit user interactions using existing authorized MCP tools.
export const HANDOFF_URI = "ui://mada-commander/secure-interaction-v4.html";
export const HANDOFF_MIME = "text/html;profile=mcp-app";
const MADA = "https://mada-commander-public-mcp.vercel.app/";
export const DESTINATIONS = Object.freeze({
  mada: Object.freeze({portal:MADA}),
  google: Object.freeze({portal:"https://accounts.google.com/",recovery:"https://accounts.google.com/signin/recovery"}),
  github: Object.freeze({portal:"https://github.com/login",recovery:"https://github.com/password_reset",key:"https://github.com/settings/tokens"}),
  openai: Object.freeze({portal:"https://platform.openai.com/",key:"https://platform.openai.com/api-keys"}),
  cloudflare: Object.freeze({portal:"https://dash.cloudflare.com/"}),
  backblaze: Object.freeze({portal:"https://secure.backblaze.com/"})
});
export function resolveDestination(service,method,table=DESTINATIONS){
  if(!Object.hasOwn(table,service)||!["login","google","otp","key","recovery","alternative","local"].includes(method))return null;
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
    _meta:{...t._meta,ui:{resourceUri:HANDOFF_URI},"openai/outputTemplate":HANDOFF_URI}
  }:t);
}
export function handoffResourceInfo(){
  return {uri:HANDOFF_URI,name:"Mada Commander — Interaction sécurisée",description:"Nonsecret authentication guidance, official/local handoff and user-confirmed terminal sessions; no credential collection.",mimeType:HANDOFF_MIME};
}
function browserMain(destinations,resolve,installPortal,commands,parse,parseDirectory,installTerminal,parseLine){
  "use strict";
  const el=id=>document.getElementById(id);
  const service=el("service"),method=el("method"),message=el("message"),target=el("target"),open=el("open"),retry=el("retry"),done=el("done"),cancel=el("cancel"),reset=el("reset");
  let closed=false,host=null,next=1;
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
      window.parent.postMessage({jsonrpc:"2.0",id,method:name,params},"*");
    });
  }
  window.addEventListener("message",e=>{
    if(e.source!==window.parent||!e.data||e.data.jsonrpc!=="2.0")return;
    const p=pending.get(e.data.id);
    if(!p)return;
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
    const valid=Object.hasOwn(instructions,method.value);
    const url=resolve(service.value,method.value,destinations);
    tell(valid?instructions[method.value]:"Choisissez une méthode valide.");
    target.textContent=url||"Ouvrez vous-même l’onglet officiel déjà utilisé.";
    open.disabled=!url;retry.disabled=!url;
  }
  async function visit(){
    if(closed)return;
    const url=resolve(service.value,method.value,destinations);
    if(!url)return;
    try{
      if(host?.openLinks){const r=await rpc("ui/open-link",{url});if(r?.isError)throw Error("denied");}
      else if(window.openai?.openExternal){await window.openai.openExternal({href:url,redirectUrl:false});}
      else{tell("Ouverture indisponible. Ouvrez manuellement l’adresse officielle affichée.");return;}
      if(!closed)tell("Ouverture demandée. Terminez l’étape sur le site officiel, puis revenez ici. La connexion n’est pas encore vérifiée.");
    }catch{if(!closed)tell("Ouverture refusée ou indisponible. Vérifiez l’adresse officielle et ouvrez-la vous-même si souhaité.");}
  }
  service.addEventListener("change",render);method.addEventListener("change",render);
  open.addEventListener("click",visit);retry.addEventListener("click",visit);
  reset.addEventListener("click",()=>{closed=false;service.value="current";method.value="login";service.disabled=method.disabled=done.disabled=false;render();});
  cancel.addEventListener("click",()=>{closed=true;service.disabled=method.disabled=open.disabled=retry.disabled=done.disabled=true;target.textContent="";tell("Étape annulée. Aucun identifiant ni changement de compte envoyé.");});
  done.addEventListener("click",async()=>{
    if(closed)return;
    // This is explicitly the user's assertion, never server-side proof of auth.
    const prompt="J’ai terminé manuellement l’étape d’authentification. Vérifie l’état avec une méthode autorisée, sans lire ni demander de secret, et ne reprends que l’action initialement approuvée.";
    try{
      if(host){const r=await rpc("ui/message",{role:"user",content:[{type:"text",text:prompt}]});if(r?.isError)throw Error("denied");}
      else if(window.openai?.sendFollowUpMessage){await window.openai.sendFollowUpMessage({prompt});}
      else{tell("Revenez dans le chat et indiquez seulement que l’étape manuelle est terminée. Ne transmettez aucun secret.");return;}
      if(!closed)tell("Demande de vérification envoyée. Authentification non encore vérifiée.");
    }catch{if(!closed)tell("Vérification non envoyée. Indiquez dans le chat que l’étape est terminée, sans secret.");}
  });
  render();
  installPortal(el,rpc,()=>host,commands,parse,parseDirectory,installTerminal,parseLine,()=>{closed=false;service.value="current";method.value="local";service.disabled=method.disabled=done.disabled=false;render();if(typeof method.focus==="function")method.focus();});
  if(window.parent!==window)rpc("ui/initialize",{protocolVersion:"2026-01-26",appInfo:{name:"Mada Commander secure interaction",version:"4.0.0"},appCapabilities:{availableDisplayModes:["inline"]}}).then(r=>{
    if(!r||r.protocolVersion!=="2026-01-26")return;
    host=r.hostCapabilities||{};
    window.parent.postMessage({jsonrpc:"2.0",method:"ui/notifications/initialized",params:{}},"*");
    const resize=()=>window.parent.postMessage({jsonrpc:"2.0",method:"ui/notifications/size-changed",params:{height:document.documentElement.scrollHeight}},"*");
    resize();if(typeof ResizeObserver==="function")new ResizeObserver(resize).observe(document.body);
  }).catch(()=>{});
}
export function handoffHtml(){
  const script="("+browserMain.toString()+")("+JSON.stringify(DESTINATIONS)+","+resolveDestination.toString()+","+installCommandPortal.toString()+","+JSON.stringify(PORTAL_COMMANDS)+","+parsePortalCommand.toString()+","+parsePortalDirectory.toString()+","+installTerminalPortal.toString()+","+parseTerminalLine.toString()+");";
  return '<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mada Commander · Interaction sécurisée</title><style>body{margin:0;font:15px/1.5 system-ui;color:#171717;background:#fff}main{padding:14px;border:1px solid #aaa;border-radius:14px}h2{margin:0 0 4px;font-size:18px}p{margin:8px 0}label{display:block;font-weight:600;margin:10px 0 4px}select,button{font:inherit;border:1px solid #777;border-radius:8px;padding:9px;background:#fff;color:#171717}select{width:100%}.actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}button{cursor:pointer}button.primary{background:#171717;color:white;border-color:#171717}button:disabled{opacity:.5;cursor:default}#target{overflow-wrap:anywhere;font-size:13px;color:#8a4200}small{color:#555}@media(prefers-color-scheme:dark){body{background:#171717;color:#fafafa}main{border-color:#666}select,button{background:#242424;color:#fafafa}button.primary{background:#e78a31;color:#151515}#target{color:#ffb26e}small{color:#ccc}}</style><body><main><h2>Mada Commander · Centre d’authentification sécurisé</h2><small>Choix uniquement. Aucun mot de passe, OTP, token ou clé n’est saisi ici.</small><label for="service">Service</label><select id="service"><option value="current">Service courant / autre</option><option value="mada">Mada Commander</option><option value="google">Google</option><option value="github">GitHub</option><option value="openai">OpenAI</option><option value="cloudflare">Cloudflare</option><option value="backblaze">Backblaze</option></select><label for="method">Étape nécessaire</label><select id="method"><option value="login">Connexion — identifiant et mot de passe</option><option value="google">Continuer avec Google</option><option value="otp">OTP / MFA / notification</option><option value="key">API key — configuration externe</option><option value="recovery">Récupération / réinitialisation</option><option value="alternative">Autre méthode / passkey</option><option value="local">Coffre local / saisie secrète sur appareil</option></select><p id="message" role="status" aria-live="polite"></p><p id="target"></p><div class="actions"><button type="button" id="open" class="primary" disabled>Ouvrir le site officiel</button><button type="button" id="retry" disabled>Réessayer</button><button type="button" id="done">J’ai terminé — vérifier</button><button type="button" id="reset">Réinitialiser les choix</button><button type="button" id="cancel">Annuler</button></div><p><small>Vérifiez le domaine et gardez les secrets dans le service officiel. Aucune connexion ni autorisation n’est effectuée par ce panneau.</small></p>'+commandPortalHtml()+terminalPortalHtml()+'</main><script>'+script+'</script></body></html>';
}
export function handoffResource(){
  return {contents:[{uri:HANDOFF_URI,mimeType:HANDOFF_MIME,text:handoffHtml(),_meta:{
    ui:{domain:new URL(MADA).origin,prefersBorder:true,csp:{connectDomains:[],resourceDomains:[],frameDomains:[]}},
    "openai/widgetCSP":{redirect_domains:[...new Set(Object.values(DESTINATIONS).flatMap(row=>Object.values(row).map(v=>new URL(v).origin)))]},
    "openai/widgetDescription":"Choose a nonsecret authentication method or explicitly confirm a nonsecret command in a locally opted-in terminal session. No secrets are accepted; execution status comes from the existing authorized job tools."
  }}]};
}
