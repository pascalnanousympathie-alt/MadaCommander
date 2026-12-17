import {execFile} from "node:child_process";
import {promisify} from "node:util";
const exec=promisify(execFile);
export function boundedRequestTimeout(value){
 if(value===undefined)return 30000;
 if(typeof value!=="string"||!/^[0-9]{1,5}$/.test(value))throw Error("Invalid bounded request timeout");
 const ms=Number(value);
 if(!Number.isSafeInteger(ms)||ms<5000||ms>60000)throw Error("Invalid bounded request timeout");
 return ms;
}
const codes=new Set([
 "EAI_AGAIN","ENOTFOUND","ETIMEDOUT","ECONNREFUSED","ECONNRESET","EHOSTUNREACH","ENETUNREACH",
 "EPIPE","UND_ERR_CONNECT_TIMEOUT","UND_ERR_HEADERS_TIMEOUT","UND_ERR_BODY_TIMEOUT","UND_ERR_SOCKET",
 "UND_ERR_ABORTED","UND_ERR_RES_EXCEEDED_MAX_SIZE","CERT_HAS_EXPIRED","CERT_NOT_YET_VALID",
 "DEPTH_ZERO_SELF_SIGNED_CERT","SELF_SIGNED_CERT_IN_CHAIN","UNABLE_TO_VERIFY_LEAF_SIGNATURE",
 "UNABLE_TO_GET_ISSUER_CERT_LOCALLY","ERR_TLS_CERT_ALTNAME_INVALID","ERR_SSL_WRONG_VERSION_NUMBER",
 "ERR_TLS_HANDSHAKE_TIMEOUT","ABORT_ERR","ERR_ASSERTION"
]);
export function failureDetails(error) {
 const pending=[error],seen=new Set(),found=new Set();
 while(pending.length&&seen.size<16){
  const item=pending.shift();
  if(!item||typeof item!=="object"||seen.has(item))continue;
  seen.add(item);
  if(codes.has(item.code))found.add(item.code);
  if(item.cause)pending.push(item.cause);
  if(Array.isArray(item.errors))pending.push(...item.errors.slice(0,8));
 }
 return {
  category:error?.name==="TimeoutError"?"timeout":error?.name==="TypeError"?"transport-or-response":"runtime-check-failed",
  causeCodes:[...found]
 };
}
export function curlTiming(stdout,exitCode){
 const fields=String(stdout??"").trim().split(/\s+/);
 const valid=fields.length===6&&fields.every(x=>/^\d+(?:\.\d+)?$/.test(x));
 const n=valid?fields.map(Number):null;
 return {exitCode:Number.isSafeInteger(exitCode)&&exitCode>=0&&exitCode<=255?exitCode:null,
  httpStatus:n&&Number.isInteger(n[0])&&n[0]>=100&&n[0]<=599?n[0]:null,
  tlsVerifyResult:n&&Number.isInteger(n[1])?n[1]:null,
  dnsMs:n?Math.round(n[2]*1000):null,connectMs:n?Math.round(n[3]*1000):null,
  tlsMs:n?Math.round(n[4]*1000):null,totalMs:n?Math.round(n[5]*1000):null};
}
async function probe(url){
 const args=["--disable","--proto","=https","--connect-timeout","4","--max-time","8","-sS","-o","/dev/null",
 "-w","%{http_code} %{ssl_verify_result} %{time_namelookup} %{time_connect} %{time_appconnect} %{time_total}",url];
 try{const r=await exec("curl",args,{timeout:10000,maxBuffer:2048});return curlTiming(r.stdout,0);}
 catch(e){return curlTiming(e?.stdout,e?.code);}
}
export async function independentTransportProbe(origin){
 const [health,control]=await Promise.all([probe(origin+"/api/health"),probe("https://api.supabase.com/v1/projects")]);
 return {health,control};
}
