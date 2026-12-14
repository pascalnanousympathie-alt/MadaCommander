// Static MCP Apps resource with strictly validated non-secret support context.
import { escapeHtml } from "./security.mjs";

export const ACTION_CENTER_URI = "ui://mada-commander/secure-action-center-v1.html";
export const ACTION_CENTER_MIME = "text/html;profile=mcp-app";
const PROVIDERS = Object.freeze({
  "mada": {
    "name": "Mada Commander",
    "routes": {}
  },
  "google": {
    "name": "Google",
    "routes": {
      "login": "https://accounts.google.com/",
      "google": "https://accounts.google.com/",
      "reset": "https://accounts.google.com/signin/recovery",
      "mfa": "https://myaccount.google.com/security",
      "permission": "https://myaccount.google.com/security"
    }
  },
  "github": {
    "name": "GitHub",
    "routes": {
      "login": "https://github.com/login",
      "reset": "https://github.com/password_reset",
      "mfa": "https://github.com/settings/security",
      "permission": "https://github.com/settings/applications",
      "key": "https://github.com/settings/tokens"
    }
  },
  "microsoft": {
    "name": "Microsoft",
    "routes": {
      "login": "https://account.microsoft.com/",
      "reset": "https://account.live.com/password/reset",
      "mfa": "https://account.microsoft.com/security",
      "permission": "https://account.microsoft.com/security"
    }
  },
  "apple": {
    "name": "Apple",
    "routes": {
      "login": "https://account.apple.com/",
      "reset": "https://iforgot.apple.com/",
      "mfa": "https://account.apple.com/"
    }
  },
  "cloudflare": {
    "name": "Cloudflare",
    "routes": {
      "login": "https://dash.cloudflare.com/login",
      "key": "https://dash.cloudflare.com/profile/api-tokens"
    }
  },
  "vercel": {
    "name": "Vercel",
    "routes": {
      "login": "https://vercel.com/login",
      "key": "https://vercel.com/account/tokens"
    }
  }
});
const REASONS = Object.freeze(["agent","google","login","mfa","key","reset","permission","retry"]);
const JOB_UUID = "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$";

// These server-only additions must not change the installed worker's versioned
// offline catalogue. Old clients may continue to use the original input schemas.
const SUPPORT_CONTEXT = Object.freeze({
  reason: { type: "string", enum: REASONS },
  provider: { type: "string", enum: Object.keys(PROVIDERS) },
  jobId: { type: "string", pattern: JOB_UUID, description: "Existing Mada job UUID only; never a secret." }
});
export function validSupportContext(args) {
  return Boolean(args && typeof args === "object" && !Array.isArray(args) &&
    Object.entries(args).every(([key,value]) => {
      if (!Object.hasOwn(SUPPORT_CONTEXT,key) || typeof value !== "string") return false;
      return key === "jobId" ? value.length === 36 && new RegExp(JOB_UUID).test(value) : SUPPORT_CONTEXT[key].enum.includes(value);
    }));
}
export function actionCenterTools(tools) {
  return tools.map(tool => {
    if (tool.name === "mada_job_status") return {
      ...tool,
      inputSchema: { ...tool.inputSchema, properties: {
        ...tool.inputSchema.properties,
        metadataOnly: { type: "boolean", description: "Return owned job status without result or error text." }
      }}
    };
    if (tool.name !== "mada_support") return tool;
    return {
      ...tool,
      description: "Open the Secure Action Center for a blocked task. Optionally supply a supported reason, provider and existing job UUID. Never supply a password, OTP, key or recovery code.",
      inputSchema: { ...tool.inputSchema, properties: SUPPORT_CONTEXT, required: [], additionalProperties: false },
      _meta: {
        ...tool._meta,
        securitySchemes: tool.securitySchemes,
        ui: { resourceUri: ACTION_CENTER_URI },
        "openai/outputTemplate": ACTION_CENTER_URI
      }
    };
  });
}

export function actionCenterDescriptor() {
  return { uri: ACTION_CENTER_URI, name: "Mada Secure Action Center",
    description: "Non-secret assistance, official account links and read-only connection checks.",
    mimeType: ACTION_CENTER_MIME };
}

export function actionCenterResource(base,{handoffEnabled=false}={}) {
  const origin = new URL(base);
  if (origin.username || origin.password || origin.pathname !== "/" || origin.search || origin.hash ||
      !(origin.protocol === "https:" || (origin.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname)))) {
    throw new Error("Invalid action-center origin.");
  }
  const connect = escapeHtml(new URL("/#connect", origin).href);
  const devices = escapeHtml(new URL("/#devices", origin).href);
  const routes = { ...PROVIDERS, mada: { name:"Mada Commander", routes:{
    login:new URL("/#connect",origin).href, google:new URL("/#connect",origin).href,
    agent:new URL("/#devices",origin).href, permission:new URL("/#devices",origin).href,
    mfa:"https://myaccount.google.com/security", reset:"https://accounts.google.com/signin/recovery"
  }}};
  const redirectDomains = [...new Set([origin.origin,...Object.values(routes).flatMap(p=>Object.values(p.routes).map(value=>new URL(value).origin))])];
  const config = JSON.stringify({routes,reasons:REASONS,jobPattern:JOB_UUID,handoffEnabled:Boolean(handoffEnabled),origin:origin.origin}).replace(/</g,"\\u003c");
  const text = HTML_HEAD + '<a id="account" class="button primary" href="' + connect +
    '" target="_blank" rel="noopener noreferrer">Connexion officielle / Google</a>' +
    '<a id="devices" class="button" href="' + devices +
    '" target="_blank" rel="noopener noreferrer">Appareils et autorisations</a>' +
    '<script id="mada-config" type="application/json">'+config+'</script>' + HTML_TAIL;
  return {
    uri: ACTION_CENTER_URI,
    mimeType: ACTION_CENTER_MIME,
    text,
    _meta: {
      ui: { prefersBorder: true, csp: { connectDomains: [], resourceDomains: [], frameDomains: [] } },
      "openai/widgetCSP": { connect_domains: [], resource_domains: [], redirect_domains: redirectDomains },
      "openai/widgetDescription": "A non-secret troubleshooting panel. No credential collection, permission changes or automatic job retry."
    }
  };
}

const HTML_HEAD = `<!doctype html><html lang="fr"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Mada Secure Action Center</title>
<style>
:root{color-scheme:light dark;font:15px system-ui,sans-serif}
body{margin:0;padding:14px;line-height:1.5;color:CanvasText;background:Canvas}
h1{font-size:18px;margin:0 0 6px}p{margin:6px 0 12px}
label{display:block;font-weight:600;margin:12px 0 5px}
select,button,.button{font:inherit;border:1px solid GrayText;border-radius:9px;padding:9px 12px;background:Canvas;color:CanvasText}
select{width:100%;box-sizing:border-box}.actions{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}
.button{text-decoration:none;display:inline-block}.primary{background:#e87516;color:#111;border-color:#e87516;font-weight:600}
button{cursor:pointer}button:disabled{opacity:.5;cursor:default}
#status{white-space:pre-wrap;overflow-wrap:anywhere}.muted{opacity:.8;font-size:13px}
</style>
<main><h1>Mada Secure Action Center</h1>
<p>Choisissez le blocage. Ne saisissez jamais de mot de passe, code OTP, clé API ou code de jumelage dans le chat.</p>
<label for="reason">Type de blocage</label>
<select id="reason"><option value="agent">Agent hors ligne / connexion</option>
<option value="google">Connexion Google / compte</option>
<option value="login">Connexion / e-mail et mot de passe</option>
<option value="mfa">OTP / 2FA / passkey</option>
<option value="key">Clé API / secret</option>
<option value="reset">Mot de passe oublié / récupération</option>
<option value="permission">Autorisation / consentement</option>
<option value="retry">Erreur / réessayer</option></select>
<label for="provider">Service concerné</label>
<select id="provider"><option value="mada">Mada Commander</option><option value="google">Google</option><option value="github">GitHub</option><option value="microsoft">Microsoft</option><option value="apple">Apple</option><option value="cloudflare">Cloudflare</option><option value="vercel">Vercel</option></select>
<p id="guide" aria-live="polite">Vérifiez la connexion de votre propre agent.</p>
<p id="destination" class="muted"></p>
<div class="actions">`;

const HTML_TAIL = `</div><div class="actions">
<button id="refresh" type="button" disabled>Vérifier / réessayer le statut</button>
<button id="job-check" type="button" disabled>Vérifier le travail lié</button>
<p id="job-info" role="status">Aucun travail lié.</p>
<section id="handoff" hidden><h2>Vérification Google du compte Mada</h2><p class="muted">La vérification est liée à ce compte et à ce client MCP. Aucun secret n’est saisi ici.</p><button id="handoff-begin" type="button" disabled>Préparer la connexion</button> <button id="handoff-open" type="button" disabled>Ouvrir Google</button> <button id="handoff-check" type="button" disabled>Vérifier le retour</button> <button id="handoff-cancel" type="button" disabled>Annuler la demande</button><p id="handoff-status" role="status"></p></section>
<label><input id="acknowledged" type="checkbox"> J’ai terminé l’étape demandée (déclaration, pas une preuve de connexion).</label>
<button id="resume" type="button" disabled>Demander la reprise dans le chat</button>
<button id="clear" type="button">Annuler / réinitialiser</button></div>
<p id="status" role="status" aria-live="polite">Connexion à l'interface hôte…</p>
<p class="muted">Une connexion au tableau de bord ne reconnecte pas automatiquement le plugin MCP. Les autres services gardent leur propre authentification. Aucun ordre précédent n'est rejoué par ce panneau.</p>
</main><script>
"use strict";
const byId=id=>document.getElementById(id);
const config=JSON.parse(byId("mada-config").textContent);
const jobPattern=new RegExp(config.jobPattern);
const reason=byId("reason"),provider=byId("provider"),ack=byId("acknowledged");
let linkedJob="",verifiedJob="",contextSet=false,revision=0;
let handoffId="",handoffUrl="",handoffState="",handoffBusy=false,handoffJobId=null,handoffExpiresAt=0;
const own=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
function selectedRoute(){
 const p=own(config.routes,provider.value)?config.routes[provider.value]:null;
 if(!p)return null;
 const route=p.routes[reason.value]||(reason.value==="google"?p.routes.login:null);
 return typeof route==="string"?route:null;
}
function needsHandoff(){return config.handoffEnabled&&provider.value==="mada"&&["login","google"].includes(reason.value)}
function handoffVerifiedForContext(){return handoffState==="verified"&&handoffJobId===(linkedJob||null)&&Date.now()<handoffExpiresAt}
function updateButtons(){
 byId("job-check").disabled=!ready||!linkedJob;
 byId("handoff").hidden=!needsHandoff()&&!handoffId;
 byId("handoff-begin").disabled=!ready||!needsHandoff()||handoffBusy||["pending","verified"].includes(handoffState);
 byId("handoff-open").disabled=!ready||handoffBusy||handoffState!=="pending"||!handoffUrl;
 byId("handoff-check").disabled=!ready||handoffBusy||!handoffId;
 byId("handoff-cancel").disabled=!ready||handoffBusy||!handoffId||!["pending","verified"].includes(handoffState);
 byId("resume").disabled=!ready||!ack.checked||(needsHandoff()&&!handoffVerifiedForContext())||(mode==="compat"&&typeof window.openai?.sendFollowUpMessage!=="function");
}
function updateGuide(){
 byId("guide").textContent=guides[reason.value]||guides.agent;
 const url=selectedRoute(),link=byId("account");
 link.hidden=!url;
 if(url){link.href=url;link.textContent="Ouvrir "+config.routes[provider.value].name;byId("destination").textContent="Destination officielle : "+new URL(url).hostname;}
 else {link.removeAttribute("href");byId("destination").textContent="Aucune route spécifique. Utilisez l’interface officielle du service ou son gestionnaire de secrets."}
 updateButtons();
}
function applyContext(value){
 if(contextSet||!value||typeof value!=="object"||Array.isArray(value))return;
 contextSet=true;
 if(config.reasons.includes(value.reason))reason.value=value.reason;
 if(typeof value.provider==="string"&&own(config.routes,value.provider))provider.value=value.provider;
 if(typeof value.jobId==="string"&&value.jobId.length===36&&jobPattern.test(value.jobId)){
  linkedJob=value.jobId.toLowerCase();
  byId("job-info").textContent="Travail lié : "+linkedJob+" (non vérifié)";
 }
 updateGuide();
}
function resetChoice(){
 revision++;linkedJob="";verifiedJob="";contextSet=true;
 reason.value="agent";provider.value="mada";ack.checked=false;
 if(handoffId)byId("handoff-status").textContent="Demande conservée jusqu’à expiration. Utilisez Annuler la demande pour l’annuler côté serveur.";
 byId("job-info").textContent="Aucun travail lié.";
 updateGuide();status("Choix annulé. Aucun travail modifié.");
}
const guides=Object.freeze({
 agent:"Vérifiez la connexion de votre propre agent. Gérez les appareils uniquement sur le site officiel.",
 google:"Ouvrez la connexion officielle Google ou le compte Mada. Une connexion au tableau de bord ne reconnecte pas automatiquement le plugin MCP.",
 login:"Entrez les informations uniquement sur la page du fournisseur. Ce panneau ne lit ni le mot de passe ni les codes.",
 mfa:"Saisissez le code ou utilisez la passkey uniquement sur la page officielle du service concerné. Ne transmettez rien au modèle.",
 key:"Utilisez le coffre local ou le gestionnaire de secrets officiel du service. Ce panneau ne collecte ni ne stocke les clés.",
 reset:"Utilisez la récupération officielle du fournisseur de compte. Aucun formulaire de récupération générique n'est proposé.",
 permission:"Relisez la cible, les permissions et les effets. Confirmez uniquement dans le dialogue officiel correspondant.",
 retry:"Vérifiez d'abord le statut. Demandez ensuite une reprise si nécessaire : aucun travail précédent ne sera rejoué automatiquement."
});
const status=message=>{byId("status").textContent=message};
for(const field of [reason,provider])field.addEventListener("change",()=>{revision++;ack.checked=false;verifiedJob="";if(linkedJob)byId("job-info").textContent="Travail lié : "+linkedJob+" (à revérifier)";updateGuide();});
ack.addEventListener("change",updateButtons);
byId("clear").addEventListener("click",resetChoice);
const pending=new Map();
let nextId=0,mode="",ready=false;
function post(message){window.parent.postMessage({jsonrpc:"2.0",...message},"*")}
function rpc(method,params){
 return new Promise((resolve,reject)=>{
  const id="mada-action-"+String(++nextId);
  const timer=setTimeout(()=>{pending.delete(id);reject(new Error("HOST_TIMEOUT"));},8000);
  pending.set(id,{resolve,reject,timer});
  try{post({id,method,params})}catch{clearTimeout(timer);pending.delete(id);reject(new Error("HOST_UNAVAILABLE"))}
 });
}
window.addEventListener("message",event=>{
 if(event.source!==window.parent||!event.data||event.data.jsonrpc!=="2.0")return;
 const data=event.data;
 if(data.method==="ui/resource-teardown"&&data.id!==undefined){
  ready=false;revision++;byId("refresh").disabled=true;updateButtons();
  for(const [id,p] of pending){clearTimeout(p.timer);p.reject(new Error("CLOSED"));pending.delete(id)}
  post({id:data.id,result:{}});return;
 }
 if(data.method==="ui/notifications/tool-input"){applyContext(data.params?.arguments);return;}
 if(data.method||!pending.has(data.id))return;
 const p=pending.get(data.id);pending.delete(data.id);clearTimeout(p.timer);
 if(data.error)p.reject(new Error("HOST_REJECTED"));else p.resolve(data.result);
});
function enable(){ready=true;byId("refresh").disabled=false;applyContext(window.openai?.toolInput);updateGuide();status("Prêt. Les actions restent sous votre contrôle.")}
async function init(){
 try{
  if(window.parent===window)throw new Error("NO_HOST");
  await rpc("ui/initialize",{appInfo:{name:"Mada Secure Action Center",version:"1.0.0"},appCapabilities:{availableDisplayModes:["inline"]},protocolVersion:"2026-01-26"});
  mode="standard";post({method:"ui/notifications/initialized",params:{}});enable();
 }catch{
  if(typeof window.openai?.callTool==="function"){
   mode="compat";enable();
  }else status("Interface interactive indisponible. Utilisez les liens officiels ou les outils texte.");
 }
}
for(const id of ["account","devices"]){
 const link=byId(id);
 link.addEventListener("click",async event=>{
  const expected=id==="account"?selectedRoute():link.href;
  if(!expected||link.hidden){event.preventDefault();return;}
  if(!ready)return;
  if(mode==="standard"){event.preventDefault();try{const r=await rpc("ui/open-link",{url:expected});if(r?.isError)throw new Error("LINK_DENIED")}catch{status("Lien non ouvert. Utilisez le site officiel dans votre navigateur.")}}
  else if(typeof window.openai?.openExternal==="function"){event.preventDefault();try{const r=await window.openai.openExternal({href:expected,redirectUrl:false});if(r?.isError)throw new Error("LINK_DENIED")}catch{status("Lien non ouvert. Utilisez le site officiel dans votre navigateur.")}}
 });
}
byId("refresh").addEventListener("click",async()=>{
 if(!ready)return;const button=byId("refresh");button.disabled=true;status("Vérification en cours…");
 try{
  const result=mode==="standard"?await rpc("tools/call",{name:"mada_agent_status",arguments:{}}):await window.openai.callTool("mada_agent_status",{});
  const agents=result?.structuredContent?.agents;
  if(result?.isError||!Array.isArray(agents))throw new Error("INVALID_STATUS");
  const total=agents.length,online=agents.filter(a=>a?.connected===true).length;
  status(total+" agent(s) associé(s), "+online+" en ligne. Aucun travail rejoué.");
 }catch{status("Statut non confirmé. Vérifiez la connexion MCP et réessayez.")}
 finally{button.disabled=!ready}
});
byId("job-check").addEventListener("click",async()=>{
 if(!ready||!linkedJob)return;
 const id=linkedJob,version=revision,button=byId("job-check");
 button.disabled=true;verifiedJob="";byId("job-info").textContent="Vérification du travail…";
 try{
  const args={jobId:id,metadataOnly:true};
  const result=mode==="standard"?await rpc("tools/call",{name:"mada_job_status",arguments:args}):await window.openai.callTool("mada_job_status",args);
  if(!ready||version!==revision||id!==linkedJob)return;
  const value=result?.structuredContent;
  if(result?.isError||value?.jobId!==id||value.result!==null||value.error!==""||!["queued","running","succeeded","failed","cancelled"].includes(value.status))throw new Error("INVALID_STATUS");
  verifiedJob=id;byId("job-info").textContent="Travail "+id+" : "+value.status+". Aucun résultat brut affiché.";
 }catch{if(ready&&version===revision)byId("job-info").textContent="Travail introuvable ou statut non confirmé."}
 finally{updateButtons()}
});
async function callHandoff(action){
 if(!ready||handoffBusy||!config.handoffEnabled)return;
 if(action==="begin"&&(!needsHandoff()||["pending","verified"].includes(handoffState)))return;
 if(action!=="begin"&&!handoffId)return;
 handoffBusy=true;ack.checked=false;updateButtons();
 try{
  const args=action==="begin"?{action,...(linkedJob?{jobId:linkedJob}:{})}:{action,requestId:handoffId};
  const r=mode==="standard"?await rpc("tools/call",{name:"mada_action_handoff",arguments:args}):await window.openai.callTool("mada_action_handoff",args);
  if(!ready)return;
  const data=r?.structuredContent;
  if(r?.isError||typeof data?.requestId!=="string"||data.requestId.length!==36||!jobPattern.test(data.requestId)||!["pending","verified","cancelled","expired"].includes(data.status))throw new Error("UNVERIFIED");
  if(action!=="begin"&&(data.requestId!==handoffId||data.jobId!==handoffJobId))throw new Error("WRONG_REQUEST");
  if(action==="begin"&&(data.status!=="pending"||data.jobId!==(args.jobId??null)))throw new Error("WRONG_CONTEXT");
  const expiry=Date.parse(data.expiresAt);
  if(!Number.isFinite(expiry))throw new Error("INVALID_EXPIRY");
  handoffId=data.requestId;handoffState=data.status;handoffJobId=data.jobId;handoffExpiresAt=expiry;handoffUrl="";
  if(data.status==="pending"){
   const expected=new URL("/oauth/google/start",config.origin);expected.searchParams.set("purpose","action");expected.searchParams.set("request_id",handoffId);
   if(data.url!==expected.href)throw new Error("WRONG_DESTINATION");
   handoffUrl=expected.href;
  }
  byId("handoff-status").textContent=data.status==="verified"?"Compte Mada vérifié par le serveur. Aucun travail exécuté.":"État de la demande : "+data.status+".";
 }catch{
  handoffState="";handoffUrl="";
  byId("handoff-status").textContent="État non confirmé. Vérifiez à nouveau ou créez une nouvelle demande.";
 }finally{handoffBusy=false;updateButtons()}
}
for(const [id,action] of [["handoff-begin","begin"],["handoff-check","status"],["handoff-cancel","cancel"]])byId(id).addEventListener("click",()=>callHandoff(action));
byId("handoff-open").addEventListener("click",async()=>{
 if(!ready||handoffBusy||handoffState!=="pending"||!handoffUrl)return;
 try{
  if(mode==="standard"){const r=await rpc("ui/open-link",{url:handoffUrl});if(r?.isError)throw new Error("LINK_DENIED")}
  else if(typeof window.openai?.openExternal==="function"){const r=await window.openai.openExternal({href:handoffUrl,redirectUrl:false});if(r?.isError)throw new Error("LINK_DENIED")}
  else throw new Error("LINK_UNAVAILABLE");
  byId("handoff-status").textContent="Terminez la connexion officielle, puis Vérifier le retour.";
 }catch{byId("handoff-status").textContent="Ouverture non confirmée. Utilisez le lien officiel fourni par l’assistant."}
});
byId("resume").addEventListener("click",async()=>{
 if(!ready||!ack.checked||(needsHandoff()&&!handoffVerifiedForContext()))return;const button=byId("resume");button.disabled=true;
 const service=own(config.routes,provider.value)?provider.value:"mada";
 const cause=config.reasons.includes(reason.value)?reason.value:"agent";
 const linked=verifiedJob===linkedJob&&verifiedJob?" Travail lié vérifié : "+verifiedJob+".":"";
 const evidence=needsHandoff()&&handoffVerifiedForContext()?" Vérification Mada confirmée par le serveur : "+handoffId+". Contrôle encore le statut côté serveur.":"";
 const prompt="L’utilisateur indique avoir terminé l’étape demandée pour "+service+" ("+cause+"). Vérifie le statut et les autorisations nécessaires avant toute reprise."+linked+evidence+" Ne considère pas cette déclaration comme une preuve d’authentification. Ne rejoue pas automatiquement une opération dont le résultat est incertain.";
 try{
  const sent=mode==="standard"?await rpc("ui/message",{role:"user",content:[{type:"text",text:prompt}]}):await window.openai.sendFollowUpMessage({prompt});
  if(sent?.isError)throw new Error("MESSAGE_DENIED");
  ack.checked=false;
  status("Demande de vérification transmise. Aucun travail rejoué par ce panneau.");
 }catch{status("Demande non confirmée. Revenez au chat pour demander la vérification.")}
 finally{updateButtons()}
});
updateGuide();
init();
</script></html>`;
