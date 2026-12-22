import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {runExtra} from '../lib/workspace.mjs';

test('Terminal v4: opt-in, isolation, two-way pipes, cursor and shutdown',
  {skip: process.platform === 'win32', timeout:15000}, async t => {
  const root = await mkdtemp(join(tmpdir(),'mada-qa-'));
  const prev = process.env.MADA_ENABLE_TERMINAL;
  const a = {agentId:'agent-A', projectId:'project-A', path:root};
  const call = (op,args={},project=a)=>runExtra(project,{op,args});
  const start = ()=>call('terminal_start',{directory:'.'});
  let id;
  t.after(async()=>{
    if(id) await call('process_stop',{sessionId:id}).catch(()=>{});
    if(prev===undefined) delete process.env.MADA_ENABLE_TERMINAL;
    else process.env.MADA_ENABLE_TERMINAL=prev;
    await rm(root,{recursive:true,force:true});
  });
  delete process.env.MADA_ENABLE_TERMINAL;
  await assert.rejects(start,/opt-in/);
  process.env.MADA_ENABLE_TERMINAL='1';
  id=(await start()).sessionId;
  const ref={sessionId:id};
  await mkdir(join(root,'other'));
  for(const change of [{agentId:'agent-B'},{projectId:'project-B'},{path:join(root,'other')}]){
    const other={...a,...change};
    assert.deepEqual((await call('process_list',{},other)).processes,[]);
    for(const [op,args] of Object.entries({
      terminal_input:{line:'echo ignored'},terminal_read:{cursor:0},
      process_status:{},terminal_close:{},process_stop:{}
    })) await assert.rejects(call(op,{...ref,...args},other),/Unknown terminal session/);
  }
  async function waitFor(read,ok){
    for(let i=0;i<150;i++){
      const v=await read();
      if(ok(v))return v;
      await delay(20);
    }
    assert.fail('Expected session state did not arrive');
  }
  let cursor=0;
  for(const value of ['first','second']){
    await call('terminal_input',{...ref,line:'echo '+value});
    const r=await waitFor(()=>call('terminal_read',{...ref,cursor}),v=>v.output.endsWith('\n'));
    assert.equal(r.output,value+'\n');
    cursor=r.nextCursor;
    assert.equal((await call('terminal_read',{...ref,cursor})).output,'');
  }
  await call('terminal_close',ref);
  const end=await waitFor(()=>call('process_status',ref),v=>!v.running);
  assert.equal(end.exitCode,0);
  await assert.rejects(call('terminal_input',{...ref,line:'echo closed'}),/unavailable/);
});
