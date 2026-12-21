import {activeTrial,isTrial} from "../lib/cloud-trial.mjs";
// Preview-only, on-demand renderer. Never forward credentials to the browser.
import {query, databaseConfigured} from "../lib/db.mjs";
import {getPublicBase,parseCookies,parseBearer,hashToken} from "../lib/security.mjs";
import {routing} from "../lib/agent-routing.mjs";
import {access} from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
async function bundle(){
  const folders=[fileURLToPath(new URL("../node_modules/@sparticuz/chromium/bin/",import.meta.url)),path.resolve("node_modules/@sparticuz/chromium/bin")];
  try{folders.unshift(fileURLToPath(new URL("../bin/",import.meta.resolve("@sparticuz/chromium"))))}catch{}
  for(const dir of new Set(folders)){
    try{
      await Promise.all(["chromium.br","fonts.tar.br","swiftshader.tar.br","al2023.tar.br"].map(file=>access(path.join(dir,file))));
      return dir;
    }catch{}
  }
  return null;
}

const targets = new Map([["example","https://example.org/"],["mada","https://mada-commander-public-mcp.vercel.app/"]]);
let executable;
async function render(site){
  const url=targets.get(site);
  if(!url)throw Error("invalid destination");
  const [{default:chromium},{default:puppeteer}]=await Promise.all([import("@sparticuz/chromium"),import("puppeteer-core")]);
  const folder=await bundle();
  if(!folder)throw Error("assets");
  executable ??= chromium.executablePath(folder).catch(e=>{executable=null;throw e});
  const bin=await executable;
  const env={HOME:"/tmp",TMPDIR:"/tmp",LANG:"C.UTF-8",PATH:"/usr/bin:/bin"};
  for(const k of ["LD_LIBRARY_PATH","FONTCONFIG_PATH"])if(process.env[k])env[k]=process.env[k];
  const browser=await puppeteer.launch({executablePath:bin,env,headless:"shell",pipe:true,timeout:7000,
    args:["--disable-gpu","--disable-dev-shm-usage","--disable-background-networking","--disable-extensions","--disable-sync","--host-resolver-rules=MAP * ~NOTFOUND"]});
  try {
    const page=await browser.newPage();
    await page.setJavaScriptEnabled(false);
    await page.setRequestInterception(true);
    // The only network request is made here by Node. Never load subresources, redirects or client URLs.
    const response=await fetch(url,{redirect:"error",signal:AbortSignal.timeout(5000),headers:{Accept:"text/html"}});
    if(!response.ok||!/^text\/html\b/i.test(response.headers.get("content-type")||"")){
      await response.body?.cancel();throw Error("not HTML");
    }
    let size=0;const pieces=[];
    for await(const part of response.body){
      size+=part.length;if(size>512*1024)throw Error("oversize");
      pieces.push(part);
    }
    let sent=false;
    page.on("request",req=>{
      if(sent||req.url()!==url||!req.isNavigationRequest()||req.frame()!==page.mainFrame())return void req.abort().catch(()=>{});
      sent=true;
      void req.respond({status:200,headers:{"content-security-policy":"default-src 'none'; form-action 'none'; base-uri 'none'; sandbox"},contentType:"text/html; charset=utf-8",body:Buffer.concat(pieces)}).catch(()=>{});
    });
    await page.goto(url,{waitUntil:"domcontentloaded",timeout:4500});
    if(!sent||page.url()!==url)throw Error("unexpected navigation");
    const title=await page.title();
    return title==="Example Domain"?title:/^Mada Commander/.test(title)?"Mada Commander":"Other page";
  } finally {
    await browser.close().catch(()=>browser.process()?.kill("SIGKILL"));
  }
}
async function admit(key,limit){
  const r=await query(`INSERT INTO mada_public_rate_limits(key_hash,window_start,hit_count)
    VALUES($1,now(),1) ON CONFLICT(key_hash) DO UPDATE SET
    hit_count=CASE WHEN mada_public_rate_limits.window_start<=now()-interval '24 hours' THEN 1 ELSE mada_public_rate_limits.hit_count+1 END,
    window_start=CASE WHEN mada_public_rate_limits.window_start<=now()-interval '24 hours' THEN now() ELSE mada_public_rate_limits.window_start END,
    updated_at=now() RETURNING hit_count`,[hashToken("cloud-preview:"+key)]);
  return Number(r.rows[0].hit_count)<=limit;
}
export default async function cloud(req,res){
  const send=(code,data)=>{res.writeHead(code,{"Content-Type":"application/json","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});res.end(JSON.stringify(data))};
  if(process.env.VERCEL_ENV!=="preview")return send(404,{error:"not_available"});
  try{
    if(req.method==="GET"){
      const bundled=Boolean(await bundle());
      // Fixed public self-test, no user inputs or credentials. Two renders per deployment/day at most.
      if(new URL(req.url||"/","https://preview.invalid").searchParams.get("check")==="runtime"){
        if(!bundled||!databaseConfigured)return send(200,{bundled,databaseConfigured,render:"not-ready"});
        if(!await admit("self-test:"+process.env.VERCEL_GIT_COMMIT_SHA,2))return send(429,{error:"probe_quota"});
        try{
          const title=await render("example");
          return send(200,{bundled,render:title==="Example Domain"?"ok":"unexpected-title"});
        }catch(error){
          const msg=String(error.message);
          const stage=/sandbox|namespace/i.test(msg)?"sandbox":/shared librar|ELF|not found|ENOENT/i.test(msg)?"runtime":/fetch|HTML|redirect/i.test(msg)?"network":/timeout/i.test(msg)?"timeout":/launch|spawn|closed/i.test(msg)?"launch":"render";
          return send(200,{bundled,render:"failed",stage});
        }
      }
      return send(200,{gateway:"mada-preview",mode:"one-shot",bundled,databaseConfigured,auth:"paired-agent",sites:[...targets.keys()],perAgent24h:3});
    }
    if(req.method!=="POST")return send(405,{error:"method_not_allowed"});
    const account=new URL(req.url||"/","https://preview.invalid").searchParams.get("mode")==="account";
    let key,trial=false;
    if(account){
      if(req.headers.authorization||!req.headers.origin||req.headers.origin!==getPublicBase()||!req.headers.origin.startsWith("https://"))return send(403,{error:"origin_required"});
      const sid=parseCookies(req.headers.cookie).mada_commander_session;
      if(!sid||sid.length>4096)return send(401,{error:"login_required"});
      const {rows}=await query("SELECT user_id FROM mada_web_sessions WHERE token_hash=$1 AND (expires_at IS NULL OR expires_at>now()) LIMIT 1",[hashToken(sid)]);
      if(!rows[0]?.user_id)return send(401,{error:"login_required"});
      key="web:"+rows[0].user_id;
    }else{
      const token=parseBearer(req.headers.authorization);
      if(!token||token.length>4096||(isTrial(token)&&!activeTrial(token)))return send(401,{error:"unauthorized"});
      const {rows}=await query("SELECT id FROM mada_public_agents WHERE token_hash=$1 AND revoked_at IS NULL LIMIT 1",[hashToken(token)]);
      if(!rows[0]||routing(rows[0].id)==="inactive")return send(401,{error:"unauthorized"});
      key=rows[0].id;trial=isTrial(token);
    }
    if(!/^application\/json\b/i.test(req.headers["content-type"]||""))return send(415,{error:"json_required"});
    let body=req.body;
    if(body===undefined){let raw="";for await(const chunk of req){raw+=chunk;if(raw.length>256)return send(413,{error:"oversize"})}body=raw}
    if(typeof body==="string")try{body=JSON.parse(body)}catch{return send(400,{error:"invalid_json"})}
    if(!body||body.confirmed!==true||!targets.has(body.site)||Object.keys(body).length!==2)return send(400,{error:"fixed_site_required"});
    if(account&&body.site!=="example")return send(400,{error:"fixed_site_required"});
    if(trial){
      if(body.site!=="example")return send(400,{error:"fixed_site_required"});
      // Consume before launch. Concurrent replays can never start a second browser.
      if(!await admit("trial:"+key,1))return send(429,{error:"trial_used"});
    }
    if(!await admit(key,3)||!await admit("global",12))return send(429,{error:"quota"});
    const title=await render(body.site);
    return send(200,{title,mode:"cloud",oneShot:true});
  }catch{return send(503,{error:"preview_unavailable"})}
}
