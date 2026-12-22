import test from 'node:test';
import assert from 'node:assert/strict';
import {randomToken,hashToken} from '../lib/security.mjs';
import {isTrial,trialToken,activeTrial} from '../lib/cloud-trial.mjs';
import {Pool} from 'pg';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

test('cloud trial expires in two minutes and does not match worker credentials',()=>{
 const now=Date.now(),value=randomToken(32),key=trialToken(value,now);
 assert.equal(isTrial(value),false);
 assert.ok(activeTrial(key,now+119999));
 assert.equal(activeTrial(key,now+120000),false);
 assert.equal(activeTrial(key+'!',now),false);
});
test('trial rejects non-example targets, expired credentials and repeat launches',async t=>{
 process.env.VERCEL_ENV='preview';
 process.env.MADA_COMMANDER_DATABASE_URL='postgres://qa.invalid/test';
 const {default:cloud}=await import('../api/cloud.mjs');
 const key=trialToken(randomToken());
 let writes=0;
 t.mock.method(Pool.prototype,'query',async(sql,args)=>{
  if(sql.includes('FROM mada_public_agents'))return {rows:args[0]===hashToken(key)?[{id:'qa'}]:[]};
  assert.ok(sql.includes('mada_public_rate_limits'));writes++;return {rows:[{hit_count:2}]};
 });
 async function call(token,site){
  const res={writeHead(s){this.code=s},end(){}};
  await cloud({method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:{site,confirmed:true}},res);
  return res.code;
 }
 assert.equal(await call(trialToken(randomToken(),Date.now()-150000),'example'),401);
 assert.equal(await call(key,'mada'),400);
 assert.equal(writes,0);
 assert.equal(await call(key,'example'),429);
 assert.equal(writes,1);
});
test('browser diagnostic revokes only its temporary enrollment on failure and success',async()=>{
 const src=(await readFile(new URL('../cloud-check.html',import.meta.url),'utf8')).split('<script>')[1].split('</script>')[0];
 for(const mode of ['success','error','existing']){
  const calls=[],start={disabled:true},out={},window={};window.self=window.top=window;
  const fetch=async(path,opts)=>{
   calls.push(path);
   assert.equal(opts.redirect,'error');
   const resp=(status,data)=>({status,json:async()=>data});
   if(path.endsWith('/session'))return resp(200,{authenticated:true});
   if(path.endsWith('/list'))return resp(200,{agents:mode==='existing'?[{}]:[]});
   if(path.endsWith('/pair-code'))return resp(201,{pairCode:'fixture-only'});
   if(path.endsWith('/enroll'))return resp(201,{agentId:'temporary',agentToken:'trial.fixture'});
   if(path.endsWith('/revoke')){assert.deepEqual(JSON.parse(opts.body),{agentId:'temporary'});return resp(200,{revoked:true})}
   assert.equal(path,'/api/cloud');assert.equal(opts.credentials,'omit');
   if(calls.includes('/api/agent/revoke'))return resp(401,{});
   if(mode==='error')throw Error('secret fixture');
   if(calls.filter(k=>k==='/api/cloud').length>1)return resp(429,{});
   return resp(200,{oneShot:true,title:'Example Domain',mode:'cloud'});
  };
  vm.runInNewContext(src,{window,document:{querySelector:k=>k==='#start'?start:out},location:{protocol:'https:'},fetch,AbortSignal});
  await new Promise(r=>setImmediate(r));await start.onclick();
  assert.doesNotMatch(out.textContent,/fixture/);
  assert.equal(calls.includes('/api/agent/revoke'),mode!=='existing');
  if(mode==='success')assert.match(out.textContent,/429.*401/);
 }
});
