// Optional, private-candidate Google/Mada account re-verification.
// Request IDs are correlation identifiers, never credentials or authorization grants.
import crypto from "node:crypto";
import {hashToken, REQUIRED_SCOPE} from "./security.mjs";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const ACTION_HANDOFF_TOOL="mada_action_handoff";
export function secureHandoffEnabled(){
  // No production activation, even if a preview variable was copied accidentally.
  return process.env.MADA_SECURE_HANDOFF_ENABLED==="YES" &&
    process.env.VERCEL_ENV!=="production" &&
    (process.env.NODE_ENV!=="production" || process.env.VERCEL_ENV==="preview");
}
export const actionHandoffTool=Object.freeze({
  name:ACTION_HANDOFF_TOOL,
  title:"Verify my Mada account via Google",
  description:"Create, check or cancel a short-lived verification request for the current Mada account and MCP client. Open the official Google sign-in link yourself; never supply passwords or codes. This does not execute jobs, grant permissions or verify a third-party account.",
  inputSchema:{type:"object",properties:{
    action:{type:"string",enum:["begin","status","cancel"]},
    requestId:{type:"string",pattern:UUID.source,description:"Existing verification request identifier (not a secret)."},
    jobId:{type:"string",pattern:UUID.source,description:"Optional owned Mada job to associate when starting."}
  },required:["action"],additionalProperties:false},
  outputSchema:{type:"object",properties:{
    requestId:{type:"string"},status:{type:"string",enum:["pending","verified","cancelled","expired"]},
    jobId:{type:["string","null"]},expiresAt:{type:"string"},url:{type:["string","null"]}
  },required:["requestId","status","jobId","expiresAt","url"],additionalProperties:false},
  securitySchemes:[{type:"oauth2",scopes:[REQUIRED_SCOPE]}],
  annotations:{readOnlyHint:false,destructiveHint:false,openWorldHint:false,idempotentHint:false}
});
export function validHandoffArgs(args){
  if(!args||typeof args!=="object"||Array.isArray(args)||!["begin","status","cancel"].includes(args.action))return false;
  const keys=Object.keys(args);
  if(args.action==="begin")return keys.every(k=>["action","jobId"].includes(k)) &&
    (args.jobId===undefined||typeof args.jobId==="string"&&UUID.test(args.jobId));
  return keys.length===2&&keys.every(k=>["action","requestId"].includes(k))&&typeof args.requestId==="string"&&UUID.test(args.requestId);
}
const fail=()=>({isError:true,content:[{type:"text",text:"Verification unavailable, invalid or not owned by this account and client."}]});
function result(row,id,base){
  const status=row.status??row.action_status;
  const data={requestId:id,status,jobId:row.action_job_id??null,expiresAt:new Date(row.expires_at).toISOString(),url:null};
  if(status==="pending"){
    const u=new URL("/oauth/google/start",base);
    u.searchParams.set("purpose","action");u.searchParams.set("request_id",id);
    data.url=u.href;
  }
  return {isError:false,content:[{type:"text",text:"Mada account verification: "+status+". No command executed and no new MCP grant issued."}],structuredContent:data};
}
export async function executeActionHandoff(args,principal,base,sql,{providerReady=false}={}){
  if(!secureHandoffEnabled()||!principal?.userId||!principal?.clientId||!principal.scope?.includes(REQUIRED_SCOPE)||!validHandoffArgs(args))return fail();
  if(args.action==="begin"){
    if(!providerReady)return fail();
    const id=crypto.randomUUID();
    const r=await sql(
      "INSERT INTO mada_google_states(state_hash,purpose,expires_at,action_owner_id,action_client_id,action_job_id,action_status) "+
      "SELECT $1,'action_request',now()+interval '10 minutes',$2,$3,$4,'pending' WHERE $4::text IS NULL OR EXISTS "+
      "(SELECT 1 FROM mada_public_jobs WHERE id=$4 AND user_id=$2) RETURNING action_status,action_job_id,expires_at",
      [hashToken(id),principal.userId,principal.clientId,args.jobId??null]
    );
    return r.rowCount===1?result(r.rows[0],id,base):fail();
  }
  const params=[hashToken(args.requestId),principal.userId,principal.clientId];
  if(args.action==="cancel"){
    const r=await sql(
      "UPDATE mada_google_states SET action_status='cancelled' WHERE state_hash=$1 AND action_owner_id=$2 AND action_client_id=$3 "+
      "AND purpose='action_request' AND expires_at>now() AND action_status IN ('pending','verified') RETURNING action_status,action_job_id,expires_at",params);
    return r.rowCount===1?result(r.rows[0],args.requestId,base):fail();
  }
  const r=await sql(
    "SELECT CASE WHEN expires_at<=now() THEN 'expired' ELSE action_status END AS status,action_job_id,expires_at "+
    "FROM mada_google_states WHERE state_hash=$1 AND action_owner_id=$2 AND action_client_id=$3 AND purpose='action_request'",params);
  return r.rowCount===1?result(r.rows[0],args.requestId,base):fail();
}
// Browser start is only a routing check, never a credential or account proof.
export async function pendingGoogleHandoff(id,base,sql){
  if(!secureHandoffEnabled()||typeof id!=="string"||!UUID.test(id))return null;
  const r=await sql(
    "SELECT s.action_client_id FROM mada_google_states s WHERE s.state_hash=$1 AND s.purpose='action_request' "+
    "AND s.action_status='pending' AND s.expires_at>now() AND EXISTS "+
    "(SELECT 1 FROM mada_oauth_access_tokens t WHERE t.user_id=s.action_owner_id AND t.client_id=s.action_client_id "+
    "AND t.resource=$2 AND $3=ANY(t.scope) AND t.revoked_at IS NULL AND t.expires_at>now())",
    [hashToken(id),base,REQUIRED_SCOPE]);
  return r.rows[0]?.action_client_id??null;
}
// Called only after the existing Google authorization-code exchange and verified userinfo.
// The atomic update consumes the pending state; the same Google subject and an active
// original owner/client grant are mandatory. No second session on replay or cancellation.
export async function completeGoogleHandoff(id,profile,clientId,base,sessionHash,sql){
  if(!secureHandoffEnabled()||typeof id!=="string"||!UUID.test(id)||
    typeof profile?.sub!=="string"||!profile.sub||profile.sub.length>255||profile.email_verified!==true||
    typeof clientId!=="string"||!clientId||!(/^[a-f0-9]{64}$/).test(sessionHash))return false;
  const r=await sql(
    "WITH verified AS (UPDATE mada_google_states s SET action_status='verified' FROM mada_public_users u "+
    "WHERE s.state_hash=$1 AND s.purpose='action_request' AND s.action_status='pending' AND s.expires_at>now() "+
    "AND s.action_owner_id=u.id AND u.google_sub=$2 AND u.email_verified IS TRUE AND s.action_client_id=$3 "+
    "AND EXISTS(SELECT 1 FROM mada_oauth_access_tokens t WHERE t.user_id=u.id AND t.client_id=$3 AND t.resource=$4 "+
    "AND $5=ANY(t.scope) AND t.revoked_at IS NULL AND t.expires_at>now()) RETURNING s.action_owner_id) "+
    "INSERT INTO mada_web_sessions(token_hash,user_id,expires_at) SELECT $6,action_owner_id,NULL FROM verified RETURNING user_id",
    [hashToken(id),profile.sub,clientId,base,REQUIRED_SCOPE,sessionHash]);
  return r.rowCount===1;
}
