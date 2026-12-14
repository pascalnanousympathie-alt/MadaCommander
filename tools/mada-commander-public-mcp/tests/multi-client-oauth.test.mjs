import test from "node:test";
import assert from "node:assert/strict";
import { additionalCimdClient, additionalCimdEnabled, additionalCimdRedirect, additionalCimdRedirectMatches, isManagedClientId, managedClients, managedClient, managedRedirectAllowed, clientDisabled, approvedClientLabel } from "../lib/oauth-client-compat.mjs";
const claude="https://claude.ai/oauth/mcp-oauth-client-metadata";
const code="https://claude.ai/oauth/claude-code-client-metadata";
const codex="https://chatgpt.com/oauth/codex/client.json";
const enabled={MADA_OAUTH_ADDITIONAL_CIMD_CLIENTS:"claude,claude-code,codex"};
test("additional identities are exact and opt-in",()=>{
 for(const id of [claude,code,codex]){
  assert.ok(additionalCimdClient(id));
  assert.equal(additionalCimdEnabled(id,{}),false);
  assert.equal(additionalCimdEnabled(id,enabled),true);
  assert.equal(clientDisabled(id,false,enabled),true);
  assert.equal(clientDisabled(id,true,enabled),false);
 }
 for(const id of [claude+"?x=1",claude+"/",claude.replace("claude.ai","claude.ai.evil.test"),"https://claude.ai@evil.test/oauth/mcp-oauth-client-metadata","https://claude.ai/other","https://evil.test/client.json","constructor","__proto__"]){
  assert.equal(additionalCimdClient(id),null);
  assert.equal(additionalCimdEnabled(id,enabled),false);
 }
 assert.equal(additionalCimdEnabled(claude,{MADA_OAUTH_ADDITIONAL_CIMD_CLIENTS:"claude-code"}),false);
});
test("Claude web callback is exact and cannot cross into another client",()=>{
 const uri="https://claude.ai/api/mcp/auth_callback";
 assert.equal(additionalCimdRedirect(claude,uri),true);
 for(const value of [uri+"?evil=1",uri+"#x",uri+"/",uri.replace("https:","http:"),"http://127.0.0.1:1234/callback","https://evil.test/api/mcp/auth_callback"]){
  assert.equal(additionalCimdRedirect(claude,value),false);
 }
 assert.equal(additionalCimdRedirect(code,uri),false);
 assert.equal(additionalCimdRedirect(codex,uri),false);
});
test("native clients allow only published loopback templates and valid ports",()=>{
 for(const id of [code,codex]){
  for(const uri of ["http://127.0.0.1/callback","http://localhost:49152/callback","http://127.0.0.1:65535/callback"])
   assert.equal(additionalCimdRedirect(id,uri),true);
  for(const uri of ["http://127.0.0.1:0/callback","http://localhost:65536/callback","http://localhost.evil.test:123/callback","http://127.0.0.1@evil.test/callback","http://127.1/callback","http://2130706433/callback","http://localhost:123/callback?x=1","http://localhost:123/callback#x","http://localhost:123/other","https://localhost:123/callback","http://localhost:0123/callback","http://localhost/callback\n"])
   assert.equal(additionalCimdRedirect(id,uri),false,uri);
  assert.equal(additionalCimdRedirectMatches(id,"http://localhost:54321/callback","http://localhost/callback"),true);
  assert.equal(additionalCimdRedirectMatches(id,"http://127.0.0.1:54321/callback","http://localhost/callback"),false);
  assert.equal(additionalCimdRedirectMatches(id,"http://localhost:54321/callback","http://localhost:12345/callback"),false);
 }
});
test("managed registration is fail closed and binds exact callbacks to the client",()=>{
 const a={clientId:"mada-client-gemini",name:"Gemini CLI",redirectUris:["http://localhost:32123/oauth/callback"]};
 const b={clientId:"mada-client-editor",name:"Editor",redirectUris:["https://editor.example/callback"]};
 const env={MADA_OAUTH_MANAGED_CLIENTS_JSON:JSON.stringify([a,b])};
 assert.equal(managedClients(env).length,2);
 assert.equal(managedRedirectAllowed(a.clientId,a.redirectUris[0],env),true);
 assert.equal(managedRedirectAllowed(a.clientId,b.redirectUris[0],env),false);
 assert.equal(managedRedirectAllowed(a.clientId,"http://localhost:32124/oauth/callback",env),false);
 assert.equal(managedClient("unknown",env),null);
 assert.equal(clientDisabled(a.clientId,true,{}),true);
 assert.equal(clientDisabled(a.clientId,true,env),false);
 assert.equal(approvedClientLabel(a.clientId,env),"Gemini CLI");
 for(const records of [[a,a],[{...a,redirectUris:["https://example.test/callback?redirect=evil"]}],[{...a,redirectUris:["https://u:p@example.test/callback"]}],[{...a,clientId:"unknown"}],[{...a,name:"<script>"}],[{...a,redirectUris:["https://example.test/*"]}],[{...a,redirectUris:["https://example.test/%2A"]}],[{...a,redirectUris:["http://evil.test/callback"]}],[{...a,redirectUris:[a.redirectUris[0],a.redirectUris[0]]}]]){
  assert.deepEqual(managedClients({MADA_OAUTH_MANAGED_CLIENTS_JSON:JSON.stringify(records)}),[]);
 }
 assert.equal(isManagedClientId("mada-client-gemini\n"),false);
 assert.deepEqual(managedClients({MADA_OAUTH_MANAGED_CLIENTS_JSON:"{"}),[]);
});
test("existing ChatGPT clients remain unaffected by the new opt-in policy",()=>{
 assert.equal(clientDisabled("https://chatgpt.com/oauth/client.json",true,{}),false);
 assert.equal(approvedClientLabel(claude,enabled),"Claude Web / Desktop");
 assert.equal(approvedClientLabel("https://evil.test/client.json",enabled),null);
});
