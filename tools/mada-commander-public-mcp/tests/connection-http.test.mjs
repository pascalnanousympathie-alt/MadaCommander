// Local-only HTTP tests. No external provider, real token or database is used.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {Pool} from 'pg';
import {hashToken} from '../lib/security.mjs';

test('MCP discovery, resource binding, OAuth scope and two-account isolation', async t=>{
  const origin='https://preview.example.invalid';
  for (const [k,v] of Object.entries({MADA_PUBLIC_BASE_URL:origin,MADA_COMMANDER_DATABASE_URL:'postgres://fixture.invalid/test'})){
    const old=process.env[k];process.env[k]=v;
    t.after(()=>{if(old===undefined)delete process.env[k];else process.env[k]=old});
  }
  const result=(...rows)=>({rows,rowCount:rows.length});
  const rateKeys=[];
  t.mock.method(Pool.prototype,'query',async(sql,args=[])=>{
    if (sql.includes('FROM mada_oauth_access_tokens WHERE token_hash')){
      for (const id of ['alpha','beta','missingScope','differentOrigin']){
        if(args[0]===hashToken(id))return result({user_id:id,client_id:'fixture',
          scope:id==='missingScope'?[]:['mada:workspace'],
          resource:id==='differentOrigin'?'https://elsewhere.invalid':origin});
      }
      return result();
    }
    if(sql.startsWith('INSERT INTO mada_public_rate_limits')){
      rateKeys.push(args[0]);return result({hit_count:1});
    }
    if(!args.length && /^(DELETE FROM mada_|UPDATE mada_public_jobs)/.test(sql))return result();
    throw Error('Unexpected database operation in the guide');
  });
  const {default:handler}=await import('../api/router.mjs');
  const server=createServer(handler);
  server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const base='http://127.0.0.1:'+server.address().port;
  async function call(method,params={},token='',status=200){
    const res=await fetch(base+'/mcp',{method:'POST',redirect:'error',
      headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream',
        ...(token?{Authorization:'Bearer '+token}:{})},
      body:JSON.stringify({jsonrpc:'2.0',id:8,method,params})});
    assert.equal(res.status,status);
    const body=await res.json();assert.equal(body.id,8);return body;
  }
  const name='mada_connection_help';
  const {tools}=(await call('tools/list')).result;
  assert.equal(tools.length,190);
  const descriptor=tools.find(x=>x.name===name);
  const uri=descriptor._meta.ui.resourceUri;
  assert.equal(uri,descriptor._meta['openai/outputTemplate']);
  const {resources}=(await call('resources/list')).result;
  assert.ok(resources.some(x=>x.uri===uri));
  const [app]=(await call('resources/read',{uri})).result.contents;
  assert.equal(app.uri,uri);
  assert.equal(uri,process.env.VERCEL_ENV==="preview"?"ui://mada-commander/preview-interaction-1.html":'ui://mada-commander/secure-interaction-v4-3.html');
  assert.match(app.text,/id="checkBridge"/);
  const legacy='ui://mada-commander/secure-interaction-v4.html';
  assert.deepEqual(resources.map(r=>r.uri),process.env.VERCEL_ENV==="preview"?[uri,"ui://mada-commander/preview-status-1.html"]:[uri]);
  const previous=(await call('resources/read',{uri:legacy})).result.contents[0];
  assert.equal(previous.text,app.text);
  assert.equal(previous.uri,legacy);
  assert.deepEqual(previous._meta.ui.csp,app._meta.ui.csp);
  assert.equal(previous._meta.ui.domain,origin);
  const v43="ui://mada-commander/secure-interaction-v4-3.html";
  assert.deepEqual((await call("resources/read",{uri:v43})).result.contents[0],{...previous,uri:v43});
  const prior="ui://mada-commander/secure-interaction-v4-2.html";
  assert.deepEqual((await call("resources/read",{uri:prior})).result.contents[0],{...previous,uri:prior});
  for(const wrong of [legacy+'?x',uri+'#test',null,{}]){
    assert.equal((await call('resources/read',{uri:wrong})).error.code,-32002);
  }
  assert.equal(app.mimeType,'text/html;profile=mcp-app');
  assert.equal(app._meta.ui.domain,process.env.VERCEL_ENV==="preview"?undefined:origin);
  assert.ok(app.text.includes(origin+'/#connect'));
  assert.equal((await call('resources/read',{uri:'ui://unknown'})).error.code,-32002);
  const args={name,arguments:{}};
  for(const key of ['', 'invalid','missingScope','differentOrigin']){
    assert.equal((await call('tools/call',args,key,401)).error.code,-32001);
  }
  assert.equal(rateKeys.length,0);
  const a=(await call('tools/call',args,'alpha')).result;
  const b=(await call('tools/call',args,'beta')).result;
  assert.equal(a.isError,false);assert.deepEqual(a,b);
  assert.notEqual(rateKeys[0],rateKeys[1]);
  assert.doesNotMatch(JSON.stringify(a),/alpha|beta|@example/);
  assert.ok(a.structuredContent.pairing.includes(origin+'/connection.html'));
  const invalid=(await call('tools/call',{name,arguments:{otp:'synthetic-only'}},'alpha')).result;
  assert.equal(invalid.isError,true);
  assert.ok(!JSON.stringify(invalid).includes('synthetic-only'));
});
