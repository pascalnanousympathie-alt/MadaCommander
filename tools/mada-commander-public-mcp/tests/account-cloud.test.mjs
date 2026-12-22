import test from 'node:test';
import assert from 'node:assert/strict';
import {Pool} from 'pg';
import {statusTools,statusResources,statusResource} from '../lib/preview-panel.mjs';
import {hashToken} from '../lib/security.mjs';
test('status widget only in Preview and only read-only project count',()=>{
 const tools=[{name:'mada_agent_status'}];
 process.env.VERCEL_ENV='preview';
 const uri=statusTools(tools)[0]._meta.ui.resourceUri;
 assert.equal(statusResources()[0].uri,uri);
 const panel=statusResource(uri).contents[0];
 assert.ok(panel.text.length<3500);
 assert.match(panel.text,/mada_list_projects/);
 assert.doesNotMatch(panel.text,/fetch\(|localStorage|cookie/);
 assert.equal(statusResource(uri+'?x'),null);
 process.env.VERCEL_ENV='production';
 assert.equal(statusResource(uri),null);
 assert.equal(statusTools(tools),tools);
});
test('detached account renderer refuses cross-origin, stale session, mixed auth, unexpected input and limits per user',async t=>{
 const origin='https://preview.invalid';
 process.env.VERCEL_ENV='preview';process.env.MADA_PUBLIC_BASE_URL=origin;
 process.env.MADA_COMMANDER_DATABASE_URL='postgres://fixture.invalid/test';
 const {default:handler}=await import('../api/cloud.mjs');
 const keys=[];
 t.mock.method(Pool.prototype,'query',async(sql,args)=>{
  if(sql.includes('mada_web_sessions')){
   assert.match(sql,/expires_at>now/);
   return {rows:args[0]===hashToken('expired')?[]:[{user_id:args[0]}]};
  }
  assert.match(sql,/mada_public_rate_limits/);
  keys.push(args[0]);return {rows:[{hit_count:4}]};
 });
 const valid={site:'example',confirmed:true};
 async function post(body=valid,extra={},sid='alice'){
  const res={writeHead(s){this.code=s},end(){}};
  await handler({url:'/api/cloud?mode=account',method:'POST',headers:{origin,cookie:'mada_commander_session='+sid,'content-type':'application/json',...extra},body},res);
  return res.code;
 }
 assert.equal(await post(valid,{origin:'https://unrelated.invalid'}),403);
 assert.equal(await post(valid,{authorization:'Bearer fixture'}),403);
 assert.equal(await post(valid,{},'expired'),401);
 assert.equal(await post(valid,{cookie:''}),401);
 for(const b of [{...valid,site:'mada'},{...valid,confirmed:false},{...valid,url:'https://example.org/'}])assert.equal(await post(b),400);
 assert.equal(keys.length,0);
 for(const sid of ['alice','bob','alice'])assert.equal(await post(valid,{},sid),429);
 assert.notEqual(keys[0],keys[1]);assert.equal(keys[0],keys[2]);
 process.env.VERCEL_ENV='production';assert.equal(await post(),404);
});
