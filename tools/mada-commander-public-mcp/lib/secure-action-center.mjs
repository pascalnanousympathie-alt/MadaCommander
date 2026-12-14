// Static MCP Apps resource. This module never receives credentials or job inputs.
import { escapeHtml } from "./security.mjs";

export const ACTION_CENTER_URI = "ui://mada-commander/secure-action-center-v1.html";
export const ACTION_CENTER_MIME = "text/html;profile=mcp-app";

export function actionCenterTools(tools) {
  return tools.map(tool => tool.name === "mada_support" ? {
    ...tool,
    _meta: {
      ...tool._meta,
      securitySchemes: tool.securitySchemes,
      ui: { resourceUri: ACTION_CENTER_URI },
      "openai/outputTemplate": ACTION_CENTER_URI
    }
  } : tool);
}

export function actionCenterDescriptor() {
  return { uri: ACTION_CENTER_URI, name: "Mada Secure Action Center",
    description: "Non-secret assistance, official account links and read-only connection checks.",
    mimeType: ACTION_CENTER_MIME };
}

export function actionCenterResource(base) {
  const origin = new URL(base);
  if (origin.username || origin.password || origin.pathname !== "/" || origin.search || origin.hash ||
      !(origin.protocol === "https:" || (origin.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname)))) {
    throw new Error("Invalid action-center origin.");
  }
  const connect = escapeHtml(new URL("/#connect", origin).href);
  const devices = escapeHtml(new URL("/#devices", origin).href);
  const text = HTML_HEAD + '<a id="account" class="button primary" href="' + connect +
    '" target="_blank" rel="noopener noreferrer">Connexion officielle / Google</a>' +
    '<a id="devices" class="button" href="' + devices +
    '" target="_blank" rel="noopener noreferrer">Appareils et autorisations</a>' + HTML_TAIL;
  return {
    uri: ACTION_CENTER_URI,
    mimeType: ACTION_CENTER_MIME,
    text,
    _meta: {
      ui: { prefersBorder: true, csp: { connectDomains: [], resourceDomains: [], frameDomains: [] } },
      "openai/widgetCSP": { connect_domains: [], resource_domains: [], redirect_domains: [origin.origin] },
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
<option value="mfa">OTP / 2FA / passkey</option>
<option value="key">Clé API / secret</option>
<option value="reset">Mot de passe oublié / récupération</option>
<option value="permission">Autorisation / consentement</option>
<option value="retry">Erreur / réessayer</option></select>
<p id="guide" aria-live="polite">Vérifiez la connexion de votre propre agent.</p>
<div class="actions">`;

const HTML_TAIL = `</div><div class="actions">
<button id="refresh" type="button" disabled>Vérifier / réessayer le statut</button>
<button id="resume" type="button" disabled>Demander la reprise dans le chat</button>
<button id="clear" type="button">Effacer le choix</button></div>
<p id="status" role="status" aria-live="polite">Connexion à l'interface hôte…</p>
<p class="muted">Une connexion au tableau de bord ne reconnecte pas automatiquement le plugin MCP. Les autres services gardent leur propre authentification. Aucun ordre précédent n'est rejoué par ce panneau.</p>
</main><script>
"use strict";
const byId=id=>document.getElementById(id);
const guides=Object.freeze({
 agent:"Vérifiez la connexion de votre propre agent. Gérez les appareils uniquement sur le site officiel.",
 google:"Ouvrez le site officiel pour Google. Si le plugin MCP est déconnecté, utilisez aussi la connexion OAuth proposée par votre assistant.",
 mfa:"Saisissez le code ou utilisez la passkey uniquement sur la page officielle du service concerné. Ne transmettez rien au modèle.",
 key:"Utilisez le coffre local ou le gestionnaire de secrets officiel du service. Ce panneau ne collecte ni ne stocke les clés.",
 reset:"Utilisez la récupération officielle du fournisseur de compte. Aucun formulaire de récupération générique n'est proposé.",
 permission:"Relisez la cible, les permissions et les effets. Confirmez uniquement dans le dialogue officiel correspondant.",
 retry:"Vérifiez d'abord le statut. Demandez ensuite une reprise si nécessaire : aucun travail précédent ne sera rejoué automatiquement."
});
const status=message=>{byId("status").textContent=message};
const reason=byId("reason");
function updateGuide(){byId("guide").textContent=guides[reason.value]||guides.agent}
reason.addEventListener("change",updateGuide);
byId("clear").addEventListener("click",()=>{reason.value="agent";updateGuide();status("Choix effacé. Aucun travail modifié.");});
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
  ready=false;byId("refresh").disabled=true;byId("resume").disabled=true;
  for(const [id,p] of pending){clearTimeout(p.timer);p.reject(new Error("CLOSED"));pending.delete(id)}
  post({id:data.id,result:{}});return;
 }
 if(data.method||!pending.has(data.id))return;
 const p=pending.get(data.id);pending.delete(data.id);clearTimeout(p.timer);
 if(data.error)p.reject(new Error("HOST_REJECTED"));else p.resolve(data.result);
});
function enable(){ready=true;byId("refresh").disabled=false;byId("resume").disabled=false;status("Prêt. Les actions restent sous votre contrôle.")}
async function init(){
 try{
  if(window.parent===window)throw new Error("NO_HOST");
  await rpc("ui/initialize",{appInfo:{name:"Mada Secure Action Center",version:"1.0.0"},appCapabilities:{availableDisplayModes:["inline"]},protocolVersion:"2026-01-26"});
  mode="standard";post({method:"ui/notifications/initialized",params:{}});enable();
 }catch{
  if(typeof window.openai?.callTool==="function"){
   mode="compat";enable();byId("resume").disabled=typeof window.openai?.sendFollowUpMessage!=="function";
  }else status("Interface interactive indisponible. Utilisez les liens officiels ou les outils texte.");
 }
}
for(const id of ["account","devices"]){
 const link=byId(id);
 link.addEventListener("click",async event=>{
  if(!ready)return;
  if(mode==="standard"){event.preventDefault();try{await rpc("ui/open-link",{url:link.href})}catch{status("Lien non ouvert. Utilisez le site officiel dans votre navigateur.")}}
  else if(typeof window.openai?.openExternal==="function"){event.preventDefault();try{await window.openai.openExternal({href:link.href,redirectUrl:false})}catch{status("Lien non ouvert. Utilisez le site officiel dans votre navigateur.")}}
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
byId("resume").addEventListener("click",async()=>{
 if(!ready)return;const button=byId("resume");button.disabled=true;
 const prompt="Vérifie à nouveau le blocage précédent de Mada Commander et les autorisations nécessaires. Ne rejoue pas automatiquement une opération dont le résultat est incertain.";
 try{
  if(mode==="standard")await rpc("ui/message",{role:"user",content:[{type:"text",text:prompt}]});
  else await window.openai.sendFollowUpMessage({prompt});
  status("Demande de vérification transmise. Aucun travail rejoué par ce panneau.");
 }catch{status("Demande non confirmée. Revenez au chat pour demander la vérification.")}
 finally{button.disabled=!ready}
});
init();
</script></html>`;
