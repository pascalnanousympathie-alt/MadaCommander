// Run in a separate test process. Google and pg are simulated, HTTP is loopback.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {Pool} from 'pg';
import {hashToken} from '../lib/security.mjs';

test('Google dashboard: distinct accounts, verified profiles and single-use state',async t=>{
  const config={MADA_COMMANDER_DATABASE_URL:'postgres://fixture.invalid/test',
    GOOGLE_OAUTH_CLIENT_ID:'fixture',GOOGLE_OAUTH_CLIENT_SECRET:'fixture',
    MADA_PUBLIC_BASE_URL:'https://mada.invalid'};
  for(const [key,val] of Object.entries(config)){
    const old=process.env[key];
    t.after(()=>{if(old===undefined)delete process.env[key];else process.env[key]=old});
    process.env[key]=val;
  }
  const states=new Map(),users=new Map(),sessions=new Map();
  const result=(...rows)=>({rows,rowCount:rows.length});
  t.mock.method(Pool.prototype,'query',async(sql,args=[])=>{
    const [a,b,c]=args;
    if(sql.startsWith('INSERT INTO mada_public_rate_limits'))return result({hit_count:1});
    if(sql.startsWith('INSERT INTO mada_google_states')){
      states.set(a,{purpose:b,transaction_id:c});return result();
    }
    if(sql.startsWith('DELETE FROM mada_google_states WHERE state_hash')){
      const row=states.get(a); states.delete(a); return row?result(row):result();
    }
    if(sql.startsWith('INSERT INTO mada_public_users')){
      if(!users.has(b))users.set(b,a);
      return result({id:users.get(b)});
    }
    if(sql.startsWith('INSERT INTO mada_web_sessions')){
      sessions.set(a,b);return result();
    }
    if(!args.length && /^(DELETE FROM mada_|UPDATE mada_public_jobs)/.test(sql))return result();
    throw Error('Unexpected database operation');
  });
  const localFetch=globalThis.fetch;
  let exchanges=0;
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    if(String(url)==='https://oauth2.googleapis.com/token'){
      exchanges++;
      const code=new URLSearchParams(options.body).get('code');
      return Response.json({access_token:code});
    }
    assert.equal(String(url),'https://openidconnect.googleapis.com/v1/userinfo');
    const sub=options.headers.authorization.slice(7);
    return Response.json({sub,email:sub+'@example.invalid',email_verified:sub!=='unverified'});
  });
  const {default:handler}=await import('../api/router.mjs');
  const server=createServer(handler);
  server.listen(0,'127.0.0.1'); await once(server,'listening');
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const get=path=>localFetch('http://127.0.0.1:'+server.address().port+'/oauth/google/'+path,
    {redirect:'manual',signal:AbortSignal.timeout(4000)});
  async function start(){
    const r=await get('start');
    assert.equal(r.status,302);
    const url=new URL(r.headers.get('location'));
    assert.equal(url.origin,'https://accounts.google.com');
    assert.equal(url.searchParams.get('prompt'),'select_account');
    const state=url.searchParams.get('state');
    assert.ok(state && states.has(hashToken(state)));return state;
  }
  const callback=(state,code)=>get('callback?'+new URLSearchParams({state,code}));
  const first=await start(),second=await start();
  assert.notEqual(first,second);
  for(const [state,code] of [[second,'beta'],[first,'alpha']]){
    const r=await callback(state,code);
    assert.equal(r.status,302);
    const cookie=r.headers.get('set-cookie');
    for(const flag of ['HttpOnly','Secure','SameSite=Lax'])assert.ok(cookie.includes(flag));
    const token=cookie.split(';')[0].split('=')[1];
    assert.ok(users.has(code));
    assert.equal(sessions.get(hashToken(decodeURIComponent(token))),users.get(code));
    assert.equal((await callback(state,code)).status,400);
  }
  assert.equal(exchanges,2);
  assert.notEqual(users.get('alpha'),users.get('beta'));
  assert.equal((await callback(await start(),'unverified')).status,403);
  assert.equal(users.size,2);
  assert.equal(sessions.size,2);
});
