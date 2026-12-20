import {createRequire} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';

test('MCP catalogue and anonymous access', async t => {
  const previous = process.env.MADA_PUBLIC_BASE_URL;
  process.env.MADA_PUBLIC_BASE_URL = 'https://mada.invalid';
  t.after(() => {
    if (previous === undefined) delete process.env.MADA_PUBLIC_BASE_URL;
    else process.env.MADA_PUBLIC_BASE_URL = previous;
  });
  const {default: handler} = await import('../api/router.mjs');
  const server = createServer(handler);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  async function rpc(id, method, params) {
    const res = await fetch('http://127.0.0.1:' + server.address().port + '/mcp', {
      method:'POST', redirect:'error', signal:AbortSignal.timeout(5000),
      headers:{'Content-Type':'application/json', Accept:'application/json, text/event-stream'},
      body:JSON.stringify({jsonrpc:'2.0', id, method, params})
    });
    const body = await res.json();
    assert.equal(body.id, id);
    return {res, body};
  }
  const init = await rpc(0,'initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'qa',version:'1'}});
  assert.equal(init.body.result.serverInfo.version, createRequire(import.meta.url)('../package.json').version);
  const {res,body} = await rpc(1,'tools/list',{});
  assert.equal(res.status,200);
  const tools = body.result.tools;
  assert.equal(tools.length,190);
  assert.equal(new Set(tools.map(x=>x.name)).size,190);
  for (const [index, tool] of tools.entries()) {
    const {name,inputSchema:s} = tool;
    assert.match(name,/^mada_[a-z0-9_]+$/);
    assert.deepEqual(tool.securitySchemes,[{type:'oauth2',scopes:['mada:workspace']}],name);
    assert.equal(s.type,'object',name);
    assert.equal(s.additionalProperties,false,name);
    for (const key of s.required ?? []) assert.ok(Object.hasOwn(s.properties,key),name);
    assert.equal(tool.outputSchema.type,'object',name);
    for(const key of tool.outputSchema.required ?? []) assert.ok(Object.hasOwn(tool.outputSchema.properties,key),name);
    for(const key of ['destructiveHint','readOnlyHint','openWorldHint']) assert.equal(typeof tool.annotations[key],'boolean',name);
    assert.ok(!(tool.annotations.destructiveHint && tool.annotations.readOnlyHint),name);
    const attempt = await rpc(index+2,'tools/call',{name,arguments:{}});
    assert.equal(attempt.res.status,401,name);
    assert.equal(attempt.body.error.code,-32001,name);
    assert.match(attempt.res.headers.get('www-authenticate'),/^Bearer .*scope="mada:workspace"/,name);
  }
});
